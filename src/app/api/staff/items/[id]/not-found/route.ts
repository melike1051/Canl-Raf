import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson, rpc, serverError } from "@/lib/api";
import { withStaff } from "@/lib/staff-api";
import { otherBranches, staffItem } from "@/lib/staff-data";

const Body = z.object({
  staff_id: z.string(),
  // check: "Rafta yok, kontrol edilsin" — stok DEĞİŞMEZ, sadece kontrol işareti.
  // soldout: "Şubede tamamen tükendi" — bu şubede stok 'yok' olur.
  kind: z.enum(["check", "soldout"]),
});

export async function POST(req: Request, ctx: RouteContext<"/api/staff/items/[id]/not-found">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError("Kalem bulunamadı.", 404);
  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;
  try {
    const s = await withStaff(parsed.data.staff_id);
    if ("response" in s) return s.response;
    const item = await staffItem(s.db, s.ctx, s.staff, id);
    if (!item) return jsonError("Bu kalem artık bu şubede değil. Liste yenileniyor.", 409);
    if (item.status !== "bekliyor") return jsonError("Bu kalem zaten işlenmiş.", 409);

    const r =
      parsed.data.kind === "check"
        ? await rpc(s.db, "report_not_on_shelf", {
            p_product: item.product_id,
            p_branch: s.staff.branch_id,
            p_actor: s.staff.display_name,
            p_order: item.order_id,
          })
        : await rpc(s.db, "set_stock_status", {
            p_product: item.product_id,
            p_branch: s.staff.branch_id,
            p_status: "yok",
            p_quantity: 0,
            p_actor: s.staff.display_name,
            p_reason: "tukendi_bildirimi",
            p_order: item.order_id,
          });
    if ("response" in r) return r.response;

    return NextResponse.json({ others: await otherBranches(s.db, s.ctx, s.staff, item.product_id) });
  } catch (err) {
    return serverError(err);
  }
}
