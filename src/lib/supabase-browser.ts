import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Anon istemci: SADECE anon anahtar. Yalnızca katalog verisini okur
// (products, stock, branches, public_catalog, public_wholesalers) ve stock için Realtime dinler.
// Hiçbir yazma işlemi bu istemciyle yapılmaz; yazmalar /api route'larından geçer.

export function isSupabaseConfigured(): boolean {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);
}

/** Yeni bir anon istemci (sunucuda her istek için). */
export function createAnonClient(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL ve NEXT_PUBLIC_SUPABASE_ANON_KEY tanımlı değil (.env.local).");
  }
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

let client: SupabaseClient | null = null;

/** Tarayıcıda tek, paylaşılan istemci (Realtime bağlantısı tek kalsın). */
export function getSupabaseBrowser(): SupabaseClient {
  client ??= createAnonClient();
  return client;
}
