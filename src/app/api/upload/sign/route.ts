import { randomUUID } from "node:crypto";

import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson, serverError } from "@/lib/api";
import { getWholesaler } from "@/lib/catalog-import";
import { requireRole } from "@/lib/session";
import { ALLOWED_IMAGE_TYPES, MAX_IMAGE_BYTES, STORAGE_BUCKET, ensureBucket } from "@/lib/storage";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// Tarayıcı fotoğrafları sıkıştırıp JPEG olarak doğrudan Storage'a yükler.
// Sunucu sadece tek kullanımlık, belirli bir yola yazma izni (imzalı URL) üretir.
const Body = z.object({
  files: z
    .array(
      z.object({
        name: z.string().min(1).max(200),
        type: z.string(),
        size: z.number().int().positive(),
      }),
    )
    .min(1, "En az bir fotoğraf seçin.")
    .max(60, "Tek seferde en fazla 60 fotoğraf yükleyebilirsiniz."),
});

export async function POST(req: Request) {
  const auth = await requireRole(["owner"]);
  if (auth instanceof NextResponse) return auth;

  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;

  for (const f of parsed.data.files) {
    if (!ALLOWED_IMAGE_TYPES.includes(f.type)) return jsonError(`${f.name}: sadece JPG, PNG, WEBP.`, 400);
    if (f.size > MAX_IMAGE_BYTES) return jsonError(`${f.name}: 10 MB'tan büyük.`, 400);
  }

  try {
    const db = getSupabaseAdmin();
    const w = await getWholesaler(db);
    await ensureBucket(db);

    const uploads = await Promise.all(
      parsed.data.files.map(async (f) => {
        const path = `${w.slug}/upload/${randomUUID()}.jpg`;
        const { data, error } = await db.storage.from(STORAGE_BUCKET).createSignedUploadUrl(path);
        if (error) throw new Error(`Yükleme adresi alınamadı: ${error.message}`);
        return { name: f.name, path, token: data.token };
      }),
    );
    return NextResponse.json({ bucket: STORAGE_BUCKET, uploads });
  } catch (err) {
    return serverError(err);
  }
}
