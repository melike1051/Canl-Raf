import { NextResponse } from "next/server";

import { serverError } from "@/lib/api";
import { withStaff } from "@/lib/staff-api";
import { loadStaffTasks } from "@/lib/staff-data";

/** Çalışanın şubesindeki açık görevler (3 sn'de bir yoklanır). */
export async function GET(req: Request) {
  try {
    const s = await withStaff(new URL(req.url).searchParams.get("staff"));
    if ("response" in s) return s.response;
    return NextResponse.json(await loadStaffTasks(s.db, s.ctx, s.staff), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return serverError(err);
  }
}
