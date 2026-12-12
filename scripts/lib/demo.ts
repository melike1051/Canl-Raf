// seed.ts ve reset-demo.ts'in ortak parçaları.
// SADECE yerelde çalışır: service role anahtarı kullanır.

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

import { DEMO_SLUG, HERO_CODE, type BranchKey, type StockPlanRow } from "../../src/lib/demo-data";

export * from "../../src/lib/demo-data";
export { STORAGE_BUCKET } from "../../src/lib/storage";

// ---------------------------------------------------------------------
// Ortam
// ---------------------------------------------------------------------
export function getAdminClient(): SupabaseClient {
  if (process.env.VERCEL || process.env.CI) {
    console.error("Bu betik sadece yerel makinede çalıştırılır.");
    process.exit(1);
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    console.error(
      "NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY .env.local içinde tanımlı olmalı.",
    );
    process.exit(1);
  }
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

type Res<T> = { data: T; error: { message: string } | null };

/** Veri döndüren çağrılar: hata ya da boş sonuçta Türkçe bağlamla fırlatır. */
export function must<T>(res: Res<T>, what: string): NonNullable<T> {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  if (res.data === null || res.data === undefined) throw new Error(`${what}: sonuç boş`);
  return res.data as NonNullable<T>;
}

/** Veri döndürmeyen yazmalar: sadece hatayı kontrol eder. */
export function check(res: { error: { message: string } | null }, what: string): void {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
}

// ---------------------------------------------------------------------
// Yazma yardımcıları
// ---------------------------------------------------------------------
export type DemoContext = {
  wholesalerId: string;
  branchIds: Record<BranchKey, string>;
};

export async function loadContext(db: SupabaseClient): Promise<DemoContext> {
  const { data: w, error } = await db
    .from("wholesalers")
    .select("id")
    .eq("slug", DEMO_SLUG)
    .maybeSingle();
  if (error) throw new Error(`Toptancı okunamadı: ${error.message}`);
  if (!w) throw new Error(`"${DEMO_SLUG}" bulunamadı. Önce: npm run seed`);
  const branches = must(
    await db.from("branches").select("id, short_name").eq("wholesaler_id", w.id),
    "Şubeler okunamadı",
  );
  const byShort = (s: string) => {
    const b = branches.find((x) => x.short_name === s);
    if (!b) throw new Error(`Şube bulunamadı: ${s}`);
    return b.id as string;
  };
  return {
    wholesalerId: w.id,
    branchIds: { merkez: byShort("Merkez"), mahmutpasa: byShort("Mahmutpaşa") },
  };
}

/** Stoğu plana göre yazar ve her satır için 'ice_aktarma' hareketi ekler. */
export async function writeStock(db: SupabaseClient, ctx: DemoContext, plan: StockPlanRow[]) {
  const now = Date.now();
  const rows = plan.map((p) => ({
    product_id: p.product_id,
    branch_id: ctx.branchIds[p.branch],
    status: p.status,
    quantity_dozen: p.quantity_dozen,
    location_code: p.location_code,
    needs_check: false,
    updated_at: new Date(now - p.age_minutes * 60_000).toISOString(),
    updated_by_name: p.updated_by_name,
  }));
  for (let i = 0; i < rows.length; i += 500) {
    check(
      await db.from("stock").upsert(rows.slice(i, i + 500), { onConflict: "product_id,branch_id" }), "Stok yazılamadı",
    );
  }

  const movements = rows.map((r) => ({
    product_id: r.product_id,
    branch_id: r.branch_id,
    prev_status: null,
    new_status: r.status,
    prev_quantity: null,
    new_quantity: r.quantity_dozen,
    reason: "ice_aktarma",
    actor_name: "Sistem",
    created_at: r.updated_at,
  }));
  for (let i = 0; i < movements.length; i += 500) {
    check(await db.from("stock_movements").insert(movements.slice(i, i + 500)), "Stok hareketleri yazılamadı");
  }
}

/** Panelde boş görünmesin diye 2 geçmiş sipariş: biri 'hazir', biri 'teslim'. */
export async function writePastOrders(
  db: SupabaseClient,
  ctx: DemoContext,
  products: { id: string; code: string }[],
  plan: StockPlanRow[],
) {
  const inStock = (branch: BranchKey) =>
    products.filter(
      (p) =>
        p.code !== HERO_CODE &&
        plan.some((s) => s.product_id === p.id && s.branch === branch && s.status === "var"),
    );
  const merkez = inStock("merkez");
  const mp = inStock("mahmutpasa").filter((p) => !merkez.slice(0, 3).includes(p));

  const hour = 3_600_000;
  const now = Date.now();
  const iso = (msAgo: number) => new Date(now - msAgo).toISOString();

  const orders = [
    {
      public_code: "H7KQ2M",
      customer_name: "Butik Lale",
      customer_phone: "905550001001",
      note: "Kargo ile gönderilecek.",
      status: "hazir",
      created_at: iso(5 * hour),
      confirmed_at: iso(4.5 * hour),
      ready_at: iso(3 * hour),
      delivered_at: null,
      items: [
        { product: merkez[0], qty: 2, branch: "merkez" as BranchKey, by: "Ayşe" },
        { product: merkez[1], qty: 1, branch: "merkez" as BranchKey, by: "Mehmet" },
        { product: mp[0], qty: 3, branch: "mahmutpasa" as BranchKey, by: "Zeynep" },
      ],
    },
    {
      public_code: "T3XW9P",
      customer_name: "Mina Aksesuar",
      customer_phone: "905550001002",
      note: null,
      status: "teslim",
      created_at: iso(28 * hour),
      confirmed_at: iso(27 * hour),
      ready_at: iso(25 * hour),
      delivered_at: iso(22 * hour),
      items: [
        { product: merkez[2], qty: 4, branch: "merkez" as BranchKey, by: "Ayşe" },
        { product: merkez[3], qty: 2, branch: "merkez" as BranchKey, by: "Ayşe" },
      ],
    },
  ];

  for (const o of orders) {
    const items = o.items.filter((i) => i.product);
    if (items.length === 0) continue;
    const { items: _ignored, ...orderRow } = o;
    void _ignored;
    const created = must(
      await db
        .from("orders")
        .insert({ ...orderRow, wholesaler_id: ctx.wholesalerId })
        .select("id")
        .single(),
      "Geçmiş sipariş yazılamadı",
    );
    check(
      await db.from("order_items").insert(
        items.map((i) => ({
          order_id: created.id,
          product_id: i.product.id,
          quantity_dozen: i.qty,
          suggested_branch_id: ctx.branchIds[i.branch],
          assigned_branch_id: ctx.branchIds[i.branch],
          status: "toplandi",
          picked_at: o.ready_at,
          picked_by_name: i.by,
        })),
      ), "Geçmiş sipariş kalemleri yazılamadı",
    );
    const branches = [...new Set(items.map((i) => i.branch))];
    check(
      await db.from("order_branch_tasks").insert(
        branches.map((b) => ({
          order_id: created.id,
          branch_id: ctx.branchIds[b],
          status: "hazir",
          started_at: o.confirmed_at,
          ready_at: o.ready_at,
        })),
      ), "Geçmiş sipariş görevleri yazılamadı",
    );
  }
}
