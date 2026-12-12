import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson, serverError } from "@/lib/api";
import { createUploadedProducts, getWholesaler } from "@/lib/catalog-import";
import { requireRole } from "@/lib/session";
import { STORAGE_BUCKET, publicImageUrl } from "@/lib/storage";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

export const maxDuration = 60;

const Body = z.object({
  category: z.string().trim().min(1).max(40),
  items: z
    .array(
      z.object({
        path: z.string().regex(/^[a-z0-9-]+\/upload\/[0-9a-f-]{36}\.jpg$/, "Geçersiz dosya yolu."),
        fileName: z.string().min(1).max(200),
      }),
    )
    .min(1)
    .max(60),
});

export async function POST(req: Request) {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;

  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;
  const { category, items } = parsed.data;

  try {
    const db = getSupabaseAdmin();
    const w = await getWholesaler(db);

    // Sadece bu toptancının yükleme klasörü ve gerçekten yüklenmiş dosyalar.
    const ok: typeof items = [];
    const missing: { name: string; reason: string }[] = [];
    for (const item of items) {
      if (!item.path.startsWith(`${w.slug}/upload/`)) return jsonError("Geçersiz dosya yolu.", 400);
      const { data: exists } = await db.storage.from(STORAGE_BUCKET).exists(item.path);
      if (exists) ok.push(item);
      else missing.push({ name: item.fileName, reason: "Fotoğraf yüklenemedi, tekrar deneyin" });
    }

    const result = await createUploadedProducts(
      db,
      w,
      ok.map((i) => ({ ...i, category })),
      (path) => publicImageUrl(db, path),
    );
    return NextResponse.json({ created: result.created, issues: [...missing, ...result.issues] });
  } catch (err) {
    return serverError(err);
  }
}
