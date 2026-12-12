import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson, rpc, serverError } from "@/lib/api";
import { withStaff } from "@/lib/staff-api";
import { staffTask } from "@/lib/staff-data";

const Body = z.object({ staff_id: z.string(), order_id: z.uuid() });

/** "Bu şubenin kısmı hazır". Diğer şubeler bitmediyse sipariş hazır olmaz. */
export async function POST(req: Request) {
  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;
  try {
    const s = await withStaff(parsed.data.staff_id);
    if ("response" in s) return s.response;
    const { order_id } = parsed.data;
    if (!(await staffTask(s.db, s.ctx, s.staff, order_id))) return jsonError("Bu şubede böyle bir görev yok.", 404);

    const r = await rpc(s.db, "complete_branch_task", { p_order: order_id, p_branch: s.staff.branch_id });
    if ("response" in r) return r.response;

    const { data: tasks, error } = await s.db
      .from("order_branch_tasks")
      .select("branch_id, status")
      .eq("order_id", order_id);
    if (error) throw error;
    const waiting = (tasks ?? [])
      .filter((t) => t.status !== "hazir")
      .map((t) => s.ctx.branches.find((b) => b.id === t.branch_id)?.short_name ?? "Şube");
    return NextResponse.json({ order_ready: waiting.length === 0, waiting });
  } catch (err) {
    return serverError(err);
  }
}
