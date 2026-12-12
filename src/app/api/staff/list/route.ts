import { NextResponse } from "next/server";

import { serverError } from "@/lib/api";
import { loadPanelContext } from "@/lib/panel-data";
import { requireRole } from "@/lib/session";
import { listStaff } from "@/lib/staff-data";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/** "Siz kimsiniz?" listesi. */
export async function GET() {
  const auth = await requireRole(["staff", "owner"]);
  if (auth instanceof NextResponse) return auth;
  try {
    const db = getSupabaseAdmin();
    return NextResponse.json({ staff: await listStaff(db, await loadPanelContext(db)) });
  } catch (err) {
    return serverError(err);
  }
}
