import { NextResponse } from "next/server";
import { z } from "zod";

import { jsonError, readJson } from "@/lib/api";
import { normalizePhone } from "@/lib/phone";
import { allow, clientIp } from "@/lib/rate-limit";
import { getSupabaseAdmin } from "@/lib/supabase-admin";

// Herkese açık: müşteri (butik) giriş yapmadan sipariş TALEBİ gönderir.
// Talep, toptancı onaylayana kadar kesinleşmez. Ödeme uygulamada alınmaz.

const Body = z.object({
  slug: z.string().regex(/^[a-z0-9-]{3,60}$/, "Katalog bulunamadı."),
  name: z.string().trim().min(2, "Adınızı yazın (en az 2 harf).").max(60, "Ad en fazla 60 karakter olabilir."),
  phone: z
    .string()
    .transform((v, ctx) => {
      const n = normalizePhone(v);
      if (!n) ctx.addIssue({ code: "custom", message: "Telefon numarasını kontrol edin (örn. 0555 000 00 00)." });
      return n ?? "";
    }),
  note: z.string().trim().max(500, "Not en fazla 500 karakter olabilir.").optional().default(""),
  items: z
    .array(
      z.object({
        product_id: z.uuid(),
        quantity_dozen: z.number().int().min(1).max(500, "Bir üründen en fazla 500 düzine."),
      }),
    )
    .min(1, "Listeniz boş.")
    .max(100, "Listede en fazla 100 ürün olabilir."),
});

const DB_ERRORS: Record<string, [number, string]> = {
  katalog_bulunamadi: [404, "Katalog bulunamadı."],
  liste_bos: [400, "Listeniz boş."],
  liste_cok_uzun: [400, "Listede en fazla 100 ürün olabilir."],
  gecersiz_kalem: [409, "Listenizdeki bazı ürünler artık katalogda yok. Sayfayı yenileyip tekrar deneyin."],
};

export async function POST(req: Request) {
  if (!allow(`orders:${clientIp(req)}`, 5, 60_000)) {
    return jsonError("Çok sık gönderim yapıldı. Bir dakika sonra tekrar deneyin.", 429);
  }

  const parsed = await readJson(req, Body);
  if ("response" in parsed) return parsed.response;
  const { slug, name, phone, note, items } = parsed.data;

  try {
    const { data, error } = await getSupabaseAdmin().rpc("create_order_request", {
      p_slug: slug,
      p_name: name,
      p_phone: phone,
      p_note: note,
      p_items: items,
    });
    if (error) {
      const known = Object.keys(DB_ERRORS).find((k) => error.message.includes(k));
      if (known) return jsonError(DB_ERRORS[known][1], DB_ERRORS[known][0]);
      throw error;
    }
    const row = Array.isArray(data) ? data[0] : data;
    return NextResponse.json({ public_code: row.public_code as string }, { status: 201 });
  } catch (err) {
    console.error(err);
    return jsonError("Listeniz kaydedilemedi. WhatsApp'tan yine de gönderebilirsiniz.", 500);
  }
}
