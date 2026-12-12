"use client";

import { Bell, BellRing, Check, Megaphone, Star } from "lucide-react";
import Link from "next/link";

import { DEMO_WHOLESALERS, type DemoWholesaler } from "@/lib/discover-demo";
import { cn } from "@/lib/utils";

import { DemoTag, Toggle } from "./demo-bits";

export type FollowPrefs = { newProduct: boolean; lowStock: boolean };

const rating = new Intl.NumberFormat("tr-TR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function WholesalerSection({
  follows,
  onFollow,
  onPrefs,
  myRatings,
  onRate,
}: {
  follows: Record<string, FollowPrefs | undefined>;
  onFollow: (id: string, follow: boolean) => void;
  onPrefs: (id: string, prefs: FollowPrefs) => void;
  myRatings: Record<string, number | undefined>;
  onRate: (id: string, stars: number) => void;
}) {
  // Sponsorlu kartlar üstte; kendi aralarında sıralama değişmez.
  const list = [...DEMO_WHOLESALERS].sort((a, b) => Number(b.sponsored) - Number(a.sponsored));

  return (
    <section id="toptancilar" className="scroll-mt-20">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <h2 className="text-xl font-bold text-primary">Öne çıkan toptancılar</h2>
        <DemoTag>Örnek veri</DemoTag>
      </div>
      <p className="mb-3 text-sm text-muted-foreground">
        <strong className="text-foreground">Sponsorlu</strong> etiketi, toptancının ücretli tanıtımla öne çıktığını gösterir.
        İşletmeler ve puanlar kurgusaldır; gerçek müşteri değerlendirmesi değildir.
      </p>

      <ul className="grid gap-3 sm:grid-cols-2">
        {list.map((w) => (
          <li key={w.id}>
            <WholesalerCard
              w={w}
              prefs={follows[w.id]}
              onFollow={(f) => onFollow(w.id, f)}
              onPrefs={(p) => onPrefs(w.id, p)}
              myRating={myRatings[w.id]}
              onRate={(s) => onRate(w.id, s)}
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex", className)} aria-hidden>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn("size-4", value >= i - 0.25 ? "fill-gold text-gold" : value >= i - 0.75 ? "fill-gold/50 text-gold" : "text-border")}
        />
      ))}
    </span>
  );
}

function WholesalerCard({
  w,
  prefs,
  onFollow,
  onPrefs,
  myRating,
  onRate,
}: {
  w: DemoWholesaler;
  prefs: FollowPrefs | undefined;
  onFollow: (follow: boolean) => void;
  onPrefs: (prefs: FollowPrefs) => void;
  myRating: number | undefined;
  onRate: (stars: number) => void;
}) {
  const following = Boolean(prefs);

  return (
    <article
      className={cn(
        "flex h-full flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm",
        w.sponsored && "border-gold/70 ring-1 ring-gold/30",
      )}
    >
      <div className="flex items-start gap-3">
        <span className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-lg font-bold text-primary">
          {w.name.replace(/^Örnek /, "").slice(0, 1)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <h3 className="font-semibold leading-tight">{w.name}</h3>
            {w.sponsored ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-[11px] font-bold text-[#2a1a20]">
                <Megaphone className="size-3" aria-hidden /> Sponsorlu
              </span>
            ) : null}
          </div>
          <p className="text-xs text-muted-foreground">
            {w.district} · {w.productCount} ürün
          </p>
          <p className="mt-1 flex items-center gap-1.5 text-sm">
            <Stars value={w.rating} />
            <span className="font-semibold">{rating.format(w.rating)}</span>
            <span className="text-xs text-muted-foreground">({w.ratingCount} örnek puan)</span>
            <span className="sr-only">5 üzerinden {rating.format(w.rating)}, örnek veri</span>
          </p>
        </div>
      </div>

      <p className="flex flex-wrap gap-1">
        {w.categories.map((c) => (
          <span key={c} className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            {c}
          </span>
        ))}
      </p>

      {/* Yıldız verme: yalnızca bu sayfada, kaydedilmez */}
      <div className="rounded-xl bg-muted/60 px-3 py-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-medium">Puan verin</span>
          <span className="flex" role="radiogroup" aria-label={`${w.name} için puan`}>
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={myRating === s}
                aria-label={`${s} yıldız`}
                onClick={() => onRate(s)}
                className="flex size-10 items-center justify-center"
              >
                <Star className={cn("size-6 transition", (myRating ?? 0) >= s ? "fill-gold text-gold" : "text-muted-foreground/50")} />
              </button>
            ))}
          </span>
        </div>
        <p className="text-xs text-muted-foreground" aria-live="polite">
          {myRating ? `Puanınız: ${myRating} yıldız · ` : ""}Demo: puan yalnızca bu ekranda tutulur, kaydedilmez.
        </p>
      </div>

      <div className="mt-auto flex flex-col gap-1">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => onFollow(!following)}
            aria-pressed={following}
            className={cn(
              "flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border-2 font-semibold transition active:scale-[0.98]",
              following ? "border-primary bg-primary text-primary-foreground" : "border-primary text-primary",
            )}
          >
            {following ? <Check className="size-5" /> : <Bell className="size-5" />}
            {following ? "Takip ediliyor" : "Takip et"}
          </button>
          {w.catalogHref ? (
            <Link
              href={w.catalogHref}
              className="flex h-11 items-center justify-center rounded-xl border px-3 text-sm font-semibold text-primary"
            >
              Katalog
            </Link>
          ) : null}
        </div>

        {prefs ? (
          <div className="mt-1 rounded-xl border px-3 py-1">
            <p className="flex items-center gap-1.5 pt-1.5 text-xs font-semibold text-muted-foreground">
              <BellRing className="size-3.5" aria-hidden /> Bildirim tercihleri (demo, uygulama içi)
            </p>
            <Toggle
              checked={prefs.newProduct}
              onChange={(v) => onPrefs({ ...prefs, newProduct: v })}
              label="Yeni ürün eklendiğinde bildir"
            />
            <Toggle
              checked={prefs.lowStock}
              onChange={(v) => onPrefs({ ...prefs, lowStock: v })}
              label="Stok azalınca bildir"
            />
          </div>
        ) : null}
      </div>
    </article>
  );
}
