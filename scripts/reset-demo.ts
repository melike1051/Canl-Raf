// Her provadan önce: npm run reset-demo
// - Bütün siparişleri ve stok hareketlerini siler
// - Stoğu seed'deki başlangıç durumuna döndürür (BK-001 dahil), needs_check'leri sıfırlar
// - updated_at değerlerini "şimdi"ye göre yeniden dağıtır
// - 2 geçmiş siparişi yeniden oluşturur
// Ürünlere ve fotoğraflara dokunmaz (pasif yapılan ürünler yeniden aktif edilir).

import {
  DEMO_SLUG,
  check,
  getAdminClient,
  loadContext,
  must,
  planStock,
  writePastOrders,
  writeStock,
} from "./lib/demo";

async function main() {
  const db = getAdminClient();
  const ctx = await loadContext(db);

  const products = must(
    await db
      .from("products")
      .select("id, code, category, source")
      .eq("wholesaler_id", ctx.wholesalerId),
    "Ürünler okunamadı",
  );
  const productIds = products.map((p) => p.id);
  console.log(`${DEMO_SLUG}: ${products.length} ürün`);

  console.log("Siparişler siliniyor…");
  check(await db.from("orders").delete().eq("wholesaler_id", ctx.wholesalerId), "Siparişler silinemedi");

  console.log("Stok ve hareketler sıfırlanıyor…");
  check(
    await db.from("stock_movements").delete().in("branch_id", Object.values(ctx.branchIds)), "Stok hareketleri silinemedi",
  );
  check(await db.from("stock").delete().in("branch_id", Object.values(ctx.branchIds)), "Stok silinemedi");
  if (productIds.length) {
    check(
      await db.from("products").update({ is_active: true }).eq("wholesaler_id", ctx.wholesalerId).eq("source", "seed"), "Ürünler aktifleştirilemedi",
    );
  }

  const plan = planStock(products);
  await writeStock(db, ctx, plan);
  await writePastOrders(db, ctx, products, plan);

  console.log(`\n✓ Demo sıfırlandı: ${plan.length} stok satırı, 2 geçmiş sipariş.`);
}

main().catch((err) => {
  console.error("\n✗ Sıfırlama başarısız:", err instanceof Error ? err.message : err);
  process.exit(1);
});
