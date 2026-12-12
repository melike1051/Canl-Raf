// Müşteri kataloğu verisi. Sadece anon anahtarla okunabilen görünümlerden gelir:
// public_wholesalers (IBAN yok) ve public_catalog (müşteri bilgisi yok).

import type { SupabaseClient } from "@supabase/supabase-js";

import type { FreshnessThresholds } from "./freshness";
import type { BranchStock, StockStatus } from "./stock";

export type CatalogWholesaler = FreshnessThresholds & {
  id: string;
  name: string;
  slug: string;
  whatsapp_phone: string | null;
};

export type CatalogProduct = {
  id: string;
  code: string;
  name: string;
  category: string;
  price_per_dozen: number | null;
  image_url: string | null;
  created_at: string;
  branches: BranchStock[];
  overall_status: StockStatus;
  last_updated_at: string | null;
};

export type CatalogData = { wholesaler: CatalogWholesaler; products: CatalogProduct[] };

export async function fetchCatalog(db: SupabaseClient, slug: string): Promise<CatalogData | null> {
  const { data: wholesaler, error } = await db
    .from("public_wholesalers")
    .select("id, name, slug, whatsapp_phone, fresh_hours, warn_hours, stale_hours")
    .eq("slug", slug)
    .maybeSingle();
  if (error) throw new Error(`Katalog okunamadı: ${error.message}`);
  if (!wholesaler) return null;

  // Tükenenler de alınır: Realtime ile tekrar 'var' olurlarsa ürün bilgisi elimizde olsun.
  const { data: products, error: pErr } = await db
    .from("public_catalog")
    .select(
      "id, code, name, category, price_per_dozen, image_url, created_at, branches, overall_status, last_updated_at",
    )
    .eq("wholesaler_id", wholesaler.id)
    .order("category")
    .order("code");
  if (pErr) throw new Error(`Ürünler okunamadı: ${pErr.message}`);

  return {
    wholesaler: wholesaler as CatalogWholesaler,
    products: (products ?? []).map((p) => ({
      ...p,
      price_per_dozen: p.price_per_dozen === null ? null : Number(p.price_per_dozen),
    })) as CatalogProduct[],
  };
}
