import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, rpc, serverError } from "@/lib/api";
import { itemBelongs, loadPanelContext } from "@/lib/panel-data";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/** Onaylanmış siparişte kalemi "Temin edilemez" yap. */
export async function POST(_req: Request, ctx: RouteContext<"/api/panel/items/[id]/unavailable">) {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError("Kalem bulunamadı.", 404);
  try {
    const db = getSupabaseAdmin();
    const panel = await loadPanelContext(db);
    const found = await itemBelongs(db, panel, id);
    if (!found) return jsonError("Kalem bulunamadı.", 404);
    if (!["onaylandi", "hazirlaniyor", "hazir"].includes(found.order.status)) {
      return jsonError("Bu siparişte değişiklik yapılamaz.", 409);
    }
    if (found.item.status === "toplandi") return jsonError("Bu kalem zaten toplandı.", 409);
    const result = await rpc(db, "mark_item_unavailable", { p_item: id });
    if ("response" in result) return result.response;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}
