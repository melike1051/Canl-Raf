import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson, rpc, serverError } from "@/lib/api";
import { withStaff } from "@/lib/staff-api";
import { staffTask } from "@/lib/staff-data";

const Body = z.object({ staff_id: z.string(), order_id: z.uuid() });

/** Toplama ekranı açıldı: görev 'hazirlaniyor'. */
export async function POST(req: Request) {
  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;
  try {
    const s = await withStaff(parsed.data.staff_id);
    if ("response" in s) return s.response;
    if (!(await staffTask(s.db, s.ctx, s.staff, parsed.data.order_id))) return jsonError("Bu şubede böyle bir görev yok.", 404);
    const r = await rpc<string>(s.db, "start_branch_task", { p_order: parsed.data.order_id, p_branch: s.staff.branch_id });
    if ("response" in r) return r.response;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}
