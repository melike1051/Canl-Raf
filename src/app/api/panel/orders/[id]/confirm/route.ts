import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson, rpc, serverError } from "@/lib/api";
import { confirmationMessage } from "@/lib/panel-logic";
import { loadOrder, loadPanelContext } from "@/lib/panel-data";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const Body = z.object({
  items: z
    .array(
      z.object({
        item_id: z.uuid(),
        // null = "Temin edilemez"
        branch_id: z.uuid().nullable(),
      }),
    )
    .max(100),
});

/** Talebi onaylar: her kalem için seçilen şube (ya da temin edilemez) → şube görevleri oluşur. */
export async function POST(req: Request, ctx: RouteContext<"/api/panel/orders/[id]/confirm">) {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError("Sipariş bulunamadı.", 404);

  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;

  try {
    const db = getSupabaseAdmin();
    const panel = await loadPanelContext(db);
    const order = await loadOrder(db, panel, id);
    if (!order) return jsonError("Sipariş bulunamadı.", 404);
    if (order.status !== "talep") return jsonError("Bu talep zaten onaylanmış.", 409);

    const result = await rpc(db, "confirm_order", {
      p_order: id,
      p_items: parsed.data.items.map((i) => ({
        item_id: i.item_id,
        assigned_branch_id: i.branch_id,
        unavailable: i.branch_id === null,
      })),
    });
    if ("response" in result) return result.response;

    const updated = (await loadOrder(db, panel, id))!;
    return NextResponse.json({
      order: updated,
      message: confirmationMessage(updated, panel.payment),
    });
  } catch (err) {
    return serverError(err);
  }
}
