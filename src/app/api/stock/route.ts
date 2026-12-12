import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson, rpc, serverError } from "@/lib/api";
import { loadPanelContext } from "@/lib/panel-data";
import { resolveStaff } from "@/lib/staff-data";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// Stok güncellemesi: toptancı (panel, actor "Patron") ya da çalışan (actor = seçilen çalışanın adı,
// sadece kendi şubesi). Çalışan adı istemciden alınmaz; staff_id ile sunucuda bulunur.
const StaffId = { staff_id: z.uuid().optional() };
const Body = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("set"),
    ...StaffId,
    product_id: z.uuid(),
    branch_id: z.uuid(),
    status: z.enum(["var", "az", "yok"]),
    quantity: z.number().int().min(0).max(100000).nullable().optional(),
    location: z
      .string()
      .trim()
      .max(20, "Raf adresi en fazla 20 karakter.")
      .nullable()
      .optional(), // undefined/null = dokunma, "" = sil
  }),
  // "Kontrol bekleyenler" kutusu
  z.object({ action: z.literal("found"), ...StaffId, product_id: z.uuid(), branch_id: z.uuid() }),
  z.object({ action: z.literal("soldout"), ...StaffId, product_id: z.uuid(), branch_id: z.uuid() }),
]);

export async function POST(req: Request) {
  const auth = await requireRole(["owner", "staff"]);
  if (auth instanceof NextResponse) return auth;
  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;
  const body = parsed.data;

  try {
    const db = getSupabaseAdmin();
    const panel = await loadPanelContext(db);
    if (!panel.branches.some((b) => b.id === body.branch_id)) return jsonError("Şube geçersiz.", 400);

    let actor = "Patron";
    if (body.staff_id) {
      const staff = await resolveStaff(db, panel, body.staff_id);
      if (!staff) return jsonError("Çalışan bulunamadı. Listeden tekrar seçin.", 404);
      if (auth.role === "staff" && staff.branch_id !== body.branch_id) {
        return jsonError("Sadece kendi şubenizin stoğunu değiştirebilirsiniz.", 403);
      }
      actor = staff.display_name;
    } else if (auth.role === "staff") {
      return jsonError("Önce kim olduğunuzu seçin.", 400);
    }

    let args: Record<string, unknown>;
    if (body.action === "set") {
      args = {
        p_status: body.status,
        p_quantity: body.status === "yok" ? 0 : (body.quantity ?? null),
        p_reason: "manuel",
        p_location: body.location ?? null,
      };
    } else if (body.action === "found") {
      // "Buldum, var": durum 'var', bilinen miktar korunur.
      const { data, error } = await db
        .from("stock")
        .select("quantity_dozen")
        .eq("product_id", body.product_id)
        .eq("branch_id", body.branch_id)
        .maybeSingle();
      if (error) throw error;
      args = { p_status: "var", p_quantity: data?.quantity_dozen ?? null, p_reason: "kontrol_tamam" };
    } else {
      args = { p_status: "yok", p_quantity: 0, p_reason: "kontrol_tamam" };
    }

    const result = await rpc(db, "set_stock_status", {
      p_product: body.product_id,
      p_branch: body.branch_id,
      p_actor: actor,
      ...args,
    });
    if ("response" in result) return result.response;
    return NextResponse.json({ ok: true });
  } catch (err) {
    return serverError(err);
  }
}
