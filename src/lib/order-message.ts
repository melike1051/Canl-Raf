// WhatsApp mesaj metinleri. Uygulamada ödeme YOK: fiyatlar bilgi amaçlıdır,
// toplam her zaman "tahmini" yazılır; ödeme WhatsApp'ta konuşulup IBAN'a havaleyle yapılır.

import { formatTL } from "./format";

export type ListLine = { code: string; name: string; quantity: number; price_per_dozen: number | null };

export function estimateTotal(lines: ListLine[]) {
  let total = 0;
  let unpriced = 0;
  for (const l of lines) {
    if (l.price_per_dozen === null) unpriced++;
    else total += l.price_per_dozen * l.quantity;
  }
  return { total, unpriced, dozens: lines.reduce((s, l) => s + l.quantity, 0) };
}

/** Müşterinin toptancıya gönderdiği sipariş listesi. */
export function customerListMessage(publicCode: string | null, lines: ListLine[], note?: string): string {
  const { total, unpriced, dozens } = estimateTotal(lines);
  const rows = lines.map((l) => `- ${l.code} ${l.name} × ${l.quantity} düzine`);
  const totalLine =
    `Toplam: ${dozens} düzine, tahmini ${formatTL(total)}` +
    (unpriced ? ` (${unpriced} ürünün fiyatı hariç)` : "");
  return [
    `Merhaba, CanlıRaf kataloğunuzdan sipariş listem (No: ${publicCode ?? "—"}):`,
    ...rows,
    totalLine,
    ...(note?.trim() ? [`Not: ${note.trim()}`] : []),
    "Stok teyidi ve ödeme bilgisini bekliyorum.",
  ].join("\n");
}

export function waLink(phone: string | null | undefined, text: string): string {
  const base = phone ? `https://wa.me/${phone.replace(/\D/g, "")}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}
