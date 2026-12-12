import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson, serverError } from "@/lib/api";
import { getWholesaler } from "@/lib/catalog-import";
import { requireRole } from "@/lib/session";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

const Body = z
  .object({
    name: z.string().trim().min(1, "Ad boş olamaz.").max(120).optional(),
    price_per_dozen: z.number().min(0).max(1_000_000).nullable().optional(),
    category: z.string().trim().min(1).max(40).optional(),
  })
  .refine((b) => Object.keys(b).length > 0, "Değişiklik yok.");

export async function PATCH(req: Request, ctx: RouteContext<"/api/products/[id]">) {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;

  const { id } = await ctx.params;
  if (!z.uuid().safeParse(id).success) return jsonError("Ürün bulunamadı.", 404);

  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;

  try {
    const db = getSupabaseAdmin();
    const w = await getWholesaler(db);
    const { data, error } = await db
      .from("products")
      .update(parsed.data)
      .eq("id", id)
      .eq("wholesaler_id", w.id)
      .select("id, code, name, category, price_per_dozen, image_url")
      .maybeSingle();
    if (error) throw error;
    if (!data) return jsonError("Ürün bulunamadı.", 404);
    return NextResponse.json({ product: data });
  } catch (err) {
    return serverError(err);
  }
}
