"use client";

import { Info, Loader2, MessageCircle, Minus, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { CatalogProduct, CatalogWholesaler } from "@/lib/catalog-data";
import { HttpError, fetchJson } from "@/lib/fetch-json";
import { formatTL } from "@/lib/format";
import { customerListMessage, estimateTotal, waLink } from "@/lib/order-message";
import { loadCustomer, orderListStore, saveCustomer } from "@/lib/order-list-store";
import { normalizePhone } from "@/lib/phone";

export type SentInfo = { code: string | null; waUrl: string; at: string };
type Line = { product: CatalogProduct; quantity: number };

export function OrderSheet({
  open,
  onOpenChange,
  slug,
  wholesaler,
  lines,
  onQty,
  onSent,
  onStale,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  slug: string;
  wholesaler: CatalogWholesaler;
  lines: Line[];
  onQty: (product: CatalogProduct, qty: number) => void;
  onSent: (info: SentInfo) => void;
  onStale: () => void;
}) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  // Ad/telefon bir önceki siparişten hatırlanır.
  useEffect(() => {
    if (!open) return;
    const saved = loadCustomer();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposundan ilk doldurma
    setName((n) => n || saved.name);
    setPhone((p) => p || saved.phone);
  }, [open]);

  const totals = estimateTotal(lines.map((l) => ({ ...l.product, quantity: l.quantity })));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const trimmed = name.trim();
    if (trimmed.length < 2) return setError("Adınızı ya da butiğinizin adını yazın.");
    const normalized = normalizePhone(phone);
    if (!normalized) return setError("Telefon numaranızı kontrol edin (örn. 0555 000 00 00).");
    if (lines.length === 0) return setError("Listeniz boş.");

    setSending(true);
    saveCustomer({ name: trimmed, phone });

    let code: string | null = null;
    try {
      const res = await fetchJson<{ public_code: string }>("/api/orders", {
        method: "POST",
        json: {
          slug,
          name: trimmed,
          phone: normalized,
          note,
          items: lines.map((l) => ({ product_id: l.product.id, quantity_dozen: l.quantity })),
        },
      });
      code = res.public_code;
    } catch (err) {
      // Liste geçersizse (ürün katalogdan kalkmış vb.) önce düzeltilsin.
      if (err instanceof HttpError && (err.status === 400 || err.status === 409 || err.status === 404)) {
        setError(err.message);
        setSending(false);
        if (err.status === 409) onStale();
        return;
      }
      // Sunucu/ağ hatası: WhatsApp yine de açılır, numara "—" olur.
    }

    const text = customerListMessage(
      code,
      lines.map((l) => ({ ...l.product, quantity: l.quantity })),
      note,
    );
    const url = waLink(wholesaler.whatsapp_phone, text);
    onSent({ code, waUrl: url, at: new Date().toISOString() });
    // Liste, sayfa kapanma animasyonu bittikten sonra temizlenir (boş liste görünmesin).
    if (code) setTimeout(() => orderListStore.clear(slug), 400);
    setNote("");
    setSending(false);
    // Kayıt isteği bittikten sonra aynı sekmede aç (açılır pencere engeline takılmaz).
    window.location.href = url;
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] w-full max-w-2xl gap-0 rounded-t-3xl p-0">
        <SheetHeader className="border-b px-5 pt-5 pb-3">
          <SheetTitle className="text-xl">Sipariş listem</SheetTitle>
          <SheetDescription>
            {lines.length} ürün · {totals.dozens} düzine · tahmini {formatTL(totals.total)}
            {totals.unpriced ? ` (${totals.unpriced} ürünün fiyatı sorulacak)` : ""}
          </SheetDescription>
        </SheetHeader>

        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
            {lines.length === 0 ? (
              <p className="py-6 text-center text-muted-foreground">Listeniz boş. Katalogdan ürün ekleyin.</p>
            ) : (
              <ul className="divide-y">
                {lines.map(({ product, quantity }) => (
                  <li key={product.id} className="flex items-center gap-3 py-2.5">
                    {/* eslint-disable-next-line @next/next/no-img-element -- Supabase Storage görseli */}
                    <img src={product.image_url ?? ""} alt="" className="size-14 shrink-0 rounded-lg bg-muted object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-muted-foreground">{product.code}</p>
                      <p className="truncate font-medium">{product.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {product.price_per_dozen !== null
                          ? `${formatTL(product.price_per_dozen * quantity)}`
                          : "Fiyat sorulacak"}
                      </p>
                    </div>
                    <div className="flex items-center rounded-xl border">
                      <button
                        type="button"
                        className="flex size-11 items-center justify-center"
                        onClick={() => onQty(product, quantity - 1)}
                        aria-label={quantity === 1 ? "Listeden çıkar" : "Bir düzine azalt"}
                      >
                        {quantity === 1 ? <Trash2 className="size-4 text-destructive" /> : <Minus className="size-4" />}
                      </button>
                      <span className="w-8 text-center font-semibold">{quantity}</span>
                      <button
                        type="button"
                        className="flex size-11 items-center justify-center"
                        onClick={() => onQty(product, quantity + 1)}
                        aria-label="Bir düzine artır"
                      >
                        <Plus className="size-4" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 space-y-3">
              <div>
                <label htmlFor="cr-name" className="text-sm font-medium">
                  Adınız / butiğiniz
                </label>
                <Input
                  id="cr-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="organization"
                  maxLength={60}
                  className="mt-1 h-12 bg-background text-base"
                  required
                />
              </div>
              <div>
                <label htmlFor="cr-phone" className="text-sm font-medium">
                  Telefon
                </label>
                <Input
                  id="cr-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder="0555 000 00 00"
                  className="mt-1 h-12 bg-background text-base"
                  required
                />
              </div>
              <div>
                <label htmlFor="cr-note" className="text-sm font-medium">
                  Not <span className="font-normal text-muted-foreground">(isteğe bağlı)</span>
                </label>
                <textarea
                  id="cr-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  maxLength={500}
                  rows={2}
                  className="mt-1 w-full rounded-lg border bg-background px-3 py-2 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
                />
              </div>
            </div>

            <p className="mt-4 flex gap-2 rounded-xl bg-accent p-3 text-sm">
              <Info className="mt-0.5 size-4 shrink-0 text-primary" />
              <span>
                Listeniz toptancıya WhatsApp&apos;tan gider. Toptancı stoğu teyit edip size WhatsApp&apos;tan toplam
                tutarı ve ödeme bilgisini (IBAN) yazacaktır. Uygulama üzerinden ödeme alınmaz.
              </span>
            </p>

            {error ? (
              <p className="mt-3 rounded-xl border border-destructive/30 bg-destructive/5 p-3 font-medium text-destructive" role="alert">
                {error}
              </p>
            ) : null}

            {lines.length ? (
              <button
                type="button"
                className="mt-4 text-sm font-medium text-muted-foreground underline underline-offset-4"
                onClick={() => {
                  orderListStore.clear(slug);
                  onOpenChange(false);
                }}
              >
                Listeyi temizle
              </button>
            ) : null}
          </div>

          <div className="border-t px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            <Button
              type="submit"
              disabled={sending || lines.length === 0}
              className="h-14 w-full bg-[#1f8f4e] text-lg text-white hover:bg-[#1a7a43]"
            >
              {sending ? <Loader2 className="size-5 animate-spin" /> : <MessageCircle className="size-5" />}
              WhatsApp&apos;tan gönder
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
