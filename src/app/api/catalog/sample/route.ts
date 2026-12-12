import { NextResponse } from "next/server";

import { serverError } from "@/lib/api";
import { getWholesaler, loadSampleCatalog } from "@/lib/catalog-import";
import { placeholderImage } from "@/lib/image";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const maxDuration = 60;

/** Demo yedeği: Drive çalışmazsa 36 örnek ürünü (eksik olanları) ekler. */
export async function POST() {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;

  try {
    const db = getSupabaseAdmin();
    const w = await getWholesaler(db);
    const result = await loadSampleCatalog(db, w, placeholderImage);
    return NextResponse.json(result);
  } catch (err) {
    return serverError(err, "Örnek katalog yüklenemedi. Tekrar deneyin.");
  }
}
