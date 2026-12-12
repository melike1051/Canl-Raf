"use client";

import { Bell, BellRing, Check, Clock, Megaphone, Minus, Plus, Radio, Star } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";

import { Toggle } from "@/components/discover/demo-bits";
import {
  hasRating,
  productCountOf,
  updatedLabel,
  type MarketWholesaler,
  type RatingSummary,
} from "@/lib/marketplace-demo";
import { retailer, type FollowPrefs } from "@/lib/retailer-store";
import type { StockStatus } from "@/lib/stock";
import { cn } from "@/lib/utils";

const ratingFmt = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex", className)} aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn(
            "size-4",
            value >= i - 0.25 ? "fill-gold text-gold" : value >= i - 0.75 ? "fill-gold/50 text-gold" : "text-border",
          )}
        />
      ))}
    </span>
  );
}

/** Puan ortalaması en az 3 değerlendirmeden sonra; öncesinde "Yeni toptancı". */
export function RatingLine({ r, className }: { r: RatingSummary; className?: string }) {
  if (!hasRating(r)) {
    return (
      <p className={cn("text-sm", className)}>
        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-semibold text-primary">Yeni toptancı</span>
        <span className="ml-1.5 text-xs text-muted-foreground">
          {r.count ? `${r.count} değerlendirme · puan 3'ten sonra görünür` : "Henüz değerlendirme yok"}
        </span>
      </p>
    );
  }
  return (
    <p className={cn("flex items-center gap-1.5 text-sm", className)}>
      <Stars value={r.avg} />
      <span className="font-semibold">{ratingFmt.format(r.avg)}</span>
      <span className="text-xs text-muted-foreground">({r.count} değerlendirme)</span>
      <span className="sr-only">5 üzerinden {ratingFmt.format(r.avg)}</span>
    </p>
  );
}

export function SponsoredBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-[#2a1a20]">
      <Megaphone className="size-3" aria-hidden /> Sponsorlu
    </span>
  );
}

export function LiveBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-status-var/10 px-2 py-0.5 text-[11px] font-semibold text-status-var">
      <Radio className="size-3" aria-hidden /> Canlı katalog
    </span>
  );
}

const STATUS_TEXT: Record<StockStatus, string> = { var: "Stokta", az: "Azalıyor", yok: "Tükendi" };
const STATUS_CLASS: Record<StockStatus, string> = {
  var: "bg-status-var/10 text-status-var",
  az: "bg-status-az/10 text-status-az",
  yok: "bg-status-yok/10 text-status-yok",
};

export function StatusPill({ status }: { status: StockStatus }) {
  return (
    <span className={cn("rounded-full px-2 py-0.5 text-[11px] font-semibold", STATUS_CLASS[status])}>
      {STATUS_TEXT[status]}
    </span>
  );
}

export function Initial({ name, className }: { name: string; className?: string }) {
  return (
    <span
      className={cn(
        "flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-lg font-bold text-primary",
        className,
      )}
      aria-hidden
    >
      {name.replace(/^Örnek /, "").slice(0, 1)}
    </span>
  );
}

export function FollowButton({
  w,
  prefs,
  className,
}: {
  w: MarketWholesaler;
  prefs: FollowPrefs | undefined;
  className?: string;
}) {
  const following = Boolean(prefs);
  return (
    <button
      type="button"
      aria-pressed={following}
      onClick={() => {
        if (following) {
          retailer.unfollow(w.id);
          toast(`${w.name} takipten çıkarıldı`);
        } else {
          retailer.follow(w.id);
          toast(`${w.name} takip ediliyor`, { description: "Yeni ürün ve düşük stok bildirimleri açık." });
        }
      }}
      className={cn(
        "flex h-11 items-center justify-center gap-1.5 rounded-xl border-2 px-3 font-semibold transition active:scale-[0.98]",
        following ? "border-primary bg-primary text-primary-foreground" : "border-primary text-primary",
        className,
      )}
    >
      {following ? <Check className="size-5" /> : <Bell className="size-5" />}
      {following ? "Takip ediliyor" : "Takip et"}
    </button>
  );
}

export function FollowPrefsPanel({ wholesalerId, prefs }: { wholesalerId: string; prefs: FollowPrefs }) {
  return (
    <div className="rounded-xl border px-3 py-1">
      <p className="flex items-center gap-1.5 pt-1.5 text-xs font-semibold text-muted-foreground">
        <BellRing className="size-3.5" aria-hidden /> Bildirim tercihleri (uygulama içi)
      </p>
      <Toggle
        checked={prefs.newProduct}
        onChange={(v) => retailer.setPrefs(wholesalerId, { newProduct: v })}
        label="Yeni ürün eklendiğinde bildir"
      />
      <Toggle
        checked={prefs.lowStock}
        onChange={(v) => retailer.setPrefs(wholesalerId, { lowStock: v })}
        label="Stok azalınca bildir"
        description="Takip ettiğim toptancıda ya da sepetimdeki üründe"
      />
    </div>
  );
}

export function WholesalerCard({
  w,
  r,
  prefs,
  sponsored = false,
}: {
  w: MarketWholesaler;
  r: RatingSummary;
  prefs: FollowPrefs | undefined;
  sponsored?: boolean;
}) {
  const fresh = w.updatedHoursAgo <= 24;
  return (
    <article
      className={cn(
        "flex h-full flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm",
        sponsored && "border-gold/70 bg-gold/[0.04] ring-1 ring-gold/30",
      )}
    >
      <Link href={`/isletme/toptanci/${w.id}`} className="flex items-start gap-3">
        <Initial name={w.name} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="font-semibold leading-tight">{w.name}</h3>
            {sponsored ? <SponsoredBadge /> : null}
            {w.slug ? <LiveBadge /> : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {w.district} · {w.branchCount} şube · {productCountOf(w)} ürün
          </p>
          <RatingLine r={r} className="mt-1" />
        </div>
      </Link>

      <p className="flex flex-wrap gap-1">
        {w.categories.map((c) => (
          <span key={c} className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            {c}
          </span>
        ))}
      </p>

      <p className={cn("flex items-center gap-1.5 text-xs font-medium", fresh ? "text-status-var" : "text-muted-foreground")}>
        <Clock className="size-3.5" aria-hidden /> {updatedLabel(w.updatedHoursAgo)}
      </p>

      <div className="mt-auto flex gap-2">
        <FollowButton w={w} prefs={prefs} className="flex-1" />
        <Link
          href={`/isletme/toptanci/${w.id}`}
          className="flex h-11 items-center justify-center rounded-xl border px-4 text-sm font-semibold text-primary"
        >
          Kataloğu gör
        </Link>
      </div>
    </article>
  );
}

export function QtyStepper({
  qty,
  onChange,
  label,
  disabled,
}: {
  qty: number;
  onChange: (next: number) => void;
  label: string;
  disabled?: boolean;
}) {
  if (qty <= 0) {
    return (
      <button
        type="button"
        disabled={disabled}
        onClick={() => onChange(1)}
        className="flex h-10 w-full items-center justify-center gap-1 rounded-xl bg-primary px-3 text-sm font-semibold text-primary-foreground transition active:scale-[0.98] disabled:bg-muted disabled:text-muted-foreground"
      >
        <Plus className="size-4" /> {disabled ? "Tükendi" : "Sepete ekle"}
      </button>
    );
  }
  return (
    <div className="flex h-10 w-full items-center justify-between rounded-xl border-2 border-primary" role="group" aria-label={label}>
      <button type="button" onClick={() => onChange(qty - 1)} className="flex size-9 items-center justify-center text-primary" aria-label="Azalt">
        <Minus className="size-4" />
      </button>
      <span className="text-sm font-bold whitespace-nowrap tabular-nums" aria-live="polite">
        {qty} düz.
      </span>
      <button type="button" onClick={() => onChange(qty + 1)} className="flex size-9 items-center justify-center text-primary" aria-label="Artır">
        <Plus className="size-4" />
      </button>
    </div>
  );
}

export function EmptyBox({ children, action }: { children: React.ReactNode; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
      {children}
      {action}
    </div>
  );
}
