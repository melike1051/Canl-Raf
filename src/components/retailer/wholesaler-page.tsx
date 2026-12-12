"use client";

import { ArrowLeft, Clock, MapPin, MessageCircle, Search, ShoppingBag, Sparkles, Star } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import { ProductThumb } from "@/components/discover/demo-bits";
import { formatTL, normalizeForSearch } from "@/lib/format";
import { LOW_STOCK_DISCLAIMER, getWholesaler, updatedLabel } from "@/lib/marketplace-demo";
import { retailer, useRetailer } from "@/lib/retailer-store";
import { cn } from "@/lib/utils";

import { EmptyBox, FollowButton, FollowPrefsPanel, Initial, LiveBadge, QtyStepper, RatingLine, StatusPill } from "./bits";
import { useRatingOf, useWholesalerProducts } from "./market-hooks";

export function RetailerWholesalerPage({ id }: { id: string }) {
  const w = getWholesaler(id);
  if (!w) {
    return (
      <EmptyBox
        action={
          <Link href="/isletme" className="font-semibold text-primary">
            Keşfet&apos;e dön
          </Link>
        }
      >
        Bu toptancı pazar yerinde listelenmiyor.
      </EmptyBox>
    );
  }
  return <WholesalerDetail key={w.id} id={w.id} />;
}

function WholesalerDetail({ id }: { id: string }) {
  const w = getWholesaler(id)!;
  const { follows, cart, reviews } = useRetailer();
  const ratingOf = useRatingOf();
  const { products, live, loading } = useWholesalerProducts(w);
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const prefs = follows[w.id];
  const myReviews = reviews.filter((r) => r.wholesalerId === w.id);

  const qtyById = useMemo(() => new Map(cart.map((l) => [l.productId, l.qty])), [cart]);
  const inCart = cart.filter((l) => l.wholesalerId === w.id);
  const categories = useMemo(() => [...new Set(products.map((p) => p.category))], [products]);
  const shown = useMemo(() => {
    const q = normalizeForSearch(query);
    return products.filter(
      (p) =>
        (!category || p.category === category) &&
        (!q || normalizeForSearch(`${p.code} ${p.name}`).includes(q)),
    );
  }, [products, category, query]);

  return (
    <>
      <Link href="/isletme" className="-mb-2 flex items-center gap-1 text-sm font-semibold text-primary">
        <ArrowLeft className="size-4" /> Keşfet
      </Link>

      <section className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm">
        <div className="flex items-start gap-3">
          <Initial name={w.name} className="size-14 text-xl" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="text-xl font-bold leading-tight">{w.name}</h1>
              {w.slug ? <LiveBadge /> : null}
            </div>
            <p className="flex items-center gap-1 text-sm text-muted-foreground">
              <MapPin className="size-3.5" aria-hidden /> {w.district} · {w.branchCount} şube · {products.length} ürün
            </p>
            <RatingLine r={ratingOf(w)} className="mt-1" />
          </div>
        </div>
        <p className="text-sm">{w.about}</p>
        <p
          className={cn(
            "flex items-center gap-1.5 text-xs font-medium",
            w.updatedHoursAgo <= 24 ? "text-status-var" : "text-muted-foreground",
          )}
        >
          <Clock className="size-3.5" aria-hidden /> {updatedLabel(w.updatedHoursAgo)}
        </p>
        <div className="flex gap-2">
          <FollowButton w={w} prefs={prefs} className="flex-1" />
          <a
            href={`https://wa.me/${w.whatsapp}`}
            target="_blank"
            rel="noreferrer"
            className="flex h-11 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold text-primary"
          >
            <MessageCircle className="size-5" /> WhatsApp
          </a>
        </div>
        {w.slug ? (
          <Link
            href={`/katalog/${w.slug}`}
            className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-primary/10 text-sm font-semibold text-primary"
          >
            Müşteri kataloğunu aç →
          </Link>
        ) : null}
        {prefs ? <FollowPrefsPanel wholesalerId={w.id} prefs={prefs} /> : null}
        {myReviews.length ? (
          <p className="flex items-center gap-1.5 rounded-xl bg-muted/60 px-3 py-2 text-sm">
            <Star className="size-4 fill-gold text-gold" aria-hidden />
            Bu toptancıya {myReviews.length} değerlendirme verdiniz (son: {myReviews.at(-1)!.stars} yıldız).
          </p>
        ) : null}
      </section>

      <section aria-labelledby="urunler" className="flex flex-col gap-3">
        <div className="flex items-baseline justify-between">
          <h2 id="urunler" className="text-lg font-bold">
            Katalog
          </h2>
          <span className="text-xs text-muted-foreground">
            {loading ? "Canlı katalog okunuyor…" : live ? "Fiyat ve stok canlı" : w.slug ? "Örnek liste (canlı katalog okunamadı)" : "Örnek ürünler"}
          </span>
        </div>

        <label className="relative">
          <span className="sr-only">Katalogda ara</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kod ya da ürün adı"
            className="h-11 w-full rounded-xl border bg-card pr-3 pl-10 text-base outline-none focus-visible:border-primary"
          />
        </label>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Kategori">
          {[null, ...categories].map((c) => (
            <button
              key={c ?? "tumu"}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                "h-9 shrink-0 rounded-full border px-3.5 text-sm font-medium",
                category === c ? "border-primary bg-primary text-primary-foreground" : "bg-card",
              )}
            >
              {c ?? "Tümü"}
            </button>
          ))}
        </div>

        {shown.length ? (
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {shown.map((p) => {
              const qty = qtyById.get(p.id) ?? 0;
              return (
                <li key={p.id} className="flex flex-col gap-2 rounded-2xl border bg-card p-2.5">
                  <div className="relative">
                    <ProductThumb code={p.code} category={p.category} imageUrl={p.imageUrl} />
                    {p.isNew ? (
                      <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-0.5 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-bold text-primary-foreground">
                        <Sparkles className="size-3" aria-hidden /> Yeni
                      </span>
                    ) : null}
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-muted-foreground">{p.code}</p>
                    <p className="line-clamp-2 text-sm leading-snug font-medium">{p.name}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="text-sm font-bold">
                        {p.price_per_dozen === null ? "Fiyat sorun" : `${formatTL(p.price_per_dozen)}/düz.`}
                      </span>
                      <StatusPill status={p.status} />
                    </p>
                    {p.status === "az" ? (
                      <p className="mt-1 text-[11px] leading-snug text-status-az">
                        Son düzineler görünüyor. {LOW_STOCK_DISCLAIMER}
                      </p>
                    ) : (
                      <p className="mt-1 truncate text-[11px] text-muted-foreground">{p.branchNote}</p>
                    )}
                  </div>
                  <div className="mt-auto">
                    <QtyStepper
                      qty={qty}
                      disabled={p.status === "yok" && qty === 0}
                      label={`${p.name} adedi`}
                      onChange={(n) =>
                        retailer.setQty(
                          {
                            wholesalerId: w.id,
                            productId: p.id,
                            code: p.code,
                            name: p.name,
                            category: p.category,
                            price_per_dozen: p.price_per_dozen,
                            imageUrl: p.imageUrl,
                            status: p.status,
                          },
                          n,
                        )
                      }
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        ) : (
          <EmptyBox>Bu aramaya uyan ürün yok.</EmptyBox>
        )}
      </section>

      {inCart.length ? (
        <Link
          href="/isletme/sepet"
          className="fixed inset-x-4 bottom-20 z-20 mx-auto flex h-14 max-w-md items-center justify-between rounded-2xl bg-primary px-4 font-semibold text-primary-foreground shadow-lg"
        >
          <span className="flex items-center gap-2">
            <ShoppingBag className="size-5" /> Bu toptancıdan {inCart.length} ürün sepette
          </span>
          <span>Sepete git →</span>
        </Link>
      ) : null}
    </>
  );
}
