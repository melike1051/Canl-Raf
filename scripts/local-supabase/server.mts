// Yerel SAHTE Supabase: PGlite (bellekte Postgres) + PostgREST alt kümesi + Realtime (postgres_changes) + Storage (herkese açık okuma).
// Gerçek Supabase hesabı olmadan uygulamayı denemek ve prova yapmak için. Gerçek veri İÇERMEZ.
//
//   npm run yerel                      → bunu ve uygulamayı birlikte başlatır (önerilen)
//   npx tsx scripts/local-supabase/server.mts   → sadece bu sunucu
//
// Ortam: SAHTE_SUPABASE_PORT (varsayılan 54321), SAHTE_SUPABASE_URL (fotoğraf adreslerinde kullanılır;
// telefonlardan erişilecekse yerel ağ adresi olmalı).
// Anahtarlar sabittir: anon → "anon-key", service role → "service-key". Veriler bellekte tutulur;
// her yeniden başlatmada demo verisi baştan kurulur (reset-demo gibi).
/* eslint-disable @typescript-eslint/no-explicit-any */
import { readFileSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { fileURLToPath } from "node:url";

import { PGlite } from "@electric-sql/pglite";
import { WebSocketServer, type WebSocket } from "ws";

import { BRANCHES, FALLBACK_PRODUCTS, STAFF, WHOLESALER, planStock, priceFor, rng } from "../../src/lib/demo-data";
import { placeholderImage } from "../../src/lib/image";
import { writePastOrders, writeStock } from "../lib/demo";
import { fakeClient } from "./fake-client";

export const ANON_KEY = "anon-key";
export const SERVICE_KEY = "service-key";

const PORT = Number(process.env.SAHTE_SUPABASE_PORT ?? 54321);
const BASE = process.env.SAHTE_SUPABASE_URL ?? `http://localhost:${PORT}`;
const SCHEMA = fileURLToPath(new URL("../../supabase/schema.sql", import.meta.url));

// ---------------------------------------------------------------------
// Veritabanı: Supabase rolleri + şema + demo verisi (seed.ts ile aynı)
// ---------------------------------------------------------------------
const db = new PGlite();
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
  create publication supabase_realtime;`);
await db.exec(readFileSync(SCHEMA, "utf8"));

const sb: any = fakeClient(db);
const w = (await sb.from("wholesalers").insert(WHOLESALER).select("id").single()).data;
const br = (
  await sb
    .from("branches")
    .insert(BRANCHES.map((b) => ({ name: b.name, short_name: b.short_name, sort_order: b.sort_order, wholesaler_id: w.id })))
    .select("id, short_name")
).data;
const branchIds: any = Object.fromEntries(BRANCHES.map((b) => [b.key, br.find((r: any) => r.short_name === b.short_name).id]));
await sb.from("wholesalers").update({ default_branch_id: branchIds.merkez }).eq("id", w.id);
await sb.from("staff").insert(STAFF.map((s) => ({ wholesaler_id: w.id, branch_id: branchIds[s.branch], display_name: s.display_name })));
const pr = rng(4242);
const products = (
  await sb
    .from("products")
    .insert(
      FALLBACK_PRODUCTS.map((p) => ({
        wholesaler_id: w.id,
        ...p,
        price_per_dozen: priceFor(p.category, pr),
        image_url: `${BASE}/storage/v1/object/public/products/demo-bijuteri/seed/${p.code}.jpg`,
        source: "seed",
      })),
    )
    .select("id, code, category")
).data;
const ctx = { wholesalerId: w.id, branchIds };
const plan = planStock(products);
await writeStock(sb, ctx, plan);
await writePastOrders(sb, ctx, products, plan);
console.log(`sahte supabase: demo verisi hazır (${products.length} ürün)`);

// ---------------------------------------------------------------------
// Realtime: stock tablosundaki değişiklikler (her yazmadan sonra fark alınır)
// ---------------------------------------------------------------------
type Sub = { ws: WebSocket; topic: string; id: number };
const subs: Sub[] = [];
let nextId = 1000;
const stockKey = (r: any) => `${r.product_id}|${r.branch_id}`;
async function snap() {
  const rows = (await db.query<any>(`select * from stock`)).rows;
  return new Map(rows.map((r) => [stockKey(r), JSON.stringify(r)]));
}
let snapshot = await snap();
const COLUMNS = [
  { name: "product_id", type: "uuid" },
  { name: "branch_id", type: "uuid" },
  { name: "status", type: "stock_status" },
  { name: "quantity_dozen", type: "int4" },
  { name: "location_code", type: "text" },
  { name: "needs_check", type: "bool" },
  { name: "updated_at", type: "timestamptz" },
  { name: "updated_by_name", type: "text" },
];
async function broadcastStockChanges() {
  const now = await snap();
  for (const [k, v] of now) {
    const old = snapshot.get(k);
    if (old === v) continue;
    const record = JSON.parse(v);
    for (const s of subs) {
      if (s.ws.readyState !== 1) continue;
      s.ws.send(
        JSON.stringify([
          null,
          null,
          s.topic,
          "postgres_changes",
          {
            ids: [s.id],
            data: {
              schema: "public",
              table: "stock",
              commit_timestamp: new Date().toISOString(),
              type: old ? "UPDATE" : "INSERT",
              columns: COLUMNS,
              record,
              old_record: old ? { product_id: record.product_id, branch_id: record.branch_id } : null,
              errors: null,
            },
          },
        ]),
      );
    }
  }
  snapshot = now;
}

// ---------------------------------------------------------------------
// PostgREST alt kümesi (select + eq/neq/in/is + order/limit, RPC) ve Storage
// ---------------------------------------------------------------------
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "apikey, authorization, content-type, x-client-info, accept-profile, content-profile, prefer, accept, x-supabase-api-version",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS, HEAD",
  "Access-Control-Expose-Headers": "content-range",
};
const send = (res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}) => {
  res.writeHead(status, { "content-type": "application/json", ...cors, ...headers });
  res.end(body === undefined ? "" : JSON.stringify(body));
};
const pgError = (res: ServerResponse, e: any) => {
  const code = e.code ?? "XX000";
  send(res, code === "42501" ? 403 : 400, { code, message: e.message, details: e.detail ?? null, hint: e.hint ?? null });
};
const roleOf = (req: IncomingMessage) => {
  const key = (req.headers.apikey as string) ?? "";
  return key === SERVICE_KEY ? "service_role" : key === ANON_KEY ? "anon" : null;
};
async function asRole<T>(role: string, fn: (tx: any) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    return fn(tx);
  });
}
const IDENT = /^[a-z_][a-z0-9_]*$/;
function buildSelect(table: string, params: URLSearchParams) {
  const cols = (params.get("select") ?? "*").replace(/\s+/g, "");
  if (!/^[\w,*]+$/.test(cols)) throw Object.assign(new Error("desteklenmeyen select"), { code: "PGRST100" });
  const where: string[] = [];
  const values: unknown[] = [];
  for (const [k, v] of params) {
    if (["select", "order", "limit", "offset"].includes(k) || !IDENT.test(k)) continue;
    const m = v.match(/^(eq|neq|in|is)\.([\s\S]*)$/);
    if (!m) continue;
    if (m[1] === "eq") {
      values.push(m[2]);
      where.push(`${k} = $${values.length}`);
    }
    if (m[1] === "neq") {
      values.push(m[2]);
      where.push(`${k} <> $${values.length}`);
    }
    if (m[1] === "is") where.push(`${k} is ${m[2] === "null" ? "null" : m[2] === "true" ? "true" : "false"}`);
    if (m[1] === "in") {
      values.push(
        m[2]
          .replace(/^\(|\)$/g, "")
          .split(",")
          .map((s) => s.replace(/^"|"$/g, "")),
      );
      where.push(`${k}::text = any($${values.length})`);
    }
  }
  const order = params.get("order");
  const orderSql = order
    ? " order by " +
      order
        .split(",")
        .map((o) => {
          const [c, dir] = o.split(".");
          if (!IDENT.test(c)) throw new Error("order");
          return `${c} ${dir === "desc" ? "desc" : "asc"}`;
        })
        .join(", ")
    : "";
  const limit = params.get("limit") ? ` limit ${Number(params.get("limit"))}` : "";
  return { sql: `select ${cols} from ${table}${where.length ? " where " + where.join(" and ") : ""}${orderSql}${limit}`, values };
}
function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((r) => {
    let b = "";
    req.on("data", (c) => (b += c));
    req.on("end", () => r(b));
  });
}

const images = new Map<string, Buffer>();
let blockedUntil = 0;

const server = createServer(async (req, res) => {
  const url = new URL(req.url!, BASE);
  if (req.method === "OPTIONS") return send(res, 204, undefined);
  try {
    // Storage: ürün fotoğrafı yerine "örnek görsel" yer tutucusu
    const st = url.pathname.match(/^\/storage\/v1\/object\/public\/products\/.+\/([^/]+)\.jpg$/);
    if (st) {
      const code = decodeURIComponent(st[1]);
      if (!images.has(code)) {
        const p = FALLBACK_PRODUCTS.find((x) => x.code === code);
        images.set(code, await placeholderImage(code, p?.name ?? code, p?.category ?? "Diğer"));
      }
      res.writeHead(200, { "content-type": "image/jpeg", "cache-control": "public, max-age=3600", ...cors });
      return res.end(images.get(code));
    }

    const role = roleOf(req);

    // Test uçları (prova/test betikleri için). Ağa açık olduğundan sadece service anahtarıyla.
    if (url.pathname.startsWith("/__mock/")) {
      if (role !== "service_role") return send(res, 401, { message: "service anahtarı gerekli" });
      if (url.pathname === "/__mock/stock" && req.method === "POST") {
        const body = JSON.parse(await readBody(req));
        const p = (await db.query<any>(`select id from products where code=$1`, [body.code])).rows[0];
        const b = (await db.query<any>(`select id from branches where short_name=$1`, [body.branch])).rows[0];
        await db.query(`select set_stock_status($1,$2,$3,$4,$5,$6)`, [
          p.id,
          b.id,
          body.status,
          body.quantity ?? null,
          body.actor ?? "Test",
          body.reason ?? "manuel",
        ]);
        await broadcastStockChanges();
        return send(res, 200, { ok: true });
      }
      if (url.pathname === "/__mock/drop") {
        blockedUntil = Date.now() + Number(url.searchParams.get("ms") ?? 8000);
        for (const c of wss.clients) c.terminate();
        return send(res, 200, { dropped: true });
      }
      if (url.pathname === "/__mock/subs") return send(res, 200, { subscribers: subs.filter((s) => s.ws.readyState === 1).length });
      return send(res, 404, { message: "bilinmeyen test ucu" });
    }

    const rest = url.pathname.match(/^\/rest\/v1\/(rpc\/)?([a-z_]+)$/);
    if (rest) {
      if (!role) return send(res, 401, { message: "Invalid API key" });
      if (rest[1]) {
        const args = JSON.parse((await readBody(req)) || "{}");
        const keys = Object.keys(args).filter((k) => IDENT.test(k));
        const vals = keys.map((k) => (args[k] !== null && typeof args[k] === "object" ? JSON.stringify(args[k]) : args[k]));
        const rows = await asRole(role, async (tx) => (await tx.query(`select * from ${rest[2]}(${keys.map((k, i) => `${k} => $${i + 1}`).join(", ")})`, vals)).rows);
        await broadcastStockChanges();
        return send(res, 200, rows);
      }
      if (req.method === "GET" || req.method === "HEAD") {
        const q = buildSelect(rest[2], url.searchParams);
        const rows = await asRole(role, async (tx) => (await tx.query(q.sql, q.values)).rows);
        if (String(req.headers.accept ?? "").includes("vnd.pgrst.object")) {
          if (rows.length !== 1) {
            return send(res, 406, { code: "PGRST116", message: "JSON object requested, multiple (or no) rows returned", details: `The result contains ${rows.length} rows`, hint: null });
          }
          return send(res, 200, rows[0]);
        }
        return send(res, 200, rows, { "content-range": `0-${Math.max(rows.length - 1, 0)}/*` });
      }
      return send(res, 405, { message: "sahte supabase: desteklenmiyor" });
    }
    send(res, 404, { message: "not found" });
  } catch (e) {
    pgError(res, e);
  }
});

// Realtime (Phoenix protokolü, sadece postgres_changes)
const wss = new WebSocketServer({ server, path: "/realtime/v1/websocket" });
wss.on("connection", (ws, req) => {
  const u = new URL(req.url!, BASE);
  if (Date.now() < blockedUntil) return ws.terminate();
  if (u.searchParams.get("apikey") !== ANON_KEY && u.searchParams.get("apikey") !== SERVICE_KEY) return ws.close();
  ws.on("message", (raw) => {
    const [joinRef, ref, topic, event, payload] = JSON.parse(String(raw));
    if (event === "heartbeat") return ws.send(JSON.stringify([null, ref, "phoenix", "phx_reply", { status: "ok", response: {} }]));
    if (event === "phx_join") {
      const changes = (payload?.config?.postgres_changes ?? []).map((pc: any) => {
        const id = nextId++;
        subs.push({ ws, topic, id });
        return { id, event: pc.event, schema: pc.schema, table: pc.table, filter: pc.filter };
      });
      return ws.send(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "ok", response: { postgres_changes: changes } }]));
    }
    if (event === "phx_leave") {
      for (let i = subs.length - 1; i >= 0; i--) if (subs[i].ws === ws && subs[i].topic === topic) subs.splice(i, 1);
      return ws.send(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "ok", response: {} }]));
    }
    if (ref) ws.send(JSON.stringify([joinRef, ref, topic, "phx_reply", { status: "ok", response: {} }]));
  });
  ws.on("close", () => {
    for (let i = subs.length - 1; i >= 0; i--) if (subs[i].ws === ws) subs.splice(i, 1);
  });
});

server.on("error", (err: NodeJS.ErrnoException) => {
  console.error(err.code === "EADDRINUSE" ? `✗ ${PORT} portu kullanımda. Başka bir sahte Supabase açık mı?` : err);
  process.exit(1);
});
server.listen(PORT, () => console.log(`sahte supabase: ${BASE} (hazır)`));
