// Demo verisini baştan kurar: npm run seed
//
// Fotoğraflar: seed-images/<Kategori>/<KOD Ad>.jpg  (örn. seed-images/Küpe/BK-001 Pembe inci küpe.jpg)
// Klasör yoksa ya da boşsa yer tutucu görsellerle 36 kurgusal ürün oluşturulur.
// Mevcut "demo-bijuteri" toptancısı ve ona bağlı HER ŞEY silinir.

import { readdir, readFile, stat } from "node:fs/promises";
import path from "node:path";

import { compressImage as compress, placeholderImage } from "../src/lib/image";
import { parseFileName } from "../src/lib/parseFileName";
import { MAX_IMAGE_BYTES, ensureBucket, publicImageUrl } from "../src/lib/storage";

import {
  BRANCHES,
  CATEGORIES,
  DEMO_SLUG,
  FALLBACK_PRODUCTS,
  HERO_CODE,
  STAFF,
  STORAGE_BUCKET,
  WHOLESALER,
  check,
  getAdminClient,
  must,
  planStock,
  priceFor,
  rng,
  writePastOrders,
  writeStock,
  type BranchKey,
  type DemoContext,
} from "./lib/demo";

const SEED_DIR = path.join(process.cwd(), "seed-images");
const IMAGE_EXT = /\.(jpe?g|png|webp)$/i;
const MAX_BYTES = MAX_IMAGE_BYTES;

type SourceProduct = {
  code: string;
  name: string;
  category: string;
  image: () => Promise<Buffer>; // JPEG
};

// ---------------------------------------------------------------------
// Ürün kaynağı
// ---------------------------------------------------------------------
async function exists(p: string) {
  try {
    return (await stat(p)).isDirectory();
  } catch {
    return false;
  }
}

async function productsFromFolder(): Promise<SourceProduct[]> {
  if (!(await exists(SEED_DIR))) return [];
  const out: SourceProduct[] = [];
  const entries = await readdir(SEED_DIR, { withFileTypes: true });

  const addFile = async (dir: string, file: string, category: string) => {
    if (!IMAGE_EXT.test(file)) return;
    const full = path.join(dir, file);
    if ((await stat(full)).size > MAX_BYTES) {
      console.warn(`  atlandı (10 MB üstü): ${file}`);
      return;
    }
    const parsed = parseFileName(file.normalize("NFC"));
    out.push({
      code: parsed.code ?? "",
      name: parsed.name,
      category,
      image: async () => compress(await readFile(full)),
    });
  };

  for (const e of entries) {
    if (e.isDirectory()) {
      const dir = path.join(SEED_DIR, e.name);
      for (const f of await readdir(dir)) await addFile(dir, f, e.name.normalize("NFC"));
    } else if (e.isFile()) {
      await addFile(SEED_DIR, e.name, "Diğer");
    }
  }

  // Kodu olmayanlara otomatik kod; tekrar eden kodları ayıkla.
  let auto = 1;
  const seen = new Set<string>();
  return out
    .sort((a, b) => (a.code || "~").localeCompare(b.code || "~") || a.name.localeCompare(b.name))
    .map((p) => {
      if (!p.code) p.code = `IMP-${String(auto++).padStart(3, "0")}`;
      return p;
    })
    .filter((p) => {
      if (seen.has(p.code)) {
        console.warn(`  atlandı (tekrar eden kod): ${p.code} ${p.name}`);
        return false;
      }
      seen.add(p.code);
      return true;
    });
}

function fallbackProducts(): SourceProduct[] {
  return FALLBACK_PRODUCTS.map((p) => ({
    ...p,
    image: () => placeholderImage(p.code, p.name, p.category),
  }));
}

// ---------------------------------------------------------------------
// Ana akış
// ---------------------------------------------------------------------
async function main() {
  const db = getAdminClient();

  let source = await productsFromFolder();
  if (source.length === 0) {
    console.log("seed-images/ boş ya da yok → yer tutucu görsellerle 36 örnek ürün kullanılacak.");
    source = fallbackProducts();
  } else {
    console.log(`seed-images/ içinde ${source.length} fotoğraf bulundu.`);
    if (!source.some((p) => p.code === HERO_CODE)) {
      console.warn(`  Uyarı: ${HERO_CODE} yok. Demo senaryosu bu ürünü kullanıyor.`);
    }
  }

  // 1) Eski demo verisini sil (cascade: şubeler, ürünler, stok, siparişler...)
  console.log("Eski demo verisi siliniyor…");
  const { data: old } = await db.from("wholesalers").select("id").eq("slug", DEMO_SLUG).maybeSingle();
  if (old) {
    // Önce siparişler: order_items ürünleri korumalı (sipariş geçmişi sessizce silinmesin diye).
    check(await db.from("orders").delete().eq("wholesaler_id", old.id), "Eski siparişler silinemedi");
    check(await db.from("wholesalers").delete().eq("id", old.id), "Eski veri silinemedi");
  }

  // 2) Toptancı, şubeler, çalışanlar
  const w = must(
    await db.from("wholesalers").insert(WHOLESALER).select("id").single(),
    "Toptancı eklenemedi",
  );
  const branchRows = must(
    await db
      .from("branches")
      .insert(
        BRANCHES.map((b) => ({
          name: b.name,
          short_name: b.short_name,
          sort_order: b.sort_order,
          wholesaler_id: w.id,
        })),
      )
      .select("id, short_name"),
    "Şubeler eklenemedi",
  );
  const branchIds = Object.fromEntries(
    BRANCHES.map((b) => [b.key, branchRows.find((r) => r.short_name === b.short_name)!.id]),
  ) as Record<BranchKey, string>;
  const ctx: DemoContext = { wholesalerId: w.id, branchIds };

  check(
    await db.from("wholesalers").update({ default_branch_id: branchIds.merkez }).eq("id", w.id), "Varsayılan şube ayarlanamadı",
  );
  check(
    await db.from("staff").insert(
      STAFF.map((s) => ({
        wholesaler_id: w.id,
        branch_id: branchIds[s.branch],
        display_name: s.display_name,
      })),
    ), "Çalışanlar eklenemedi",
  );

  // 3) Storage bucket (herkese açık okuma)
  await ensureBucket(db);

  // 4) Ürünler + fotoğraflar
  console.log(`${source.length} ürün yükleniyor…`);
  const priceRng = rng(4242);
  const products: { id: string; code: string; category: string }[] = [];
  const BATCH = 5;
  for (let i = 0; i < source.length; i += BATCH) {
    const batch = source.slice(i, i + BATCH);
    const uploaded = await Promise.all(
      batch.map(async (p) => {
        const filePath = `${DEMO_SLUG}/${p.code}.jpg`;
        must(
          await db.storage
            .from(STORAGE_BUCKET)
            .upload(filePath, await p.image(), { contentType: "image/jpeg", upsert: true }),
          `Fotoğraf yüklenemedi (${p.code})`,
        );
        return { ...p, image_url: publicImageUrl(db, filePath) };
      }),
    );
    const rows = must(
      await db
        .from("products")
        .insert(
          uploaded.map((p) => ({
            wholesaler_id: w.id,
            code: p.code,
            name: p.name,
            category: p.category,
            price_per_dozen: priceFor(p.category, priceRng),
            image_url: p.image_url,
            source: "seed",
          })),
        )
        .select("id, code, category"),
      "Ürünler eklenemedi",
    );
    products.push(...rows);
    process.stdout.write(`  ${products.length}/${source.length}\r`);
  }
  console.log();

  // 5) Stok + hareketler
  const plan = planStock(products);
  await writeStock(db, ctx, plan);

  // 6) Geçmiş siparişler
  await writePastOrders(db, ctx, products, plan);

  // Özet
  const count = (status: string) => plan.filter((p) => p.status === status).length;
  const usedCategories = [...new Set(products.map((p) => p.category))];
  console.log("\n✓ Demo verisi hazır");
  console.log(`  Toptancı: ${WHOLESALER.name} (/katalog/${DEMO_SLUG})`);
  console.log(`  Şubeler: ${BRANCHES.map((b) => b.short_name).join(", ")}`);
  console.log(`  Çalışanlar: ${STAFF.map((s) => s.display_name).join(", ")}`);
  console.log(`  Ürün: ${products.length} · Kategoriler: ${usedCategories.join(", ")}`);
  console.log(`  Stok satırı: ${plan.length} (var ${count("var")}, az ${count("az")}, yok ${count("yok")})`);
  console.log(`  Raf adresli: ${plan.filter((p) => p.location_code).length}, miktarı bilinen: ${plan.filter((p) => p.quantity_dozen !== null).length}`);
  console.log("  Geçmiş sipariş: 2 (hazır, teslim)");
  if (!usedCategories.every((c) => (CATEGORIES as readonly string[]).includes(c) || c === "Diğer")) {
    console.log("  Not: Bazı kategoriler standart listenin dışında (klasör adından geldi).");
  }
}

main().catch((err) => {
  console.error("\n✗ Seed başarısız:", err instanceof Error ? err.message : err);
  process.exit(1);
});
