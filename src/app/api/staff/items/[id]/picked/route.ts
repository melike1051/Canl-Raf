import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson, rpc, serverError } from "@/lib/api";
import { withStaff } from "@/lib/staff-api";
import { staffItem } from "@/lib/staff-data";

const Body = z.object({ staff_id: z.string() });

/** "Aldım": kalem toplandı; stok tazelenir (miktar biliniyorsa düşer). */
export async function POST(req: Request, ctx: RouteContext<"/api/staff/items/[id]/picked">) {
  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError("Kalem bulunamadı.", 404);
  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;
  try {
    const s = await withStaff(parsed.data.staff_id);
    if ("response" in s) return s.response;
    if (!(await staffItem(s.db, s.ctx, s.staff, id))) {
      return jsonError("Bu kalem artık bu şubede değil. Liste yenileniyor.", 409);
    }
    const r = await rpc(s.db, "pick_item", { p_item: id, p_branch: s.staff.branch_id, p_actor: s.staff.display_name });
    if ("response" in r) return r.response;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}
