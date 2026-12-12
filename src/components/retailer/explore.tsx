"use client";

import { Camera, Info, Search, SlidersHorizontal, X } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";

import {
  DEFAULT_FILTER,
  DISTRICTS,
  MARKET_CATEGORIES,
  SORT_LABELS,
  applyFilter,
  listedWholesalers,
  pickSponsored,
  sortWholesalers,
  type ExploreFilter,
  type SortKey,
} from "@/lib/marketplace-demo";
import { useRetailer } from "@/lib/retailer-store";
import { cn } from "@/lib/utils";

import { EmptyBox, WholesalerCard } from "./bits";
import { useRatingOf } from "./market-hooks";
import { DemoModeNote, PageTitle } from "./retailer-shell";

const NO_CATEGORIES: string[] = [];

const RATING_OPTIONS = [
  { value: 0, label: "Tümü" },
  { value: 4, label: "4+" },
  { value: 4.5, label: "4,5+" },
];

export function RetailerExplore() {
  const { profile, follows } = useRetailer();
  const ratingOf = useRatingOf();
  const [f, setF] = useState<ExploreFilter>(DEFAULT_FILTER);
  const [showFilters, setShowFilters] = useState(false);
  const set = (patch: Partial<ExploreFilter>) => setF((cur) => ({ ...cur, ...patch }));

  const myCategories = profile?.categories ?? NO_CATEGORIES;
  const { sponsored, organic } = useMemo(() => {
    const filtered = applyFilter(listedWholesalers(), f, ratingOf);
    // Sponsorlu adaylar "Size uygun" sırasıyla seçilir; organik liste kendi sıralamasıyla kalır.
    const byFit = sortWholesalers(filtered, "uygun", myCategories, ratingOf);
    return { sponsored: pickSponsored(byFit, ratingOf), organic: sortWholesalers(filtered, f.sort, myCategories, ratingOf) };
  }, [f, ratingOf, myCategories]);

  const activeCount =
    Number(Boolean(f.district)) + Number(f.updatedToday) + Number(f.minRating > 0) + Number(f.sort !== "uygun");

  return (
    <>
      <PageTitle title="Toptancıları keşfedin">
        {profile ? `${profile.name} için ${myCategories.join(", ").toLocaleLowerCase("tr-TR")} öne alındı.` : null}
      </PageTitle>

      <div className="flex flex-col gap-3">
        <div className="flex gap-2">
          <label className="relative flex-1">
            <span className="sr-only">Toptancı ya da ürün ara</span>
            <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              type="search"
              value={f.query}
              onChange={(e) => set({ query: e.target.value })}
              placeholder="Toptancı, semt ya da ürün (ör. inci küpe)"
              className="h-12 w-full rounded-xl border bg-card pr-3 pl-10 text-base outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20"
            />
          </label>
          <button
            type="button"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            aria-controls="kesfet-filtre"
            className={cn(
              "relative flex h-12 items-center gap-1.5 rounded-xl border px-3 text-sm font-semibold",
              showFilters ? "border-primary text-primary" : "bg-card",
            )}
          >
            <SlidersHorizontal className="size-5" /> Filtre
            {activeCount ? (
              <span className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                {activeCount}
              </span>
            ) : null}
          </button>
        </div>

        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="group" aria-label="Kategori">
          {[null, ...MARKET_CATEGORIES].map((c) => {
            const on = f.category === c;
            return (
              <button
                key={c ?? "tumu"}
                type="button"
                aria-pressed={on}
                onClick={() => set({ category: c })}
                className={cn(
                  "h-10 shrink-0 rounded-full border px-4 text-sm font-medium transition",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card",
                )}
              >
                {c ?? "Tümü"}
              </button>
            );
          })}
        </div>

        {showFilters ? (
          <div id="kesfet-filtre" className="grid gap-3 rounded-2xl border bg-card p-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Semt
              <select
                value={f.district ?? ""}
                onChange={(e) => set({ district: e.target.value || null })}
                className="h-11 rounded-xl border bg-background px-3 text-base"
              >
                <option value="">Tüm semtler</option>
                {DISTRICTS.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 text-sm font-medium">
              Sıralama
              <select
                value={f.sort}
                onChange={(e) => set({ sort: e.target.value as SortKey })}
                className="h-11 rounded-xl border bg-background px-3 text-base"
              >
                {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
                  <option key={k} value={k}>
                    {SORT_LABELS[k]}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex flex-col gap-1.5 text-sm font-medium">
              En düşük puan
              <div className="flex gap-2" role="group" aria-label="En düşük puan">
                {RATING_OPTIONS.map((o) => (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={f.minRating === o.value}
                    onClick={() => set({ minRating: o.value })}
                    className={cn(
                      "h-11 flex-1 rounded-xl border text-sm",
                      f.minRating === o.value ? "border-primary bg-primary text-primary-foreground" : "bg-background",
                    )}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="flex min-h-11 items-center gap-3 self-end rounded-xl border bg-background px-3 text-sm font-medium">
              <input
                type="checkbox"
                checked={f.updatedToday}
                onChange={(e) => set({ updatedToday: e.target.checked })}
                className="size-5 accent-primary"
              />
              Son 24 saatte stok güncelledi
            </label>
            {activeCount || f.query || f.category ? (
              <button
                type="button"
                onClick={() => setF(DEFAULT_FILTER)}
                className="flex h-10 items-center gap-1 justify-self-start text-sm font-semibold text-muted-foreground sm:col-span-2"
              >
                <X className="size-4" /> Filtreleri temizle
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {sponsored.length ? (
        <section aria-labelledby="sponsorlu-baslik" className="rounded-2xl border border-gold/40 bg-gold/[0.05] p-3">
          <h2 id="sponsorlu-baslik" className="mb-2 flex items-center gap-1.5 px-1 text-sm font-semibold text-[#6b5512]">
            <Info className="size-4" aria-hidden />
            Sponsorlu
            <span className="font-normal text-muted-foreground">
              · Ücretli tanıtım. Puanı ve aşağıdaki sıralamayı etkilemez.
            </span>
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {sponsored.map((w) => (
              <li key={w.id}>
                <WholesalerCard w={w} r={ratingOf(w)} prefs={follows[w.id]} sponsored />
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="liste-baslik">
        <h2 id="liste-baslik" className="mb-2 flex items-baseline justify-between text-lg font-bold">
          Tüm toptancılar
          <span className="text-sm font-normal text-muted-foreground">
            {organic.length} sonuç · {SORT_LABELS[f.sort]}
          </span>
        </h2>
        {organic.length ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {organic.map((w) => (
              <li key={w.id}>
                <WholesalerCard w={w} r={ratingOf(w)} prefs={follows[w.id]} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyBox
            action={
              <button type="button" onClick={() => setF(DEFAULT_FILTER)} className="font-semibold text-primary">
                Filtreleri temizle
              </button>
            }
          >
            Bu filtrelere uyan toptancı yok.
          </EmptyBox>
        )}
      </section>

      <Link
        href="/kesfet#gorsel-arama"
        className="flex items-center gap-3 rounded-2xl border border-dashed bg-card/60 p-4"
      >
        <Camera className="size-7 shrink-0 text-primary/70" aria-hidden />
        <span className="min-w-0 flex-1 text-sm">
          <strong>Görselden ürün bul (Pro)</strong>
          <span className="block text-muted-foreground">Sonraki aşama · demo ekranında deneyin</span>
        </span>
      </Link>

      <DemoModeNote />
    </>
  );
}
