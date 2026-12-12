import { NextResponse } from "next/server";

import { serverError } from "@/lib/api";
import { loadOverview } from "@/lib/panel-data";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/** Panelin 3 sn'de bir yokladığı özet: talepler, siparişler, özet şeridi. */
export async function GET() {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;
  try {
    return NextResponse.json(await loadOverview(getSupabaseAdmin()), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return serverError(err);
  }
}
