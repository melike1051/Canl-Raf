import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, rpc, serverError } from "@/lib/api";
import { loadOrder, loadPanelContext } from "@/lib/panel-data";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/** "Teslim edildi": sadece hazır sipariş. */
export async function POST(_req: Request, ctx: RouteContext<"/api/panel/orders/[id]/deliver">) {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError("Sipariş bulunamadı.", 404);
  try {
    const db = getSupabaseAdmin();
    const panel = await loadPanelContext(db);
    if (!(await loadOrder(db, panel, id))) return jsonError("Sipariş bulunamadı.", 404);
    const result = await rpc(db, "deliver_order", { p_order: id });
    if ("response" in result) return result.response;
    return NextResponse.json({ status: "teslim" });
  } catch (err) {
    return serverError(err);
  }
}
