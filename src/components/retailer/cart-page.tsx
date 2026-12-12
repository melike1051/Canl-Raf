"use client";

import { CheckCircle2, Loader2, MessageCircle, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";

import { ProductThumb } from "@/components/discover/demo-bits";
import { fetchJson } from "@/lib/fetch-json";
import { formatTL } from "@/lib/format";
import { LOW_STOCK_DISCLAIMER, getWholesaler, type MarketWholesaler } from "@/lib/marketplace-demo";
import { customerListMessage, estimateTotal, waLink } from "@/lib/order-message";
import { newDemoCode, retailer, useRetailer, type CartLine, type RetailerOrder } from "@/lib/retailer-store";

import { EmptyBox, QtyStepper, StatusPill } from "./bits";
import { DemoModeNote, PageTitle } from "./retailer-shell";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Group = { w: MarketWholesaler; lines: CartLine[] };
type SendResult = { wholesalerId: string; ok: boolean; message: string; order?: RetailerOrder };

/** Gerçek toptancı paneline gidebilir mi: canlı katalog slug'ı + gerçek ürün kimlikleri. */
function isLive(g: Group) {
  return Boolean(g.w.slug) && g.lines.every((l) => UUID.test(l.productId));
}

export function RetailerCart() {
  const { cart, profile } = useRetailer();
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [results, setResults] = useState<SendResult[]>([]);

  const groups: Group[] = [];
  for (const line of cart) {
    const w = getWholesaler(line.wholesalerId);
    if (!w) continue;
    let g = groups.find((x) => x.w.id === w.id);
    if (!g) groups.push((g = { w, lines: [] }));
    g.lines.push(line);
  }

  const toLines = (lines: CartLine[]) =>
    lines.map((l) => ({ code: l.code, name: l.name, quantity: l.qty, price_per_dozen: l.price_per_dozen }));
  const grand = estimateTotal(toLines(cart));

  /** Plan §4.3: sepet toptancı başına ayrı talebe bölünür. */
  async function sendAll() {
    if (!profile || !groups.length) return;
    setSending(true);
    const out: SendResult[] = [];
    for (const g of groups) {
      const note = (notes[g.w.id] ?? "").trim();
      const snapshot = g.lines.map((l) => ({
        productId: l.productId,
        code: l.code,
        name: l.name,
        category: l.category,
        price_per_dozen: l.price_per_dozen,
        imageUrl: l.imageUrl,
        status: l.status,
        qty: l.qty,
      }));
      try {
        let publicCode: string;
        let source: RetailerOrder["source"];
        if (isLive(g)) {
          const res = await fetchJson<{ public_code: string }>("/api/orders", {
            method: "POST",
            json: {
              slug: g.w.slug,
              name: profile.name,
              phone: profile.phone,
              note: [`Küçük işletme: ${profile.name} (${profile.district}, ${profile.city})`, note].filter(Boolean).join("\n"),
              items: g.lines.map((l) => ({ product_id: l.productId, quantity_dozen: l.qty })),
            },
          });
          publicCode = res.public_code;
          source = "canli";
        } else {
          publicCode = newDemoCode();
          source = "demo";
        }
        const order = retailer.addOrder({
          publicCode,
          wholesalerId: g.w.id,
          wholesalerName: g.w.name,
          source,
          lines: snapshot,
          note,
        });
        retailer.removeFromCart(g.lines.map((l) => l.productId));
        out.push({
          wholesalerId: g.w.id,
          ok: true,
          order,
          message: source === "canli" ? "Talep toptancının paneline düştü." : "Örnek toptancı: talep yalnızca bu tarayıcıda.",
        });
      } catch (err) {
        out.push({
          wholesalerId: g.w.id,
          ok: false,
          message: err instanceof Error ? err.message : "Gönderilemedi. Tekrar deneyin.",
        });
      }
    }
    setResults(out);
    setSending(false);
    const okCount = out.filter((r) => r.ok).length;
    if (okCount) toast(`${okCount} toptancıya talep gönderildi`, { description: "Siparişlerim'den izleyebilirsiniz." });
    if (okCount < out.length) toast.error("Bazı talepler gönderilemedi; sepetinizde duruyor.");
  }

  return (
    <>
      <PageTitle title="Sepet">
        Birden çok toptancıdan ürün ekleyebilirsiniz. Gönderince sepet <strong>toptancı başına ayrı talebe</strong> bölünür; her
        toptancı kendi siparişini onaylar. Ödeme uygulamada alınmaz.
      </PageTitle>

      {results.length ? (
        <section className="flex flex-col gap-2" aria-live="polite">
          {results.map((r) => {
            const w = getWholesaler(r.wholesalerId)!;
            return (
              <div
                key={r.wholesalerId}
                className={r.ok ? "rounded-2xl border border-status-var/40 bg-status-var/5 p-3" : "rounded-2xl border border-destructive/40 bg-destructive/5 p-3"}
              >
                <p className="flex items-center gap-1.5 font-semibold">
                  {r.ok ? <CheckCircle2 className="size-5 text-status-var" /> : null}
                  {w.name} {r.order ? `· No ${r.order.publicCode}` : ""}
                </p>
                <p className="text-sm text-muted-foreground">{r.message}</p>
                {r.order ? (
                  <a
                    href={waLink(w.whatsapp, customerListMessage(r.order.publicCode, r.order.lines.map((l) => ({ code: l.code, name: l.name, quantity: l.qty, price_per_dozen: l.price_per_dozen })), r.order.note))}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold text-primary"
                  >
                    <MessageCircle className="size-4" /> WhatsApp&apos;tan da gönder
                  </a>
                ) : null}
              </div>
            );
          })}
          <Link href="/isletme/siparislerim" className="text-sm font-semibold text-primary">
            Siparişlerime git →
          </Link>
        </section>
      ) : null}

      {groups.length ? (
        <>
          {groups.map((g) => {
            const t = estimateTotal(toLines(g.lines));
            return (
              <section key={g.w.id} className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link href={`/isletme/toptanci/${g.w.id}`} className="font-bold text-primary">
                      {g.w.name}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {isLive(g)
                        ? "Canlı: talep toptancının paneline gider"
                        : g.w.slug
                          ? "Canlı katalog okunamadı: talep bu tarayıcıda kalır"
                          : "Örnek toptancı: talep bu tarayıcıda kalır"}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => retailer.removeFromCart(g.lines.map((l) => l.productId))}
                    className="flex h-9 items-center gap-1 rounded-lg px-2 text-sm text-muted-foreground"
                  >
                    <Trash2 className="size-4" /> Kaldır
                  </button>
                </div>
                <ul className="flex flex-col divide-y">
                  {g.lines.map((l) => (
                    <li key={l.productId} className="flex items-center gap-3 py-2.5">
                      <ProductThumb code={l.code} category={l.category} imageUrl={l.imageUrl} className="size-14 shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">
                          {l.code} · {l.name}
                        </p>
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          {l.price_per_dozen === null ? "Fiyat sorulacak" : `${formatTL(l.price_per_dozen)}/düz.`}
                          <StatusPill status={l.status} />
                        </p>
                        {l.status === "az" ? <p className="text-[11px] text-status-az">{LOW_STOCK_DISCLAIMER}</p> : null}
                      </div>
                      <div className="w-32 shrink-0">
                        <QtyStepper
                          qty={l.qty}
                          label={`${l.name} adedi`}
                          onChange={(n) => retailer.setQty(l, n)}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
                <label className="flex flex-col gap-1 text-sm font-medium">
                  {g.w.name} için not (isteğe bağlı)
                  <textarea
                    value={notes[g.w.id] ?? ""}
                    onChange={(e) => setNotes((n) => ({ ...n, [g.w.id]: e.target.value }))}
                    maxLength={400}
                    rows={2}
                    placeholder="ör. Cuma kargoya verilebilir mi?"
                    className="rounded-xl border bg-background px-3 py-2 text-base font-normal"
                  />
                </label>
                <p className="text-right text-sm">
                  {t.dozens} düzine · tahmini <strong>{formatTL(t.total)}</strong>
                  {t.unpriced ? <span className="text-muted-foreground"> ({t.unpriced} ürün fiyatsız)</span> : null}
                </p>
              </section>
            );
          })}

          <div className="sticky bottom-20 z-10 flex flex-col gap-2 rounded-2xl border bg-card p-4 shadow-lg">
            <p className="flex justify-between text-sm">
              <span>
                {groups.length} toptancı · {grand.dozens} düzine
              </span>
              <span>
                Tahmini toplam <strong>{formatTL(grand.total)}</strong>
              </span>
            </p>
            <button
              type="button"
              onClick={sendAll}
              disabled={sending}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground transition active:scale-[0.99] disabled:opacity-60"
            >
              {sending ? <Loader2 className="size-5 animate-spin" /> : <Send className="size-5" />}
              {groups.length > 1 ? `${groups.length} ayrı talep gönder` : "Talebi gönder"}
            </button>
            <p className="text-center text-xs text-muted-foreground">
              Fiyatlar bilgi amaçlıdır; stok ve ödeme toptancıyla WhatsApp&apos;ta teyit edilir.
            </p>
          </div>
        </>
      ) : !results.length ? (
        <EmptyBox
          action={
            <Link href="/isletme" className="font-semibold text-primary">
              Toptancıları keşfet
            </Link>
          }
        >
          Sepetiniz boş.
        </EmptyBox>
      ) : null}

      <DemoModeNote />
    </>
  );
}
