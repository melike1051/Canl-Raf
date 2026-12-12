import "server-only";

import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { z } from "zod";

// Şemada özel mesaj verilmemiş hatalar (eksik alan, yanlış tür) için sade Türkçe mesaj.
z.config({ customError: () => "Eksik ya da hatalı bilgi gönderildi." });

/** JSON gövdesini zod şemasıyla okur; hatalıysa 400 yanıtı döner. */
export async function readJson<T extends z.ZodType>(
  req: Request,
  schema: T,
): Promise<{ data: z.infer<T> } | { response: NextResponse }> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return { response: jsonError("Geçersiz istek.", 400) };
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return { response: jsonError(first?.message || "Geçersiz istek.", 400) };
  }
  return { data: parsed.data };
}

export function jsonError(message: string, status = 500) {
  return NextResponse.json({ error: message }, { status });
}

/** Beklenmeyen hatayı sunucu günlüğüne yazar, kullanıcıya sade Türkçe mesaj döner. */
export function serverError(err: unknown, message = "Bir şeyler ters gitti. Tekrar deneyin.") {
  // Next.js'in kendi sinyalleri (dinamik veri, redirect vb.) yutulmasın.
  unstable_rethrow(err);
  console.error(err);
  const detail = err instanceof Error ? err.message : "";
  // Supabase yapılandırma eksikliği gibi bize özgü mesajları göster, iç ayrıntıları gösterme.
  if (/tanımlı değil|bulunamadı|npm run seed/.test(detail)) return jsonError(detail, 500);
  return jsonError(message, 500);
}

// Veritabanı fonksiyonlarının `raise exception` kodları → kullanıcıya gösterilecek mesaj.
const DB_MESSAGES: Record<string, [number, string]> = {
  siparis_bulunamadi: [404, "Sipariş bulunamadı."],
  siparis_zaten_onaylandi: [409, "Bu talep zaten onaylanmış."],
  siparis_hazir_degil: [409, "Sipariş henüz hazır değil."],
  gecersiz_onay: [400, "Onay bilgileri geçersiz. Sayfayı yenileyip tekrar deneyin."],
  kalem_bulunamadi: [404, "Kalem bulunamadı."],
  sube_gecersiz: [400, "Şube geçersiz."],
  urun_veya_sube_gecersiz: [400, "Ürün ya da şube geçersiz."],
  miktar_gecersiz: [400, "Miktar geçersiz."],
  stok_kaydi_yok: [404, "Bu şubede stok kaydı yok."],
  gorev_bulunamadi: [404, "Şube görevi bulunamadı."],
  toplanmamis_kalem_var: [409, "Toplanmamış kalem var."],
  kalem_bu_subede_degil: [409, "Kalem bu şubeye atanmamış."],
  kalem_temin_edilemez: [409, "Kalem temin edilemez olarak işaretli."],
};

/** Supabase RPC çağırır; bilinen veritabanı hatalarını Türkçe yanıta çevirir. */
export async function rpc<T = unknown>(
  db: { rpc: (fn: string, args: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message: string } | null }> },
  fn: string,
  args: Record<string, unknown>,
): Promise<{ data: T } | { response: NextResponse }> {
  const { data, error } = await db.rpc(fn, args);
  if (error) {
    const known = Object.keys(DB_MESSAGES).find((k) => error.message.includes(k));
    if (known) return { response: jsonError(DB_MESSAGES[known][1], DB_MESSAGES[known][0]) };
    throw new Error(`${fn}: ${error.message}`);
  }
  return { data: data as T };
}
