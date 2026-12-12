import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, serverError } from "@/lib/api";
import { loadMovements, loadPanelContext } from "@/lib/panel-data";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

/** Bir ürünün son 10 stok hareketi. */
export async function GET(req: Request) {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;
  const product = z.uuid().safeParse(new URL(req.url).searchParams.get("product"));
  if (!product.success) return jsonError("Ürün seçilmedi.", 400);
  try {
    const db = getSupabaseAdmin();
    const ctx = await loadPanelContext(db);
    return NextResponse.json({ movements: await loadMovements(db, ctx, product.data) });
  } catch (err) {
    return serverError(err);
  }
}
