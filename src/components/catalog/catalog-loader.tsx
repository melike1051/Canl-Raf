import { notFound } from "next/navigation";
import { connection } from "next/server";

import { CatalogApp } from "@/components/catalog/catalog-app";
import { fetchCatalog, type CatalogData } from "@/lib/catalog-data";
import { createAnonClient, isSupabaseConfigured } from "@/lib/supabase-browser";

/** İlk görüntü sunucuda (anon anahtarla) hazırlanır; sonrası tarayıcıda canlı güncellenir. */
export async function CatalogLoader({ params, embed = false }: { params: Promise<{ slug: string }>; embed?: boolean }) {
  const { slug } = await params;
  if (!/^[a-z0-9-]{3,60}$/.test(slug)) notFound();
  // Canlı stok: sayfa önceden (sabit kopya olarak) üretilmesin, her istekte okunsun.
  await connection();

  let initial: CatalogData | null = null;
  let initialError: string | null = null;
  if (!isSupabaseConfigured()) {
    initialError = "Katalog şu an hazır değil (Supabase ayarlanmamış).";
  } else {
    try {
      initial = await fetchCatalog(createAnonClient(), slug);
    } catch (err) {
      console.error(err);
      initialError = "Katalog yüklenemedi.";
    }
    // try dışında: notFound() bir istisna fırlatır, catch onu yutmasın.
    if (!initial && !initialError) notFound();
  }

  return <CatalogApp slug={slug} initial={initial} initialError={initialError} embed={embed} />;
}
