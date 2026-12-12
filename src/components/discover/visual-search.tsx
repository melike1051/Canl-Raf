"use client";

import { Crown, ImagePlus, Info, Loader2, Lock, ScanSearch, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import type { CatalogProduct } from "@/lib/catalog-data";
import { DEMO_SLUG } from "@/lib/demo-data";
import {
  FREE_DAILY_SEARCHES,
  SAMPLE_PHOTOS,
  VISUAL_CATEGORIES,
  VISUAL_RESULTS,
  type DemoBranch,
  type VisualMatch,
} from "@/lib/discover-demo";
import { formatTL } from "@/lib/format";
import { cn } from "@/lib/utils";

import { DemoTag, ProductThumb, Toggle } from "./demo-bits";

const SEARCH_MS = 1_200;

type Photo = { url: string; label: string; sampleCode?: string };
/** full: Pro · preview: ücretsiz hak kullanıldı · locked: ücretsiz hak bitti */
type ResultMode = "full" | "preview" | "locked";

export function VisualSearch({ catalog }: { catalog: Map<string, CatalogProduct> }) {
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [category, setCategory] = useState<string>(VISUAL_CATEGORIES[0]);
  const [isPro, setIsPro] = useState(false);
  const [freeLeft, setFreeLeft] = useState(FREE_DAILY_SEARCHES);
  const [searching, setSearching] = useState(false);
  const [result, setResult] = useState<{ category: string; usedFree: boolean } | null>(null);
  const objectUrl = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(
    () => () => {
      if (objectUrl.current) URL.revokeObjectURL(objectUrl.current);
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const setNewPhoto = (next: Photo | null) => {
    if (objectUrl.current && objectUrl.current !== next?.url) {
      URL.revokeObjectURL(objectUrl.current);
      objectUrl.current = null;
    }
    setPhoto(next);
    setResult(null);
  };

  const onFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    setNewPhoto({ url, label: file.name });
    objectUrl.current = url;
  };

  const pickSample = (s: (typeof SAMPLE_PHOTOS)[number]) => {
    const img = catalog.get(s.code)?.image_url;
    setNewPhoto({ url: img ?? "", label: `Örnek fotoğraf: ${s.label}`, sampleCode: s.code });
    setCategory(s.category);
  };

  const search = () => {
    if (!photo || searching) return;
    const usedFree = !isPro && freeLeft > 0;
    if (usedFree) setFreeLeft((n) => n - 1);
    setResult(null);
    setSearching(true);
    timer.current = setTimeout(() => {
      setSearching(false);
      setResult({ category, usedFree });
    }, SEARCH_MS);
  };

  const mode: ResultMode | null = result ? (isPro ? "full" : result.usedFree ? "preview" : "locked") : null;
  const matches = result ? VISUAL_RESULTS[result.category] : [];
  const samplePhoto = photo?.sampleCode ? SAMPLE_PHOTOS.find((s) => s.code === photo.sampleCode) : null;

  return (
    <section id="gorsel-arama" className="scroll-mt-20 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-primary">
            <ScanSearch className="size-6" aria-hidden />
            Görselden ürün bul
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Elinizdeki ürünün fotoğrafını seçin, katalogda benzerlerini görün.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-gold/20 px-2.5 py-1 text-xs font-bold text-[#7a5b00]">
          <Crown className="size-3.5" aria-hidden /> Pro özelliği
        </span>
      </div>

      {/* Plan durumu + demo amaçlı Pro anahtarı */}
      <div className="mt-4 rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] px-3 py-2">
        <Toggle
          checked={isPro}
          onChange={(v) => setIsPro(v)}
          label={
            <span className="flex flex-wrap items-center gap-2">
              Pro görünümünü dene <DemoTag />
            </span>
          }
          description="Yalnızca sunum için görünümü değiştirir. Gerçek abonelik, ödeme ya da üyelik yoktur."
        />
        <p className="border-t border-dashed border-primary/20 pt-2 pb-1 text-sm" aria-live="polite">
          {isPro ? (
            <span className="font-semibold text-primary">Pro (demo): sınırsız arama, tüm sonuçlar</span>
          ) : (
            <>
              Ücretsiz plan: bugün <strong>{freeLeft} / {FREE_DAILY_SEARCHES}</strong> önizleme hakkı kaldı
            </>
          )}
        </p>
      </div>

      {/* Fotoğraf seçimi */}
      <div className="mt-4 grid gap-4 sm:grid-cols-[180px_1fr]">
        <div className="relative mx-auto w-full max-w-60 sm:max-w-none">
          {photo ? (
            <>
              {photo.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- yerel önizleme (blob:) ya da katalog görseli
                <img
                  src={photo.url}
                  alt="Seçilen fotoğrafın önizlemesi"
                  className="aspect-square w-full rounded-xl border object-cover"
                />
              ) : samplePhoto ? (
                <ProductThumb code={samplePhoto.code} category={samplePhoto.category} className="border" />
              ) : null}
              <button
                type="button"
                onClick={() => setNewPhoto(null)}
                className="absolute top-2 right-2 flex size-9 items-center justify-center rounded-full bg-black/60 text-white"
                aria-label="Fotoğrafı kaldır"
              >
                <X className="size-5" />
              </button>
              <p className="mt-1 truncate text-xs text-muted-foreground">{photo.label}</p>
            </>
          ) : (
            <button
              type="button"
              onClick={() => fileInput.current?.click()}
              className="flex aspect-square w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-primary/40 bg-muted/50 p-4 text-center text-primary transition active:scale-[0.99]"
            >
              <ImagePlus className="size-10" aria-hidden />
              <span className="font-semibold">Fotoğraf seç</span>
              <span className="text-xs text-muted-foreground">Galeriden ya da kameradan</span>
            </button>
          )}
          <input ref={fileInput} type="file" accept="image/*" className="sr-only" onChange={onFile} tabIndex={-1} />
        </div>

        <div className="flex flex-col gap-3">
          <div>
            <p className="text-sm font-medium">Fotoğraf yok mu? Örnek kullanın:</p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {SAMPLE_PHOTOS.map((s) => (
                <button
                  key={s.code}
                  type="button"
                  onClick={() => pickSample(s)}
                  className={cn(
                    "min-h-10 rounded-full border px-3 text-sm font-medium transition",
                    photo?.sampleCode === s.code ? "border-primary bg-primary text-primary-foreground" : "bg-background",
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <p className="text-sm font-medium">Ürün türü</p>
            <div className="mt-1.5 flex flex-wrap gap-2" role="radiogroup" aria-label="Ürün türü">
              {VISUAL_CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  role="radio"
                  aria-checked={category === c}
                  onClick={() => {
                    setCategory(c);
                    setResult(null);
                  }}
                  className={cn(
                    "min-h-10 rounded-full border px-3 text-sm font-medium transition",
                    category === c ? "border-primary bg-primary/10 text-primary" : "bg-background",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={search}
            disabled={!photo || searching}
            className="mt-auto flex h-12 items-center justify-center gap-2 rounded-xl bg-primary text-base font-semibold text-primary-foreground transition active:scale-[0.98] disabled:opacity-50"
          >
            {searching ? <Loader2 className="size-5 animate-spin" /> : <ScanSearch className="size-5" />}
            {searching ? "Benzer ürünler aranıyor…" : "Benzerlerini bul"}
          </button>
        </div>
      </div>

      <p className="mt-3 flex gap-2 rounded-lg bg-muted px-3 py-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>
          <strong>Demo:</strong> Fotoğraf bu sürümde gerçekten analiz edilmez ve hiçbir yere gönderilmez. Sonuçlar seçilen
          ürün türüne göre örnek katalogdan hazırlanmış sabit listedir; benzerlik oranları örnektir.
        </span>
      </p>

      {/* Sonuçlar */}
      {mode ? (
        <div className="mt-5" aria-live="polite">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <h3 className="text-lg font-bold">Benzer ürünler</h3>
            <DemoTag>Örnek sonuç</DemoTag>
          </div>

          {mode !== "full" ? <ProPitch mode={mode} onTry={() => setIsPro(true)} /> : null}

          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {matches.map((m, i) => {
              const hidden = mode === "locked" || (mode === "preview" && i > 0);
              return (
                <li key={m.product.code}>
                  <MatchCard match={m} live={catalog.get(m.product.code)} hidden={hidden} />
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}

function ProPitch({ mode, onTry }: { mode: "preview" | "locked"; onTry: () => void }) {
  return (
    <div className="rounded-xl border border-gold/60 bg-gradient-to-br from-accent to-card p-4">
      <p className="flex items-center gap-2 font-bold">
        <Crown className="size-5 text-gold" aria-hidden />
        {mode === "locked" ? "Bugünkü ücretsiz hakkınız doldu" : "Ücretsiz önizleme: ilk sonucu görüyorsunuz"}
      </p>
      <ul className="mt-2 list-disc space-y-0.5 pl-5 text-sm text-muted-foreground">
        <li>Tüm benzer ürünler, benzerlik oranıyla</li>
        <li>Hangi şubede olduğu, fiyat ve ürün kodu</li>
        <li>Günlük sınır olmadan arama</li>
      </ul>
      <button
        type="button"
        onClick={onTry}
        className="mt-3 flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-gold font-semibold text-[#2a1a20] transition active:scale-[0.98] sm:w-auto sm:px-5"
      >
        Pro görünümünü dene (demo)
      </button>
      <p className="mt-1.5 text-xs text-muted-foreground">Ödeme alınmaz; yalnızca demo görünümüne geçer.</p>
    </div>
  );
}

function MatchCard({ match, live, hidden }: { match: VisualMatch; live?: CatalogProduct; hidden: boolean }) {
  const p = match.product;
  const price = live?.price_per_dozen ?? p.price_per_dozen;
  const branches: DemoBranch[] = live ? live.branches.map((b) => ({ short_name: b.short_name, status: b.status })) : p.branches;

  return (
    <article className="relative flex gap-3 overflow-hidden rounded-xl border bg-background p-2.5">
      <div aria-hidden={hidden} className={cn("flex w-full gap-3", hidden && "pointer-events-none blur-[6px] select-none")}>
        <div className="relative w-24 shrink-0">
          <ProductThumb code={p.code} category={p.category} imageUrl={live?.image_url} />
          <span className="absolute bottom-1 left-1 rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold text-white shadow">
            %{match.similarity}
          </span>
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-xs text-muted-foreground">
            {p.code} · %{match.similarity} benzerlik
          </p>
          <p className="leading-snug font-semibold">{p.name}</p>
          <p className="text-sm font-semibold text-primary">
            {price !== null ? (
              <>
                {formatTL(price)} <span className="font-normal text-muted-foreground">/ düzine</span>
              </>
            ) : (
              <span className="font-normal text-muted-foreground">Fiyat için sorun</span>
            )}
          </p>
          <p className="flex flex-wrap gap-1">
            {branches.map((b) => (
              <span
                key={b.short_name}
                className={cn(
                  "rounded-full px-2 py-0.5 text-[11px] font-medium",
                  b.status === "var" && "bg-status-var/12 text-status-var",
                  b.status === "az" && "bg-status-az/15 text-status-az",
                  b.status === "yok" && "bg-muted text-muted-foreground line-through",
                )}
              >
                {b.short_name}
                {b.status === "az" ? " · az" : b.status === "yok" ? " · yok" : ""}
              </span>
            ))}
          </p>
          {live && !hidden ? (
            <Link href={`/katalog/${DEMO_SLUG}`} className="text-xs font-semibold text-primary underline-offset-4 hover:underline">
              Katalogda gör →
            </Link>
          ) : null}
        </div>
      </div>
      {hidden ? (
        <span className="absolute inset-0 flex items-center justify-center gap-1.5 bg-background/40 text-sm font-semibold text-primary">
          <Lock className="size-4" aria-hidden /> Pro ile görünür
        </span>
      ) : null}
    </article>
  );
}
