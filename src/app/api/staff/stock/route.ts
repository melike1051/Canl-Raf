import { NextResponse } from "next/server";

import { serverError } from "@/lib/api";
import { withStaff } from "@/lib/staff-api";
import { loadStaffStock } from "@/lib/staff-data";

/** Çalışanın şubesindeki ürünler ve stok durumu. */
export async function GET(req: Request) {
  try {
    const s = await withStaff(new URL(req.url).searchParams.get("staff"));
    if ("response" in s) return s.response;
    return NextResponse.json(await loadStaffStock(s.db, s.ctx, s.staff), { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return serverError(err);
  }
}
