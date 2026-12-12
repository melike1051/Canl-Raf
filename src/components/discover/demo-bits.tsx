"use client";

import { FlaskConical } from "lucide-react";
import { useEffect, useState } from "react";

import { fetchCatalog, type CatalogProduct } from "@/lib/catalog-data";
import { DEMO_SLUG } from "@/lib/demo-data";
import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/supabase-browser";
import { cn } from "@/lib/utils";

/** Küçük "Demo" / "Örnek veri" etiketi. */
export function DemoTag({ children = "Demo", className }: { children?: React.ReactNode; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-full border border-dashed border-primary/40 bg-primary/5 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-primary uppercase",
        className,
      )}
    >
      <FlaskConical className="size-3" aria-hidden />
      {children}
    </span>
  );
}

/** Erişilebilir açma/kapama düğmesi (yalnızca yerel state). */
export function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: React.ReactNode;
  description?: React.ReactNode;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex min-h-12 w-full items-center gap-3 rounded-xl px-1 text-left"
    >
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="text-sm font-medium">{label}</span>
        {description ? <span className="text-xs text-muted-foreground">{description}</span> : null}
      </span>
      <span
        aria-hidden
        className={cn(
          "relative inline-flex h-7 w-12 shrink-0 rounded-full transition-colors",
          checked ? "bg-primary" : "bg-border",
        )}
      >
        <span
          className={cn(
            "absolute top-0.5 size-6 rounded-full bg-white shadow transition-transform",
            checked ? "translate-x-5.5" : "translate-x-0.5",
          )}
        />
      </span>
    </button>
  );
}

const CATEGORY_TINT: Record<string, string> = {
  Küpe: "from-rose-100 to-rose-200 text-rose-900",
  Kolye: "from-amber-100 to-amber-200 text-amber-900",
  Bileklik: "from-emerald-100 to-emerald-200 text-emerald-900",
  Yüzük: "from-violet-100 to-violet-200 text-violet-900",
  "Saç aksesuarı": "from-sky-100 to-sky-200 text-sky-900",
};

/** Ürün görseli; katalog görseli yoksa kategori renginde yer tutucu. */
export function ProductThumb({
  code,
  category,
  imageUrl,
  className,
}: {
  code: string;
  category: string;
  imageUrl?: string | null;
  className?: string;
}) {
  return (
    <div className={cn("relative aspect-square overflow-hidden rounded-xl bg-muted", className)}>
      {imageUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage görseli
        <img src={imageUrl} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
      ) : (
        <div
          className={cn(
            "flex size-full flex-col items-center justify-center bg-gradient-to-br text-center",
            CATEGORY_TINT[category] ?? "from-stone-100 to-stone-200 text-stone-800",
          )}
        >
          <span className="text-sm font-bold">{code}</span>
          <span className="text-[11px] opacity-75">{category}</span>
        </div>
      )}
    </div>
  );
}

/**
 * Demo kataloğundaki (salt okunur, anon anahtarla) ürünleri koda göre getirir:
 * görsel, fiyat ve şube durumu gerçek katalogdan gelsin diye. Okunamazsa boş kalır
 * ve ekran sabit örnek değerlerle çalışır.
 */
export function useCatalogByCode(): Map<string, CatalogProduct> {
  const [byCode, setByCode] = useState<Map<string, CatalogProduct>>(() => new Map());
  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    let cancelled = false;
    fetchCatalog(getSupabaseBrowser(), DEMO_SLUG)
      .then((data) => {
        if (cancelled || !data) return;
        setByCode(new Map(data.products.map((p) => [p.code, p])));
      })
      .catch(() => {
        /* demo sabit verilerle devam eder */
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return byCode;
}
