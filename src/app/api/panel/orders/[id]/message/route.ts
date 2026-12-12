import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, serverError } from "@/lib/api";
import { confirmationMessage } from "@/lib/panel-logic";
import { loadOrder, loadPanelContext } from "@/lib/panel-data";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/** Onaylanmış sipariş için müşteriye gidecek mesaj (IBAN içerir → sadece owner). */
export async function GET(_req: Request, ctx: RouteContext<"/api/panel/orders/[id]/message">) {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError("Sipariş bulunamadı.", 404);
  try {
    const db = getSupabaseAdmin();
    const panel = await loadPanelContext(db);
    const order = await loadOrder(db, panel, id);
    if (!order) return jsonError("Sipariş bulunamadı.", 404);
    if (order.status === "talep") return jsonError("Önce talebi onaylayın.", 409);
    return NextResponse.json({ message: confirmationMessage(order, panel.payment) }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return serverError(err);
  }
}
