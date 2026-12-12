"use client";

import { ExternalLink, Minus, Plus } from "lucide-react";
import { memo } from "react";

import type { CatalogProduct, CatalogWholesaler } from "@/lib/catalog-data";
import { formatTL } from "@/lib/format";
import { getFreshness } from "@/lib/freshness";
import { cn } from "@/lib/utils";

const FRESH_STYLE = {
  fresh: "text-status-var",
  normal: "text-muted-foreground",
  warn: "text-status-az",
  stale: "text-status-yok font-semibold",
} as const;

export const ProductCard = memo(function ProductCard({
  product,
  wholesaler,
  now,
  qty,
  leaving,
  flash,
  onQty,
  onZoom,
  addHref,
}: {
  product: CatalogProduct;
  wholesaler: CatalogWholesaler;
  now: number;
  qty: number;
  leaving: boolean;
  flash: boolean;
  onQty: (product: CatalogProduct, qty: number) => void;
  onZoom: (product: CatalogProduct) => void;
  /** Gömülü katalog: "Listeye ekle" asıl kataloğu yeni sekmede açar. */
  addHref?: string;
}) {
  const fresh = getFreshness(product.last_updated_at, wholesaler, now);
  const inStock = product.branches.filter((b) => b.status !== "yok");
  const soldOut = product.overall_status === "yok"; // sadece solarken görünür

  return (
    <article
      className={cn(
        "flex flex-col overflow-hidden rounded-2xl border bg-card shadow-sm transition-all duration-1000",
        fresh.level === "stale" && !soldOut && "border-status-yok/60 ring-1 ring-status-yok/30",
        leaving && "pointer-events-none scale-95 opacity-0",
        flash && "ring-4 ring-gold/70",
      )}
      aria-label={`${product.code} ${product.name}`}
    >
      <button
        type="button"
        onClick={() => onZoom(product)}
        className="relative aspect-square overflow-hidden bg-muted"
        aria-label={`${product.name} fotoğrafını büyüt`}
      >
        {product.image_url ? (
          // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage görseli
          <img src={product.image_url} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
        ) : null}
        {product.overall_status === "az" ? (
          <span className="absolute top-2 left-2 rounded-full bg-status-az px-2 py-0.5 text-xs font-bold text-white shadow">
            Son düzineler
          </span>
        ) : null}
      </button>

      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-xs text-muted-foreground">{product.code}</p>
        <h2 className="line-clamp-2 leading-snug font-semibold">{product.name}</h2>
        <p className="text-sm font-semibold text-primary">
          {product.price_per_dozen !== null ? (
            <>
              {formatTL(product.price_per_dozen)} <span className="font-normal text-muted-foreground">/ düzine</span>
            </>
          ) : (
            <span className="font-normal text-muted-foreground">Fiyat için sorun</span>
          )}
        </p>

        {soldOut ? (
          <p className="text-xs font-semibold text-status-yok">Az önce tükendi</p>
        ) : (
          <p className={cn("text-xs", FRESH_STYLE[fresh.level])}>{fresh.label}</p>
        )}
        {inStock.length ? (
          <p className="flex flex-wrap gap-1">
            {inStock.map((b) => (
              <span
                key={b.branch_id}
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-medium",
                  b.status === "az" ? "bg-status-az/15 text-status-az" : "bg-status-var/12 text-status-var",
                )}
              >
                {b.short_name}
              </span>
            ))}
          </p>
        ) : null}

        <div className={cn("mt-auto pt-2", soldOut && "invisible")}>
          {addHref ? (
            <a
              href={addHref}
              target="_blank"
              rel="noopener"
              className="flex h-12 w-full items-center justify-center gap-1.5 rounded-xl border-2 border-primary font-semibold text-primary transition active:scale-[0.98]"
            >
              <Plus className="size-5" />
              Listeye ekle
              <ExternalLink className="size-3.5 opacity-60" />
            </a>
          ) : qty > 0 ? (
            <div className="flex h-12 items-center justify-between rounded-xl bg-primary text-primary-foreground">
              <button
                type="button"
                className="flex h-full w-11 shrink-0 items-center justify-center"
                onClick={() => onQty(product, qty - 1)}
                aria-label="Bir düzine azalt"
              >
                <Minus className="size-5" />
              </button>
              <span className="flex flex-col items-center leading-none" aria-live="polite">
                <span className="text-lg font-bold">{qty}</span>
                <span className="text-[11px] text-white/80">düzine</span>
              </span>
              <button
                type="button"
                className="flex h-full w-11 shrink-0 items-center justify-center"
                onClick={() => onQty(product, qty + 1)}
                aria-label="Bir düzine artır"
              >
                <Plus className="size-5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onQty(product, 1)}
              className="flex h-12 w-full items-center justify-center gap-1.5 rounded-xl border-2 border-primary font-semibold text-primary transition active:scale-[0.98]"
            >
              <Plus className="size-5" />
              Listeye ekle
            </button>
          )}
        </div>
      </div>
    </article>
  );
});
