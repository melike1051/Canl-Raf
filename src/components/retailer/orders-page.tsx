"use client";

import { Check, FlaskConical, MessageCircle, RotateCcw, Star } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { formatTL } from "@/lib/format";
import { getWholesaler } from "@/lib/marketplace-demo";
import { customerListMessage, estimateTotal, waLink } from "@/lib/order-message";
import {
  ORDER_STEPS,
  ORDER_STEP_LABELS,
  retailer,
  useRetailer,
  type RetailerOrder,
  type Review,
} from "@/lib/retailer-store";
import { cn } from "@/lib/utils";

import { EmptyBox } from "./bits";
import { DemoModeNote, PageTitle } from "./retailer-shell";

const dateFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export function RetailerOrders() {
  const { orders, reviews } = useRetailer();

  return (
    <>
      <PageTitle title="Siparişlerim">
        Her toptancıya giden talep ayrı izlenir: talep → onaylandı → hazırlanıyor → hazır → teslim. Teslim alınan siparişte
        toptancıyı puanlayabilirsiniz.
      </PageTitle>

      {orders.length ? (
        <ul className="flex flex-col gap-3">
          {orders.map((o) => (
            <li key={o.id}>
              <OrderCard order={o} review={reviews.find((r) => r.orderId === o.id)} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyBox
          action={
            <Link href="/isletme" className="font-semibold text-primary">
              Toptancıları keşfet
            </Link>
          }
        >
          Henüz sipariş vermediniz.
        </EmptyBox>
      )}

      <DemoModeNote />
    </>
  );
}

function OrderCard({ order: o, review }: { order: RetailerOrder; review: Review | undefined }) {
  const router = useRouter();
  const w = getWholesaler(o.wholesalerId);
  const lines = o.lines.map((l) => ({ code: l.code, name: l.name, quantity: l.qty, price_per_dozen: l.price_per_dozen }));
  const t = estimateTotal(lines);
  const step = ORDER_STEPS.indexOf(o.status);

  const reorder = () => {
    for (const l of o.lines) retailer.setQty({ ...l, wholesalerId: o.wholesalerId }, l.qty);
    toast("Ürünler sepete eklendi", { description: "Stok ve fiyat değişmiş olabilir; sepette kontrol edin." });
    router.push("/isletme/sepet");
  };

  return (
    <article className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Link href={`/isletme/toptanci/${o.wholesalerId}`} className="font-bold text-primary">
            {o.wholesalerName}
          </Link>
          <p className="text-xs text-muted-foreground">
            No {o.publicCode} · {dateFmt.format(new Date(o.createdAt))}
          </p>
        </div>
        <span
          className={cn(
            "shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold",
            o.source === "canli" ? "bg-status-var/10 text-status-var" : "bg-muted text-muted-foreground",
          )}
        >
          {o.source === "canli" ? "Toptancı paneline gitti" : "Örnek toptancı"}
        </span>
      </div>

      {/* Durum çizgisi */}
      <ol className="grid grid-cols-5 gap-1" aria-label={`Durum: ${ORDER_STEP_LABELS[o.status]}`}>
        {ORDER_STEPS.map((s, i) => {
          const done = i < step || (i === step && s === "teslim");
          return (
          <li key={s} className="flex flex-col items-center gap-1 text-center">
            <span
              className={cn(
                "flex size-7 items-center justify-center rounded-full border-2 text-[11px] font-bold",
                done && "border-primary bg-primary text-primary-foreground",
                i === step && !done && "border-primary bg-primary/10 text-primary",
                i > step && "border-border text-muted-foreground",
              )}
              aria-current={i === step ? "step" : undefined}
            >
              {done ? <Check className="size-4" /> : i + 1}
            </span>
            <span className={cn("text-[10px] leading-tight", i === step ? "font-semibold text-primary" : "text-muted-foreground")}>
              {ORDER_STEP_LABELS[s]}
            </span>
          </li>
          );
        })}
      </ol>

      <details className="rounded-xl bg-muted/50 px-3 py-2 text-sm">
        <summary className="cursor-pointer font-medium">
          {o.lines.length} ürün · {t.dozens} düzine · tahmini {formatTL(t.total)}
        </summary>
        <ul className="mt-2 flex flex-col gap-1">
          {o.lines.map((l) => (
            <li key={l.productId} className="flex justify-between gap-2">
              <span className="truncate">
                {l.code} {l.name}
              </span>
              <span className="shrink-0 tabular-nums">× {l.qty} düz.</span>
            </li>
          ))}
        </ul>
        {o.note ? <p className="mt-2 text-muted-foreground">Not: {o.note}</p> : null}
      </details>

      {o.source === "canli" && o.status === "talep" ? (
        <p className="text-xs text-muted-foreground">
          Toptancı talebi panelinde onaylayınca WhatsApp&apos;tan stok teyidi ve ödeme bilgisini yazar. Bu ekranda canlı durum
          takibi plandaki P2 aşamasında gelecek.
        </p>
      ) : null}

      <div className="flex flex-wrap gap-2">
        {w ? (
          <a
            href={waLink(w.whatsapp, customerListMessage(o.publicCode, lines, o.note))}
            target="_blank"
            rel="noreferrer"
            className="flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold text-primary"
          >
            <MessageCircle className="size-4" /> WhatsApp
          </a>
        ) : null}
        <button
          type="button"
          onClick={reorder}
          className="flex h-10 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold text-primary"
        >
          <RotateCcw className="size-4" /> Aynısını tekrar sipariş et
        </button>
        {o.source === "demo" && o.status !== "teslim" ? (
          <button
            type="button"
            onClick={() => retailer.advanceOrder(o.id)}
            className="flex h-10 items-center gap-1.5 rounded-xl border border-dashed border-primary/40 bg-primary/5 px-3 text-sm font-semibold text-primary"
          >
            <FlaskConical className="size-4" /> Sunum: sonraki aşama
          </button>
        ) : null}
      </div>

      {o.status === "teslim" ? review ? <ReviewDone review={review} /> : <ReviewForm orderId={o.id} name={o.wholesalerName} /> : null}
    </article>
  );
}

function ReviewDone({ review }: { review: Review }) {
  return (
    <div className="rounded-xl bg-gold/10 px-3 py-2 text-sm">
      <p className="flex items-center gap-1 font-semibold">
        Değerlendirmeniz:
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={cn("size-4", review.stars >= i ? "fill-gold text-gold" : "text-border")} aria-hidden />
        ))}
        <span className="sr-only">{review.stars} yıldız</span>
      </p>
      {review.comment ? <p className="text-muted-foreground">&ldquo;{review.comment}&rdquo;</p> : null}
    </div>
  );
}

function ReviewForm({ orderId, name }: { orderId: string; name: string }) {
  const [stars, setStars] = useState(0);
  const [comment, setComment] = useState("");

  return (
    <form
      className="flex flex-col gap-2 rounded-xl border border-gold/50 bg-gold/5 p-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!stars) {
          toast.error("Yıldız seçin.");
          return;
        }
        if (retailer.addReview(orderId, stars, comment)) toast(`${name} için değerlendirmeniz kaydedildi`);
      }}
    >
      <p className="text-sm font-semibold">Teslim aldınız — {name} nasıldı?</p>
      <div className="flex" role="radiogroup" aria-label="Puan">
        {[1, 2, 3, 4, 5].map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={stars === s}
            aria-label={`${s} yıldız`}
            onClick={() => setStars(s)}
            className="flex size-11 items-center justify-center"
          >
            <Star className={cn("size-7 transition", stars >= s ? "fill-gold text-gold" : "text-muted-foreground/50")} />
          </button>
        ))}
      </div>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        maxLength={280}
        rows={2}
        placeholder="Kısa yorum (isteğe bağlı)"
        className="rounded-xl border bg-background px-3 py-2 text-base"
      />
      <button type="submit" className="h-11 rounded-xl bg-primary font-semibold text-primary-foreground">
        Değerlendirmeyi gönder
      </button>
      <p className="text-xs text-muted-foreground">Sipariş başına bir değerlendirme. Yalnızca teslim alınan siparişler puanlanabilir.</p>
    </form>
  );
}
