import { NextResponse } from "next/server";

import { serverError } from "@/lib/api";
import { loadStockTable } from "@/lib/panel-data";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/** Stok tablosu: ürün × şube, raf adresi ve kontrol işaretiyle. */
export async function GET() {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;
  try {
    return NextResponse.json(await loadStockTable(getSupabaseAdmin()), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return serverError(err);
  }
}
