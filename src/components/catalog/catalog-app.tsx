"use client";

import {
  CheckCircle2,
  MessageCircle,
  RefreshCw,
  Search,
  Sparkles,
  WifiOff,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";

import { EmptyState } from "@/components/empty-state";
import { OrderSheet, type SentInfo } from "@/components/catalog/order-sheet";
import { ProductCard } from "@/components/catalog/product-card";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  fetchCatalog,
  type CatalogData,
  type CatalogProduct,
} from "@/lib/catalog-data";
import { formatTL, normalizeForSearch } from "@/lib/format";
import { estimateTotal } from "@/lib/order-message";
import { orderListStore } from "@/lib/order-list-store";
import {
  getLastUpdatedAt,
  getOverallStatus,
  type BranchStock,
} from "@/lib/stock";
import {
  getSupabaseBrowser,
  isSupabaseConfigured,
} from "@/lib/supabase-browser";
import {
  useStockRealtime,
  type RealtimeStockRow,
} from "@/lib/use-stock-realtime";
import { cn } from "@/lib/utils";

const REFRESH_MS = 15_000; // Realtime koparsa da katalog güncel kalsın
const LEAVE_MS = 1_000; // tükenen kartın solma süresi
const FLASH_MS = 1_500;
const SENT_KEY = "canliraf:gonderildi";
const GONE = "Bu katalog artık yayında değil.";

type StockRow = Pick<
  RealtimeStockRow,
  "product_id" | "branch_id" | "status" | "quantity_dozen" | "updated_at"
>;

export function CatalogApp({
  slug,
  initial,
  initialError,
  embed = false,
}: {
  slug: string;
  initial: CatalogData | null;
  initialError: string | null;
  /** Toptancının kendi sitesine gömülen sade sürüm: başlık ve sipariş listesi yok. */
  embed?: boolean;
}) {
  const [data, setData] = useState<CatalogData | null>(initial);
  const [error, setError] = useState<string | null>(initialError);
  const [now, setNow] = useState(() => Date.now());
  const [category, setCategory] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [leaving, setLeaving] = useState<Set<string>>(() => new Set());
  const [flash, setFlash] = useState<Set<string>>(() => new Set());
  const [zoom, setZoom] = useState<CatalogProduct | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [sent, setSent] = useState<SentInfo | null>(null);

  const storedList = useSyncExternalStore(
    orderListStore.subscribe,
    () => orderListStore.get(slug),
    orderListStore.serverSnapshot,
  );
  // Gömülü katalogda liste tutulmaz; ekleme asıl katalogda yapılır.
  const list = embed ? EMPTY_LIST : storedList;
  const listRef = useRef(list);
  const dataRef = useRef(data);
  useEffect(() => {
    listRef.current = list;
    dataRef.current = data;
  });

  // ---------------------------------------------------------------
  // Yardımcılar: kart soldurma, vurgulama, tükenen ürünü listeden çıkarma
  // ---------------------------------------------------------------
  const pulse = useCallback(
    (setter: typeof setLeaving, id: string, ms: number) => {
      setter((s) => new Set(s).add(id));
      setTimeout(
        () =>
          setter((s) => {
            const n = new Set(s);
            n.delete(id);
            return n;
          }),
        ms,
      );
    },
    [],
  );

  /** Önceki → yeni durum farkına göre yan etkiler (toast, listeden çıkarma, animasyon). */
  const handleTransitions = useCallback(
    (before: CatalogProduct[], after: CatalogProduct[], animate: boolean) => {
      const prev = new Map(before.map((p) => [p.id, p]));
      const soldOutInList: CatalogProduct[] = [];
      for (const p of after) {
        const old = prev.get(p.id);
        if (!old || old.overall_status === p.overall_status) continue;
        if (p.overall_status === "yok") {
          if (animate) pulse(setLeaving, p.id, LEAVE_MS);
          if (listRef.current[p.id]) soldOutInList.push(p);
        } else if (animate) {
          pulse(setFlash, p.id, FLASH_MS);
        }
      }
      if (soldOutInList.length) {
        orderListStore.remove(
          slug,
          soldOutInList.map((p) => p.id),
        );
        for (const p of soldOutInList) {
          toast.warning(
            `${p.code} ${p.name} az önce tükendi, listenizden çıkarıldı.`,
            { duration: 6000 },
          );
        }
      }
    },
    [pulse, slug],
  );

  // ---------------------------------------------------------------
  // Yeniden yükleme (15 sn'de bir ve bağlantı dönünce)
  // ---------------------------------------------------------------
  const refresh = useCallback(
    async (manual = false) => {
      if (!isSupabaseConfigured()) return;
      try {
        const next = await fetchCatalog(getSupabaseBrowser(), slug);
        if (!next) {
          setError(GONE);
          return;
        }
        const before = dataRef.current?.products ?? [];
        setData(next);
        setError(null);
        handleTransitions(before, next.products, true);
      } catch {
        if (manual || !dataRef.current) setError("Katalog yüklenemedi.");
      }
    },
    [slug, handleTransitions],
  );

  // ---------------------------------------------------------------
  // Realtime: stock tablosundaki değişiklikler
  // ---------------------------------------------------------------
  const applyStockRow = useCallback(
    (row: StockRow) => {
      const current = dataRef.current;
      if (!current) return;
      const idx = current.products.findIndex((p) => p.id === row.product_id);
      if (idx === -1) return; // başka toptancının ya da yeni eklenen ürün — yenilemede gelir

      const product = current.products[idx];
      const shortName =
        product.branches.find((b) => b.branch_id === row.branch_id)
          ?.short_name ??
        current.products
          .flatMap((p) => p.branches)
          .find((b) => b.branch_id === row.branch_id)?.short_name;
      if (!shortName) return;

      const entry: BranchStock = {
        branch_id: row.branch_id,
        short_name: shortName,
        status: row.status,
        quantity_dozen: row.quantity_dozen,
        updated_at: row.updated_at,
      };
      const branches = product.branches.some(
        (b) => b.branch_id === row.branch_id,
      )
        ? product.branches.map((b) =>
            b.branch_id === row.branch_id ? entry : b,
          )
        : [...product.branches, entry];
      const updated: CatalogProduct = {
        ...product,
        branches,
        overall_status: getOverallStatus(branches),
        last_updated_at: getLastUpdatedAt(branches),
      };
      const products = [...current.products];
      products[idx] = updated;
      const next = { ...current, products };
      dataRef.current = next;
      setData(next);
      setNow(Date.now());
      handleTransitions([product], [updated], true);
      // Genel durum değişmese de bir şubenin durumu değiştiyse kart kısa yanıp sönsün
      // (ör. Merkez'de tükendi, Mahmutpaşa'da hâlâ var: Merkez etiketi kalkar).
      const before = product.branches.find((b) => b.branch_id === row.branch_id)?.status;
      if (before !== undefined && before !== row.status && product.overall_status === updated.overall_status) {
        pulse(setFlash, product.id, FLASH_MS);
      }
    },
    [handleTransitions, pulse],
  );

  const conn = useStockRealtime(
    `katalog-stok-${slug}`,
    applyStockRow,
    () => void refresh(),
  );

  // Yedek yenileme + tazelik etiketleri için saat
  useEffect(() => {
    const poll = setInterval(() => {
      if (document.visibilityState === "visible") void refresh();
    }, REFRESH_MS);
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") {
        setNow(Date.now());
        void refresh();
      }
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(poll);
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  // ---------------------------------------------------------------
  // Liste
  // ---------------------------------------------------------------
  const setQty = useCallback(
    (product: CatalogProduct, qty: number) => {
      orderListStore.set(slug, product.id, qty);
      if (qty === 1 && !listRef.current[product.id] && "vibrate" in navigator)
        navigator.vibrate?.(15);
    },
    [slug],
  );

  // ?ekle=<ürün> (gömülü katalogdan gelen "Listeye ekle")
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const addParam = params.get("ekle");
  useEffect(() => {
    if (embed || !addParam || !data) return;
    const p = data.products.find(
      (x) => x.id === addParam && x.overall_status !== "yok",
    );
    if (p) {
      if (!listRef.current[p.id]) orderListStore.set(slug, p.id, 1);
      toast.success(`${p.code} ${p.name} listenize eklendi.`);
    }
    router.replace(pathname, { scroll: false });
  }, [embed, addParam, data, slug, router, pathname]);

  // Gönderildi ekranı: WhatsApp'tan dönünce de görünsün
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(SENT_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- tarayıcı deposundan ilk okuma
      if (raw) setSent(JSON.parse(raw) as SentInfo);
    } catch {
      // yoksay
    }
  }, []);
  const onSent = useCallback((info: SentInfo) => {
    setSent(info);
    setSheetOpen(false);
    window.scrollTo({ top: 0 });
    try {
      sessionStorage.setItem(SENT_KEY, JSON.stringify(info));
    } catch {
      // yoksay
    }
  }, []);
  const dismissSent = () => {
    setSent(null);
    try {
      sessionStorage.removeItem(SENT_KEY);
    } catch {
      // yoksay
    }
  };

  // ---------------------------------------------------------------
  // Görünür ürünler
  // ---------------------------------------------------------------
  const products = useMemo(() => data?.products ?? [], [data]);
  const available = useMemo(
    () =>
      products.filter((p) => p.overall_status !== "yok" || leaving.has(p.id)),
    [products, leaving],
  );
  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of available)
      counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => a[0].localeCompare(b[0], "tr"));
  }, [available]);
  const activeCategory =
    category && categories.some(([c]) => c === category) ? category : null;

  const visible = useMemo(() => {
    const q = normalizeForSearch(query);
    return available.filter(
      (p) =>
        (!activeCategory || p.category === activeCategory) &&
        (!q || normalizeForSearch(`${p.code} ${p.name}`).includes(q)),
    );
  }, [available, activeCategory, query]);

  const lines = useMemo(
    () =>
      Object.entries(list)
        .map(([id, quantity]) => {
          const p = products.find((x) => x.id === id);
          return p && p.overall_status !== "yok"
            ? { product: p, quantity }
            : null;
        })
        .filter(
          (x): x is { product: CatalogProduct; quantity: number } => x !== null,
        ),
    [list, products],
  );
  const totals = estimateTotal(
    lines.map((l) => ({ ...l.product, quantity: l.quantity })),
  );

  // ---------------------------------------------------------------
  // Görünüm
  // ---------------------------------------------------------------
  if (!data) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
        <WifiOff className="size-10 text-muted-foreground" />
        <p className="text-lg font-semibold">
          {error ?? "Katalog yüklenemedi."}
        </p>
        <p className="text-sm text-muted-foreground">
          {error === GONE
            ? "Link değişmiş olabilir. Güncel linki toptancınızdan isteyin."
            : isSupabaseConfigured()
            ? "İnternet bağlantınızı kontrol edip tekrar deneyin."
            : "Toptancı kataloğu yayına aldığında bu sayfada görünecek."}
        </p>
        <Button
          className="h-12 px-6 text-base"
          onClick={() => void refresh(true)}
        >
          <RefreshCw className="size-4" />
          Tekrar dene
        </Button>
      </main>
    );
  }

  const { wholesaler } = data;

  return (
    <>
      {conn === "reconnecting" ? (
        <div
          className="sticky top-0 z-40 bg-status-az px-3 py-1.5 text-center text-xs font-semibold text-white"
          role="status"
        >
          Bağlantı yeniden kuruluyor…
        </div>
      ) : null}

      {embed ? null : (
        <header className="bg-primary px-4 pt-[calc(env(safe-area-inset-top)+1rem)] pb-4 text-primary-foreground">
          <div className="mx-auto max-w-6xl">
            <h1 className="text-2xl font-bold tracking-tight">
              {wholesaler.name}
            </h1>
            <p className="mt-1 flex items-center gap-2 text-sm text-white/85">
              <span className="relative flex size-2.5">
                {conn === "live" ? (
                  <span className="absolute inline-flex size-full animate-ping rounded-full bg-status-var opacity-60" />
                ) : null}
                <span
                  className={cn(
                    "relative inline-flex size-2.5 rounded-full",
                    conn === "reconnecting" ? "bg-status-az" : "bg-status-var",
                  )}
                />
              </span>
              Stok bilgisi mağazadan canlı güncellenir
            </p>
            <Link
              href="/isletme/gorsel"
              className="mt-2 inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white"
            >
              <Sparkles className="size-3.5" aria-hidden /> Yeni: görselden ürün bul (demo)
            </Link>
          </div>
        </header>
      )}

      <div className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto max-w-6xl px-3 pt-3">
          {embed ? (
            <p className="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
              <span
                className={cn(
                  "inline-block size-2 rounded-full",
                  conn === "reconnecting" ? "bg-status-az" : "bg-status-var",
                )}
              />
              Stok durumu mağazadan canlı güncellenir · {wholesaler.name}
            </p>
          ) : null}
          <label className="relative block">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Kod ya da ürün adı ara"
              className="h-12 w-full rounded-xl border bg-card pr-10 pl-10 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
              aria-label="Ürün ara"
            />
            {query ? (
              <button
                type="button"
                onClick={() => setQuery("")}
                className="absolute top-1/2 right-2 flex size-8 -translate-y-1/2 items-center justify-center rounded-full text-muted-foreground"
                aria-label="Aramayı temizle"
              >
                <X className="size-4" />
              </button>
            ) : null}
          </label>
          <div
            className="-mx-3 flex gap-2 overflow-x-auto px-3 py-3 [scrollbar-width:none]"
            role="tablist"
            aria-label="Kategoriler"
          >
            <CategoryChip
              active={!activeCategory}
              onClick={() => setCategory(null)}
              label="Tümü"
              count={available.length}
            />
            {categories.map(([c, n]) => (
              <CategoryChip
                key={c}
                active={activeCategory === c}
                onClick={() => setCategory(c)}
                label={c}
                count={n}
              />
            ))}
          </div>
        </div>
      </div>

      <main
        className={cn(
          "mx-auto w-full max-w-6xl flex-1 px-3 pt-3",
          lines.length ? "pb-40 sm:pb-28" : "pb-10",
        )}
      >
        {sent && !embed ? (
          <SentBanner sent={sent} onClose={dismissSent} />
        ) : null}

        {visible.length === 0 ? (
          <EmptyState
            emoji={available.length === 0 ? "🛍️" : "🔍"}
            title={available.length === 0 ? "Katalogda şu an stokta ürün yok." : "Aramanıza uygun ürün bulunamadı."}
            hint={available.length === 0 ? "Yeni ürünler rafa gelince burada görünür." : "Başka bir kelime ya da ürün kodu deneyin."}
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {visible.map((p) => (
              <ProductCard
                key={p.id}
                product={p}
                wholesaler={wholesaler}
                now={now}
                qty={list[p.id] ?? 0}
                leaving={leaving.has(p.id)}
                flash={flash.has(p.id)}
                onQty={setQty}
                onZoom={setZoom}
                addHref={embed ? addHref(slug, p.id) : undefined}
              />
            ))}
          </div>
        )}
      </main>

      {lines.length && !embed ? (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 px-3 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] shadow-[0_-4px_20px_rgba(0,0,0,0.08)] backdrop-blur">
          <div className="mx-auto flex max-w-6xl flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              className="min-w-0 flex-1 text-left"
            >
              <p className="truncate font-semibold">
                Listem: {lines.length} ürün · {totals.dozens} düzine
                <span className="font-normal text-muted-foreground">
                  {" "}
                  · tahmini {formatTL(totals.total)}
                  {totals.unpriced ? "+" : ""}
                </span>
              </p>
            </button>
            <Button
              className="h-12 w-full shrink-0 bg-[#1f8f4e] px-4 text-base text-white hover:bg-[#1a7a43] sm:w-auto"
              onClick={() => setSheetOpen(true)}
            >
              <MessageCircle className="size-5" />
              WhatsApp&apos;tan gönder
            </Button>
          </div>
        </div>
      ) : null}

      <OrderSheet
        open={sheetOpen && !embed}
        onOpenChange={setSheetOpen}
        slug={slug}
        wholesaler={wholesaler}
        lines={lines}
        onQty={setQty}
        onSent={onSent}
        onStale={() => void refresh(true)}
      />

      <Dialog open={zoom !== null} onOpenChange={(o) => !o && setZoom(null)}>
        <DialogContent className="max-w-[min(92vw,640px)] gap-3 p-3">
          {zoom ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- Supabase Storage görseli */}
              <img
                src={zoom.image_url ?? ""}
                alt={zoom.name}
                className="w-full rounded-lg bg-muted object-contain"
              />
              <DialogTitle className="px-1">
                <span className="block text-xs font-normal text-muted-foreground">
                  {zoom.code}
                </span>
                {zoom.name}
              </DialogTitle>
              {zoom.overall_status !== "yok" && embed ? (
                <a
                  href={addHref(slug, zoom.id)}
                  target="_blank"
                  rel="noopener"
                  className="flex h-12 items-center justify-center rounded-lg bg-primary text-base font-semibold text-primary-foreground"
                >
                  Listeye ekle
                </a>
              ) : zoom.overall_status !== "yok" ? (
                <Button
                  className="h-12 text-base"
                  onClick={() => {
                    setQty(zoom, (list[zoom.id] ?? 0) + 1);
                    setZoom(null);
                  }}
                >
                  {list[zoom.id]
                    ? `Bir düzine daha ekle (${list[zoom.id]})`
                    : "Listeye ekle"}
                </Button>
              ) : null}
            </>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}

const EMPTY_LIST: Record<string, number> = {};

function addHref(slug: string, productId: string) {
  return `/katalog/${slug}?ekle=${encodeURIComponent(productId)}`;
}

function CategoryChip({
  active,
  onClick,
  label,
  count,
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
}) {
  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      onClick={onClick}
      className={cn(
        "h-10 shrink-0 rounded-full border px-4 text-sm font-semibold transition",
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "bg-card text-foreground",
      )}
    >
      {label}{" "}
      <span className={active ? "text-white/70" : "text-muted-foreground"}>
        {count}
      </span>
    </button>
  );
}

function SentBanner({
  sent,
  onClose,
}: {
  sent: SentInfo;
  onClose: () => void;
}) {
  return (
    <section
      className="mb-4 rounded-2xl border border-status-var/40 bg-status-var/8 p-4"
      role="status"
    >
      <div className="flex items-start gap-3">
        <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-status-var" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold">
            {sent.code
              ? `Listeniz gönderildi · No: ${sent.code}`
              : "Listeniz WhatsApp'a aktarıldı"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            Toptancı stoğu teyit edince WhatsApp&apos;tan toplam tutarı ve
            IBAN&apos;ı iletecek.
            {sent.code
              ? ""
              : " (Liste sisteme kaydedilemedi; WhatsApp mesajı yeterli.)"}
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a
              href={sent.waUrl}
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#1f8f4e] px-4 font-semibold text-white"
            >
              <MessageCircle className="size-4" />
              WhatsApp&apos;ı tekrar aç
            </a>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex size-9 items-center justify-center rounded-full text-muted-foreground"
          aria-label="Kapat"
        >
          <X className="size-5" />
        </button>
      </div>
    </section>
  );
}
