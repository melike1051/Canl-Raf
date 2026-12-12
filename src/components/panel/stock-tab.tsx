"use client";

import { History, Loader2, RefreshCw, Search, SearchCheck } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchJson } from "@/lib/fetch-json";
import { normalizeForSearch } from "@/lib/format";
import { getFreshness, timeAgo, type FreshnessThresholds } from "@/lib/freshness";
import { REASON_LABEL, STATUS_LABEL, STOCK_FILTERS, matchesStockFilter, type StockFilter } from "@/lib/panel-logic";
import type { Movement, PanelBranch, PanelStock, StockCell, StockRowData } from "@/lib/panel-types";
import type { StockStatus } from "@/lib/stock";
import { useStockRealtime, type RealtimeStockRow } from "@/lib/use-stock-realtime";
import { cn } from "@/lib/utils";

import { Thumb } from "./panel-bits";
import { EmptyState } from "@/components/empty-state";

const FLASH_MS = 1_000;
const REFRESH_MS = 30_000;

const DOT: Record<StockStatus, string> = { var: "bg-status-var", az: "bg-status-az", yok: "bg-status-yok" };
const FRESH_TEXT = {
  fresh: "text-status-var",
  normal: "text-muted-foreground",
  warn: "text-status-az",
  stale: "font-semibold text-status-yok",
} as const;

type CellRef = { product: StockRowData; branch: PanelBranch; cell: StockCell | null };

export function StockTab() {
  const [data, setData] = useState<PanelStock | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [flash, setFlash] = useState<Set<string>>(() => new Set());
  const [editing, setEditing] = useState<CellRef | null>(null);
  const [history, setHistory] = useState<StockRowData | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const filterParam = params.get("filtre");
  const filter: StockFilter = STOCK_FILTERS.some((f) => f.key === filterParam) ? (filterParam as StockFilter) : "tumu";
  const setFilter = (f: StockFilter) => {
    const next = new URLSearchParams(params);
    if (f === "tumu") next.delete("filtre");
    else next.set("filtre", f);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  };

  const load = useCallback(async () => {
    try {
      setData(await fetchJson<PanelStock>("/api/panel/stock", { cache: "no-store" }));
      setError(null);
      setNow(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stok tablosu alınamadı.");
    }
  }, []);

  useEffect(() => {
    // İlk yükleme: veri dışarıdan (API) geliyor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void load();
    }, REFRESH_MS);
    const tick = setInterval(() => setNow(Date.now()), 30_000);
    return () => {
      clearInterval(timer);
      clearInterval(tick);
    };
  }, [load]);

  // Canlı güncelleme: değişen hücre 1 sn sarı yanıp söner.
  const flashTimers = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const onRow = useCallback((row: RealtimeStockRow) => {
    setData((d) => {
      if (!d) return d;
      const idx = d.products.findIndex((p) => p.id === row.product_id);
      if (idx === -1 || !d.branches.some((b) => b.id === row.branch_id)) return d;
      const product = d.products[idx];
      const { product_id: _p, ...cell } = row;
      void _p;
      const cells = product.cells.some((c) => c.branch_id === row.branch_id)
        ? product.cells.map((c) => (c.branch_id === row.branch_id ? cell : c))
        : [...product.cells, cell];
      const products = [...d.products];
      products[idx] = { ...product, cells };
      return { ...d, products };
    });
    const key = `${row.product_id}|${row.branch_id}`;
    setFlash((s) => new Set(s).add(key));
    clearTimeout(flashTimers.current.get(key));
    flashTimers.current.set(
      key,
      setTimeout(() => {
        setFlash((s) => {
          const n = new Set(s);
          n.delete(key);
          return n;
        });
      }, FLASH_MS),
    );
    setNow(Date.now());
  }, []);
  const conn = useStockRealtime("panel-stok", onRow, () => void load());

  const rows = useMemo(() => {
    if (!data) return [];
    const q = normalizeForSearch(query);
    return data.products.filter(
      (p) =>
        matchesStockFilter(p, filter, data.wholesaler, now) &&
        (!q || normalizeForSearch(`${p.code} ${p.name}`).includes(q)),
    );
  }, [data, filter, query, now]);

  const counts = useMemo(() => {
    const out: Record<string, number> = {};
    if (data) for (const f of STOCK_FILTERS) out[f.key] = data.products.filter((p) => matchesStockFilter(p, f.key, data.wholesaler, now)).length;
    return out;
  }, [data, now]);

  const pendingChecks = useMemo(
    () =>
      (data?.products ?? []).flatMap((p) =>
        p.cells
          .filter((c) => c.needs_check)
          .map((c) => ({ product: p, branch: data!.branches.find((b) => b.id === c.branch_id)!, cell: c }))
          .filter((x) => x.branch),
      ),
    [data],
  );

  if (!data) {
    if (error) {
      return (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
          <p className="font-medium">{error}</p>
          <Button variant="outline" className="h-12" onClick={() => void load()}>
            <RefreshCw className="size-4" />
            Tekrar dene
          </Button>
        </div>
      );
    }
    return (
      <div className="space-y-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-14 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {conn === "reconnecting" ? (
        <p className="rounded-lg bg-status-az px-3 py-1.5 text-center text-xs font-semibold text-white" role="status">
          Bağlantı yeniden kuruluyor…
        </p>
      ) : null}

      {pendingChecks.length ? <CheckBox items={pendingChecks} onDone={() => void load()} /> : null}

      <div className="space-y-3">
        <label className="relative block">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Kod ya da ürün adı ara"
            aria-label="Ürün ara"
            className="h-12 w-full rounded-xl border bg-card pr-3 pl-10 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
          />
        </label>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]" role="tablist" aria-label="Stok filtreleri">
          {STOCK_FILTERS.map((f) => (
            <button
              key={f.key}
              type="button"
              role="tab"
              aria-selected={filter === f.key}
              onClick={() => setFilter(f.key)}
              className={cn(
                "h-10 shrink-0 rounded-full border px-4 text-sm font-semibold",
                filter === f.key ? "border-primary bg-primary text-primary-foreground" : "bg-card",
              )}
            >
              {f.label} <span className={filter === f.key ? "text-white/70" : "text-muted-foreground"}>{counts[f.key]}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card">
        <table className="w-full table-fixed text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="w-[38%] px-3 py-2 font-semibold sm:w-[34%]">Ürün</th>
              {data.branches.map((b) => (
                <th key={b.id} className="px-2 py-2 font-semibold">
                  {b.short_name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((p) => (
              <tr key={p.id}>
                <td className="px-2 py-2 align-top sm:px-3">
                  <button
                    type="button"
                    onClick={() => setHistory(p)}
                    className="flex w-full items-center gap-2 text-left"
                    aria-label={`${p.code} stok geçmişi`}
                  >
                    <Thumb src={p.image_url} className="hidden size-10 sm:block" />
                    <span className="min-w-0">
                      <span className="block text-xs text-muted-foreground">{p.code}</span>
                      <span className="line-clamp-2 leading-tight font-medium">{p.name}</span>
                    </span>
                  </button>
                </td>
                {data.branches.map((b) => {
                  const cell = p.cells.find((c) => c.branch_id === b.id) ?? null;
                  return (
                    <td key={b.id} className="p-1 align-top">
                      <CellButton
                        cell={cell}
                        thresholds={data.wholesaler}
                        now={now}
                        flash={flash.has(`${p.id}|${b.id}`)}
                        onClick={() => setEditing({ product: p, branch: b, cell })}
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
        {rows.length === 0 ? <EmptyState emoji="✨" title="Bu filtrede ürün yok." className="py-8" /> : null}
      </div>
      <p className="text-xs text-muted-foreground">
        Hücreye dokunarak stoğu değiştirin; ürün adına dokunarak son hareketleri görün. Çalışanların güncellemeleri anında
        yansır.
      </p>

      <Sheet open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <SheetContent side="bottom" className="mx-auto w-full max-w-lg gap-0 rounded-t-3xl p-0">
          {editing ? (
            <CellEditor
              key={`${editing.product.id}|${editing.branch.id}`}
              target={editing}
              onSaved={() => {
                setEditing(null);
                void load();
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <Sheet open={history !== null} onOpenChange={(o) => !o && setHistory(null)}>
        <SheetContent side="right" className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md">
          {history ? <MovementList key={history.id} product={history} branches={data.branches} /> : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function CellButton({
  cell,
  thresholds,
  now,
  flash,
  onClick,
}: {
  cell: StockCell | null;
  thresholds: FreshnessThresholds;
  now: number;
  flash: boolean;
  onClick: () => void;
}) {
  const fresh = cell ? getFreshness(cell.updated_at, thresholds, now) : null;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "flex min-h-14 w-full flex-col items-start justify-center gap-0.5 rounded-lg px-2 py-1.5 text-left transition-colors duration-500 hover:bg-muted",
        flash && "bg-yellow-200 duration-0",
      )}
    >
      {cell ? (
        <>
          <span className="flex items-center gap-1.5 font-semibold">
            <span className={cn("size-2.5 rounded-full", DOT[cell.status])} />
            {STATUS_LABEL[cell.status]}
            {cell.quantity_dozen !== null && cell.status !== "yok" ? (
              <span className="font-normal text-muted-foreground">{cell.quantity_dozen} dz</span>
            ) : null}
            {cell.needs_check ? (
              <span className="rounded bg-status-az px-1 text-[10px] font-bold text-white" title="Rafta bulunamadı">
                ?
              </span>
            ) : null}
          </span>
          <span className="flex flex-wrap gap-x-1.5 text-[11px] leading-tight">
            {cell.location_code ? <span className="font-mono text-foreground/70">{cell.location_code}</span> : null}
            <span className={FRESH_TEXT[fresh!.level]}>{fresh!.ago === "az önce" ? "az önce" : fresh!.ago.replace(" önce", "")}</span>
          </span>
        </>
      ) : (
        <span className="text-xs text-muted-foreground">kayıt yok</span>
      )}
    </button>
  );
}

function CellEditor({ target, onSaved }: { target: CellRef; onSaved: () => void }) {
  const { product, branch, cell } = target;
  const [status, setStatus] = useState<StockStatus>(cell?.status ?? "var");
  const [quantity, setQuantity] = useState(cell?.quantity_dozen?.toString() ?? "");
  const [location, setLocation] = useState(cell?.location_code ?? "");
  const [busy, setBusy] = useState(false);

  async function save() {
    const q = quantity.trim() === "" ? null : Number(quantity);
    if (q !== null && (!Number.isInteger(q) || q < 0)) {
      toast.error("Miktar tam sayı olmalı.");
      return;
    }
    setBusy(true);
    try {
      await fetchJson("/api/stock", {
        method: "POST",
        json: {
          action: "set",
          product_id: product.id,
          branch_id: branch.id,
          status,
          quantity: q,
          location: location.trim(),
        },
      });
      toast.success(`${product.code} · ${branch.short_name}: ${STATUS_LABEL[status]}`);
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SheetHeader className="px-5 pt-5 pb-2">
        <SheetTitle>
          {product.code} · {branch.short_name}
        </SheetTitle>
        <SheetDescription>
          {product.name}
          {cell ? ` · son güncelleme ${timeAgo(cell.updated_at)}${cell.updated_by_name ? ` (${cell.updated_by_name})` : ""}` : ""}
        </SheetDescription>
      </SheetHeader>
      <div className="space-y-4 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        <div className="grid grid-cols-3 gap-2">
          {(["var", "az", "yok"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatus(s)}
              aria-pressed={status === s}
              className={cn(
                "flex h-14 items-center justify-center gap-2 rounded-xl border-2 text-base font-bold transition",
                status === s ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card",
              )}
            >
              <span className={cn("size-3 rounded-full", DOT[s])} />
              {STATUS_LABEL[s]}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-sm font-medium">
            Miktar (düzine)
            <Input
              value={status === "yok" ? "0" : quantity}
              disabled={status === "yok"}
              onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ""))}
              inputMode="numeric"
              placeholder="bilinmiyor"
              className="mt-1 h-12 text-base"
            />
          </label>
          <label className="text-sm font-medium">
            Raf adresi
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value.toUpperCase())}
              maxLength={20}
              placeholder="A-03-2"
              className="mt-1 h-12 font-mono text-base"
            />
          </label>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">Miktar ve raf isteğe bağlıdır; boş miktar &quot;bilinmiyor&quot; demektir.</p>
        <Button className="h-14 w-full text-lg" disabled={busy} onClick={() => void save()}>
          {busy ? <Loader2 className="size-5 animate-spin" /> : null}
          Kaydet
        </Button>
      </div>
    </>
  );
}

function CheckBox({
  items,
  onDone,
}: {
  items: { product: StockRowData; branch: PanelBranch; cell: StockCell }[];
  onDone: () => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  async function act(key: string, action: "found" | "soldout", productId: string, branchId: string, done: string) {
    setBusy(key);
    try {
      await fetchJson("/api/stock", { method: "POST", json: { action, product_id: productId, branch_id: branchId } });
      toast.success(done);
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Kaydedilemedi.");
    } finally {
      setBusy(null);
    }
  }
  return (
    <section className="rounded-2xl border border-status-az/50 bg-status-az/5 p-4">
      <h2 className="flex items-center gap-2 font-semibold">
        <SearchCheck className="size-5 text-status-az" />
        Kontrol bekleyenler ({items.length})
      </h2>
      <p className="text-sm text-muted-foreground">Çalışanların rafta bulamadığı ürünler. Bakıp sonucu işaretleyin.</p>
      <ul className="mt-3 divide-y">
        {items.map(({ product, branch, cell }) => {
          const key = `${product.id}|${branch.id}`;
          return (
            <li key={key} className="flex flex-wrap items-center gap-x-3 gap-y-2 py-2">
              <Thumb src={product.image_url} className="size-10" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">
                  {product.code} {product.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {branch.short_name}
                  {cell.location_code ? ` · raf ${cell.location_code}` : ""} · rafta bulunamadı
                </p>
              </div>
              <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto">
                <Button
                  className="h-11 bg-status-var text-white hover:bg-status-var/90"
                  disabled={busy !== null}
                  onClick={() => void act(key, "found", product.id, branch.id, `${product.code} ${branch.short_name}: bulundu, var.`)}
                >
                  Buldum, var
                </Button>
                <Button
                  variant="outline"
                  className="h-11 border-status-yok/40 text-status-yok"
                  disabled={busy !== null}
                  onClick={() => void act(key, "soldout", product.id, branch.id, `${product.code} ${branch.short_name}: tükendi.`)}
                >
                  Tükendi
                </Button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function MovementList({ product, branches }: { product: StockRowData; branches: PanelBranch[] }) {
  const [list, setList] = useState<Movement[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    fetchJson<{ movements: Movement[] }>(`/api/panel/movements?product=${product.id}`)
      .then((r) => setList(r.movements))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Hareketler alınamadı."));
  }, [product.id]);

  const nameOf = (id: string) => branches.find((b) => b.id === id)?.short_name ?? "Şube";
  const st = (s: StockStatus | null) => (s ? s : "—");

  return (
    <>
      <SheetHeader className="border-b px-5 pt-5 pb-3">
        <SheetTitle className="flex items-center gap-2">
          <History className="size-5" />
          {product.code} · son hareketler
        </SheetTitle>
        <SheetDescription>{product.name}</SheetDescription>
      </SheetHeader>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
        {error ? <p className="text-destructive">{error}</p> : null}
        {!list && !error ? (
          <div className="space-y-2">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </div>
        ) : null}
        {list && list.length === 0 ? <p className="text-muted-foreground">Kayıtlı hareket yok.</p> : null}
        <ol className="space-y-2">
          {list?.map((m) => (
            <li key={m.id} className="rounded-xl border bg-card p-3 text-sm">
              <p className="font-medium">
                {m.actor_name ?? "Sistem"} · {nameOf(m.branch_id)} ·{" "}
                {m.prev_status === m.new_status ? st(m.new_status) : `${st(m.prev_status)} → ${st(m.new_status)}`}
                {m.new_quantity !== null && m.new_quantity !== m.prev_quantity ? ` (${m.new_quantity} dz)` : ""}
              </p>
              <p className="text-xs text-muted-foreground">
                {REASON_LABEL[m.reason]}
                {m.order_code ? ` · sipariş ${m.order_code}` : ""} · {timeAgo(m.created_at)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}

