// Katalog oluşturma: Drive'dan içe aktarma, toplu yükleme ve örnek katalog.
// Sadece sunucu route'larından (service role istemcisiyle) çağrılır.
// Veritabanı, Drive ve görsel işlemleri dışarıdan verilir; bu sayede test edilebilir.

import type { SupabaseClient } from "@supabase/supabase-js";

import { BRANCHES, DEMO_SLUG, FALLBACK_PRODUCTS, planStock, priceFor, rng } from "./demo-data";
import { DriveError, type DriveFile, type DriveListing } from "./drive";
import { parseFileName } from "./parseFileName";
import { uploadProductImage } from "./storage";

export type Wholesaler = {
  id: string;
  slug: string;
  name: string;
  drive_folder_id: string | null;
  branchIds: string[];
  branches: { id: string; short_name: string }[];
};

export type ImportCounts = {
  created: number;
  updated: number;
  unchanged: number;
  skipped: number;
  deactivated: number;
};

export type ImportIssue = { name: string; reason: string };

export type ImportDeps = {
  db: SupabaseClient;
  /** Drive'dan indirir (DriveClient.download). */
  download: (fileId: string) => Promise<Buffer>;
  /** Ham görseli JPEG'e sıkıştırır (compressImage). */
  compress: (input: Buffer) => Promise<Buffer>;
  /** Sıkıştırılmış görseli yükleyip herkese açık URL döner. */
  upload?: (path: string, jpeg: Buffer) => Promise<string>;
};

const ACTOR_DRIVE = "Drive içe aktarma";
const ACTOR_UPLOAD = "Fotoğraf yükleme";
const PARALLEL = 5;

function fail(what: string, error: { message: string } | null): asserts error is null {
  if (error) throw new Error(`${what}: ${error.message}`);
}

/** Uygulamanın tek toptancısı (demo). Gerçek üründe oturumdaki işletmeden gelir. */
export async function getWholesaler(db: SupabaseClient): Promise<Wholesaler> {
  const slug = process.env.WHOLESALER_SLUG || DEMO_SLUG;
  const { data: w, error } = await db
    .from("wholesalers")
    .select("id, slug, name, drive_folder_id")
    .eq("slug", slug)
    .maybeSingle();
  fail("Toptancı okunamadı", error);
  if (!w) throw new Error(`"${slug}" toptancısı bulunamadı. Önce şemayı kurup 'npm run seed' çalıştırın.`);

  const { data: branches, error: bErr } = await db
    .from("branches")
    .select("id, short_name, sort_order")
    .eq("wholesaler_id", w.id)
    .order("sort_order");
  fail("Şubeler okunamadı", bErr);

  return {
    ...(w as Omit<Wholesaler, "branchIds" | "branches">),
    branches: (branches ?? []).map((b) => ({ id: b.id, short_name: b.short_name })),
    branchIds: (branches ?? []).map((b) => b.id),
  };
}

// ---------------------------------------------------------------------
// Kod ayırma: aynı kod iki ürüne verilmesin, kodsuzlara IMP-001...
// ---------------------------------------------------------------------
export class CodeBook {
  private byCode = new Map<string, { id: string; drive_file_id: string | null }>();
  private claimed = new Set<string>();
  private nextAuto = 1;

  static async load(db: SupabaseClient, wholesalerId: string): Promise<CodeBook> {
    const book = new CodeBook();
    const { data, error } = await db
      .from("products")
      .select("id, code, drive_file_id")
      .eq("wholesaler_id", wholesalerId);
    fail("Ürün kodları okunamadı", error);
    for (const p of data ?? []) book.byCode.set(p.code, { id: p.id, drive_file_id: p.drive_file_id });
    return book;
  }

  find(code: string) {
    return this.byCode.get(code);
  }

  isFree(code: string) {
    return !this.byCode.has(code) && !this.claimed.has(code);
  }

  claim(code: string) {
    this.claimed.add(code);
  }

  auto(prefix = "IMP"): string {
    for (;;) {
      const code = `${prefix}-${String(this.nextAuto++).padStart(3, "0")}`;
      if (this.isFree(code)) {
        this.claim(code);
        return code;
      }
    }
  }
}

/** Yeni ürün + bütün şubelerde 'var' stok (+ hareket kaydı). */
export async function createProduct(
  db: SupabaseClient,
  w: Wholesaler,
  p: {
    code: string;
    name: string;
    category: string;
    price_per_dozen: number | null;
    image_url: string;
    source: "drive" | "upload" | "seed";
    drive_file_id?: string | null;
    drive_md5?: string | null;
  },
  actor: string,
) {
  const { data, error } = await db
    .from("products")
    .insert({ ...p, wholesaler_id: w.id, is_active: true })
    .select("id, code, name, category, price_per_dozen, image_url")
    .single();
  fail(`Ürün eklenemedi (${p.code})`, error);

  for (const branchId of w.branchIds) {
    const { error: sErr } = await db.rpc("set_stock_status", {
      p_product: data.id,
      p_branch: branchId,
      p_status: "var",
      p_quantity: null,
      p_actor: actor,
      p_reason: "ice_aktarma",
    });
    fail(`Stok yazılamadı (${p.code})`, sErr);
  }
  return data as {
    id: string;
    code: string;
    name: string;
    category: string;
    price_per_dozen: number | null;
    image_url: string;
  };
}

async function inParallel<T>(items: T[], fn: (item: T) => Promise<void>) {
  for (let i = 0; i < items.length; i += PARALLEL) {
    await Promise.all(items.slice(i, i + PARALLEL).map(fn));
  }
}

// ---------------------------------------------------------------------
// Drive'dan içe aktarma — parça parça (Vercel zaman aşımına takılmamak için)
// ---------------------------------------------------------------------
export type DriveBatchResult = {
  total: number;
  nextCursor: number;
  done: boolean;
  counts: ImportCounts;
  issues: ImportIssue[];
};

type Plan =
  | { kind: "unchanged"; file: DriveFile }
  | { kind: "reactivate"; file: DriveFile; productId: string }
  | { kind: "refresh"; file: DriveFile; productId: string }
  | { kind: "link"; file: DriveFile; productId: string }
  | { kind: "create"; file: DriveFile; code: string; name: string; price: number | null }
  | { kind: "skip"; file: DriveFile; reason: string };

export async function runDriveImportBatch(
  deps: ImportDeps,
  w: Wholesaler,
  listing: DriveListing,
  cursor: number,
  batchSize = 10,
): Promise<DriveBatchResult> {
  const { db } = deps;
  const upload = deps.upload ?? ((path, jpeg) => uploadProductImage(db, path, jpeg));
  const counts: ImportCounts = { created: 0, updated: 0, unchanged: 0, skipped: 0, deactivated: 0 };
  const issues: ImportIssue[] = [];
  const total = listing.images.length;

  // İlk parçada: klasörden silinen dosyaların ürünlerini pasif yap (silme yok).
  if (cursor === 0) {
    const present = new Set(listing.images.map((f) => f.id));
    const { data: driveProducts, error } = await db
      .from("products")
      .select("id, drive_file_id")
      .eq("wholesaler_id", w.id)
      .eq("source", "drive")
      .eq("is_active", true);
    fail("Ürünler okunamadı", error);
    const gone = (driveProducts ?? []).filter((p) => p.drive_file_id && !present.has(p.drive_file_id));
    if (gone.length) {
      const { error: uErr } = await db
        .from("products")
        .update({ is_active: false })
        .in(
          "id",
          gone.map((p) => p.id),
        );
      fail("Ürünler pasifleştirilemedi", uErr);
      counts.deactivated = gone.length;
    }
    for (const s of listing.skipped) {
      issues.push(s);
      counts.skipped++;
    }
  }

  const slice = listing.images.slice(cursor, cursor + batchSize);
  if (slice.length === 0) {
    return { total, nextCursor: total, done: true, counts, issues };
  }

  // Bu parçadaki dosyaların mevcut ürünleri
  const { data: existing, error: exErr } = await db
    .from("products")
    .select("id, drive_file_id, drive_md5, is_active")
    .eq("wholesaler_id", w.id)
    .in(
      "drive_file_id",
      slice.map((f) => f.id),
    );
  fail("Ürünler okunamadı", exErr);
  const byFile = new Map((existing ?? []).map((p) => [p.drive_file_id as string, p]));

  // 1) Planı SIRAYLA çıkar (kod çakışmaları paralel işlerde karışmasın).
  const book = await CodeBook.load(db, w.id);
  const plans: Plan[] = slice.map((file) => {
    const prev = byFile.get(file.id);
    if (prev) {
      const changed = !file.md5 || !prev.drive_md5 || file.md5 !== prev.drive_md5;
      if (changed) return { kind: "refresh", file, productId: prev.id };
      if (!prev.is_active) return { kind: "reactivate", file, productId: prev.id };
      return { kind: "unchanged", file };
    }

    const parsed = parseFileName(file.name);
    if (parsed.code) {
      const owner = book.find(parsed.code);
      if (owner && !owner.drive_file_id && book.isFree(`link:${parsed.code}`)) {
        // Elle/seed ile eklenmiş aynı kodlu ürün: Drive dosyasına bağla.
        book.claim(`link:${parsed.code}`);
        return { kind: "link", file, productId: owner.id };
      }
      if (!book.isFree(parsed.code)) {
        return { kind: "skip", file, reason: `${parsed.code} kodu başka bir üründe de var` };
      }
      book.claim(parsed.code);
      return { kind: "create", file, code: parsed.code, name: parsed.name, price: parsed.price };
    }
    return { kind: "create", file, code: book.auto(), name: parsed.name, price: parsed.price };
  });

  // 2) Uygula (5'erli paralel). Klasör geneli hatalarda (indirme engeli, kota) tümden dur.
  const imagePath = (file: DriveFile) => `${w.slug}/drive/${file.id}.jpg`;
  const fetchImage = async (file: DriveFile) => {
    const raw = await deps.download(file.id);
    try {
      return await deps.compress(raw);
    } catch {
      throw new Error("Fotoğraf okunamadı (bozuk ya da desteklenmeyen dosya)");
    }
  };

  let fatal: DriveError | null = null;
  await inParallel(plans, async (plan) => {
    if (fatal) return;
    const { file } = plan;
    try {
      switch (plan.kind) {
        case "unchanged":
          counts.unchanged++;
          return;
        case "skip":
          counts.skipped++;
          issues.push({ name: file.name, reason: plan.reason });
          return;
        case "reactivate": {
          const { error } = await db.from("products").update({ is_active: true }).eq("id", plan.productId);
          fail("Ürün güncellenemedi", error);
          counts.updated++;
          return;
        }
        case "refresh":
        case "link": {
          const url = await upload(imagePath(file), await fetchImage(file));
          const patch: Record<string, unknown> = {
            image_url: url,
            drive_md5: file.md5,
            is_active: true,
          };
          if (plan.kind === "link") Object.assign(patch, { drive_file_id: file.id, source: "drive" });
          const { error } = await db.from("products").update(patch).eq("id", plan.productId);
          fail("Ürün güncellenemedi", error);
          counts.updated++;
          return;
        }
        case "create": {
          const url = await upload(imagePath(file), await fetchImage(file));
          await createProduct(
            db,
            w,
            {
              code: plan.code,
              name: plan.name,
              category: file.category,
              price_per_dozen: plan.price,
              image_url: url,
              source: "drive",
              drive_file_id: file.id,
              drive_md5: file.md5,
            },
            ACTOR_DRIVE,
          );
          counts.created++;
          return;
        }
      }
    } catch (err) {
      if (err instanceof DriveError && ["download_blocked", "quota", "key_invalid", "api_disabled", "no_key"].includes(err.code)) {
        fatal = err;
        return;
      }
      counts.skipped++;
      issues.push({ name: file.name, reason: err instanceof Error ? err.message : "Bilinmeyen hata" });
    }
  });
  if (fatal) throw fatal;

  const nextCursor = Math.min(cursor + slice.length, total);
  return { total, nextCursor, done: nextCursor >= total, counts, issues };
}

// ---------------------------------------------------------------------
// Toplu fotoğraf yükleme: tarayıcı imzalı URL ile Storage'a yükler,
// sonra burada ürün kayıtları oluşturulur.
// ---------------------------------------------------------------------
export async function createUploadedProducts(
  db: SupabaseClient,
  w: Wholesaler,
  items: { path: string; fileName: string; category: string }[],
  publicUrl: (path: string) => string,
) {
  const book = await CodeBook.load(db, w.id);
  const created: Awaited<ReturnType<typeof createProduct>>[] = [];
  const issues: ImportIssue[] = [];

  for (const item of items) {
    const parsed = parseFileName(item.fileName);
    let code = parsed.code;
    if (code && !book.isFree(code)) {
      issues.push({ name: item.fileName, reason: `${code} kodu zaten var, otomatik kod verildi` });
      code = null;
    }
    code = code ?? book.auto("YK");
    book.claim(code);
    try {
      created.push(
        await createProduct(
          db,
          w,
          {
            code,
            name: parsed.name,
            category: item.category,
            price_per_dozen: parsed.price,
            image_url: publicUrl(item.path),
            source: "upload",
          },
          ACTOR_UPLOAD,
        ),
      );
    } catch (err) {
      issues.push({ name: item.fileName, reason: err instanceof Error ? err.message : "Kaydedilemedi" });
    }
  }
  return { created, issues };
}

// ---------------------------------------------------------------------
// "Örnek kataloğu yükle" — Drive çalışmazsa demo yedeği.
// Eksik örnek ürünleri ekler; mevcut ürünlere ve siparişlere dokunmaz.
// ---------------------------------------------------------------------
export async function loadSampleCatalog(
  db: SupabaseClient,
  w: Wholesaler,
  makeImage: (code: string, name: string, category: string) => Promise<Buffer>,
  upload?: (path: string, jpeg: Buffer) => Promise<string>,
) {
  const put = upload ?? ((path, jpeg) => uploadProductImage(db, path, jpeg));
  const book = await CodeBook.load(db, w.id);
  const missing = FALLBACK_PRODUCTS.filter((p) => book.isFree(p.code));
  const existingCodes = FALLBACK_PRODUCTS.filter((p) => !book.isFree(p.code)).map((p) => p.code);

  // Pasif yapılmış örnek ürünleri geri aç.
  if (existingCodes.length) {
    const { error } = await db
      .from("products")
      .update({ is_active: true })
      .eq("wholesaler_id", w.id)
      .in("code", existingCodes);
    fail("Ürünler aktifleştirilemedi", error);
  }

  const priceRng = rng(4242);
  const prices = new Map(FALLBACK_PRODUCTS.map((p) => [p.code, priceFor(p.category, priceRng)]));
  const inserted: { id: string; code: string; category: string }[] = [];

  await inParallel(missing, async (p) => {
    const url = await put(`${w.slug}/seed/${p.code}.jpg`, await makeImage(p.code, p.name, p.category));
    const { data, error } = await db
      .from("products")
      .insert({
        wholesaler_id: w.id,
        code: p.code,
        name: p.name,
        category: p.category,
        price_per_dozen: prices.get(p.code),
        image_url: url,
        source: "seed",
      })
      .select("id, code, category")
      .single();
    fail(`Ürün eklenemedi (${p.code})`, error);
    inserted.push(data);
  });

  // Stok: şubeler demo şubeleriyse hikâyeli dağılım, değilse her yerde 'var'.
  const branchByKey = Object.fromEntries(
    BRANCHES.map((b) => [b.key, w.branches.find((x) => x.short_name === b.short_name)?.id]),
  ) as Record<string, string | undefined>;
  const demoBranches = BRANCHES.every((b) => branchByKey[b.key]);
  const now = Date.now();

  const stockRows = demoBranches
    ? planStock(inserted).map((r) => ({
        product_id: r.product_id,
        branch_id: branchByKey[r.branch]!,
        status: r.status,
        quantity_dozen: r.quantity_dozen,
        location_code: r.location_code,
        needs_check: false,
        updated_at: new Date(now - r.age_minutes * 60_000).toISOString(),
        updated_by_name: r.updated_by_name,
      }))
    : inserted.flatMap((p) =>
        w.branchIds.map((branch_id) => ({
          product_id: p.id,
          branch_id,
          status: "var" as const,
          quantity_dozen: null,
          location_code: null,
          needs_check: false,
          updated_at: new Date(now).toISOString(),
          updated_by_name: "Sistem",
        })),
      );

  if (stockRows.length) {
    const { error } = await db.from("stock").upsert(stockRows, { onConflict: "product_id,branch_id" });
    fail("Stok yazılamadı", error);
    const { error: mErr } = await db.from("stock_movements").insert(
      stockRows.map((r) => ({
        product_id: r.product_id,
        branch_id: r.branch_id,
        prev_status: null,
        new_status: r.status,
        prev_quantity: null,
        new_quantity: r.quantity_dozen,
        reason: "ice_aktarma",
        actor_name: "Örnek katalog",
        created_at: r.updated_at,
      })),
    );
    fail("Stok hareketleri yazılamadı", mErr);
  }

  return { created: inserted.length, reactivated: existingCodes.length };
}
