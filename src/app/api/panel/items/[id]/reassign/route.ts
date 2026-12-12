import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson, rpc, serverError } from "@/lib/api";
import { itemBelongs, loadPanelContext } from "@/lib/panel-data";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const Body = z.object({ branch_id: z.uuid() });

/** Kalemi başka şubeden karşıla (ör. "Mahmutpaşa'dan karşıla"). */
export async function POST(req: Request, ctx: RouteContext<"/api/panel/items/[id]/reassign">) {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError("Kalem bulunamadı.", 404);
  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;
  try {
    const db = getSupabaseAdmin();
    const panel = await loadPanelContext(db);
    const found = await itemBelongs(db, panel, id);
    if (!found) return jsonError("Kalem bulunamadı.", 404);
    if (!["onaylandi", "hazirlaniyor", "hazir"].includes(found.order.status)) {
      return jsonError("Bu siparişte değişiklik yapılamaz.", 409);
    }
    const result = await rpc(db, "reassign_item", { p_item: id, p_new_branch: parsed.data.branch_id, p_actor: "Patron" });
    if ("response" in result) return result.response;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}
