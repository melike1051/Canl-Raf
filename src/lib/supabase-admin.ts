import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Sunucu istemcisi: service role anahtarı RLS'i aşar.
// Bu dosya istemci koduna ASLA import edilmemeli ("server-only" bunu build'de engeller).
// Anahtar NEXT_PUBLIC_ önekiyle TANIMLANMAZ.

let client: SupabaseClient | null = null;

export function getSupabaseAdmin(): SupabaseClient {
  if (client) return client;

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SERVICE_ROLE_KEY tanımlı değil (.env.local).",
    );
  }

  client = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return client;
}
