// Ürün fotoğrafları: Supabase Storage'daki herkese açık "products" bucket'ı.
// Sunucu (service role) ve yerel betikler kullanır; tarayıcı sadece imzalı URL ile yükler.

import type { SupabaseClient } from "@supabase/supabase-js";

export const STORAGE_BUCKET = "products";
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

let bucketReady = false;

export async function ensureBucket(db: SupabaseClient): Promise<void> {
  if (bucketReady) return;
  const { data } = await db.storage.getBucket(STORAGE_BUCKET);
  if (!data) {
    const { error } = await db.storage.createBucket(STORAGE_BUCKET, {
      public: true,
      fileSizeLimit: MAX_IMAGE_BYTES,
      allowedMimeTypes: ALLOWED_IMAGE_TYPES,
    });
    if (error && !/already exists/i.test(error.message)) {
      throw new Error(`Fotoğraf deposu oluşturulamadı: ${error.message}`);
    }
  }
  bucketReady = true;
}

/** Herkese açık URL; sonundaki ?v= fotoğraf yenilenince tarayıcı önbelleğini kırar. */
export function publicImageUrl(db: SupabaseClient, path: string): string {
  const { data } = db.storage.from(STORAGE_BUCKET).getPublicUrl(path);
  return `${data.publicUrl}?v=${Date.now()}`;
}

export async function uploadProductImage(
  db: SupabaseClient,
  path: string,
  jpeg: Buffer,
): Promise<string> {
  await ensureBucket(db);
  const { error } = await db.storage
    .from(STORAGE_BUCKET)
    .upload(path, jpeg, { contentType: "image/jpeg", upsert: true });
  if (error) throw new Error(`Fotoğraf yüklenemedi: ${error.message}`);
  return publicImageUrl(db, path);
}
