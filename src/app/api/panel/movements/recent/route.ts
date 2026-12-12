import { NextResponse } from "next/server";

import { serverError } from "@/lib/api";
import { loadPanelContext, loadRecentMovements } from "@/lib/panel-data";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/** Son 5 stok hareketi (sahne ekranı şeridi, 3 sn'de bir yoklanır). */
export async function GET() {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;
  try {
    const db = getSupabaseAdmin();
    const ctx = await loadPanelContext(db);
    return NextResponse.json(
      { movements: await loadRecentMovements(db, ctx) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return serverError(err);
  }
}
