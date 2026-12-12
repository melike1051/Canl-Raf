"use client";

import { ChevronDown, Loader2, RefreshCw, Search } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchJson } from "@/lib/fetch-json";
import { normalizeForSearch } from "@/lib/format";
import { getFreshness, timeAgo } from "@/lib/freshness";
import type { StaffMember, StaffStock, StaffStockItem } from "@/lib/staff-types";
import type { StockStatus } from "@/lib/stock";
import { useStockRealtime, type RealtimeStockRow } from "@/lib/use-stock-realtime";
import { cn } from "@/lib/utils";
import { EmptyState } from "@/components/empty-state";

const CHOICES: { status: StockStatus; label: string; className: string }[] = [
  { status: "var", label: "🟢 Var", className: "border-status-var bg-status-var/10" },
  { status: "az", label: "🟡 Az", className: "border-status-az bg-status-az/15" },
  { status: "yok", label: "🔴 Tükendi", className: "border-status-yok bg-status-yok/10" },
];
const BADGE: Record<StockStatus, string> = {
  var: "bg-status-var text-white",
  az: "bg-status-az text-white",
  yok: "bg-status-yok text-white",
};
const LABEL: Record<StockStatus, string> = { var: "Var", az: "Az", yok: "Tükendi" };

export function StaffStockView({ me }: { me: StaffMember }) {
  const [data, setData] = useState<StaffStock | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      setData(await fetchJson<StaffStock>(`/api/staff/stock?staff=${me.id}`, { cache: "no-store" }));
      setError(null);
      setNow(Date.now());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Stok alınamadı.");
    }
  }, [me.id]);

  useEffect(() => {
    // İlk yükleme: veri dışarıdan (API) geliyor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  // Başkasının (patron ya da diğer çalışan) güncellemesi anında yansır.
  const onRow = useCallback(
    (row: RealtimeStockRow) => {
      if (row.branch_id !== me.branch_id) return;
      setData((d) =>
        d
          ? {
              ...d,
              products: d.products.map((p) =>
                p.id === row.product_id
                  ? {
                      ...p,
                      cell: {
                        branch_id: row.branch_id,
                        status: row.status,
                        quantity_dozen: row.quantity_dozen,
                        location_code: row.location_code,
                        needs_check: row.needs_check,
                        updated_at: row.updated_at,
                        updated_by_name: row.updated_by_name,
                      },
                    }
                  : p,
              ),
            }
          : d,
      );
      setNow(Date.now());
    },
    [me.branch_id],
  );
  useStockRealtime(`calisan-stok-${me.branch_id}`, onRow, () => void load());

  const list = useMemo(() => {
    const q = normalizeForSearch(query);
    return (data?.products ?? [])
      .filter((p) => !q || normalizeForSearch(`${p.code} ${p.name} ${p.cell?.location_code ?? ""}`).includes(q))
      .sort((a, b) => Number(!!b.cell?.needs_check) - Number(!!a.cell?.needs_check));
  }, [data, query]);
  const open = data?.products.find((p) => p.id === openId) ?? null;

  if (!data) {
    return error ? (
      <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
        <p className="font-medium">{error}</p>
        <Button variant="outline" className="mt-3 h-14 w-full text-base" onClick={() => void load()}>
          <RefreshCw className="size-5" />
          Tekrar dene
        </Button>
      </div>
    ) : (
      <div className="grid grid-cols-2 gap-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="aspect-[3/4] rounded-2xl" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <label className="relative block">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-5 -translate-y-1/2 text-muted-foreground" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Kod, ad ya da raf ara"
          aria-label="Ürün ara"
          className="h-14 w-full rounded-xl border bg-card pr-3 pl-10 text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
        />
      </label>

      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {list.map((p) => {
          const fresh = p.cell ? getFreshness(p.cell.updated_at, data.thresholds, now) : null;
          return (
            <li key={p.id}>
              <button
                type="button"
                onClick={() => setOpenId(p.id)}
                className={cn(
                  "flex w-full flex-col overflow-hidden rounded-2xl border-2 bg-card text-left transition active:scale-[0.98]",
                  p.cell?.needs_check && "border-status-az ring-2 ring-status-az/40",
                )}
              >
                <span className="relative block aspect-square bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element -- Supabase Storage görseli */}
                  <img src={p.image_url ?? ""} alt="" loading="lazy" className="size-full object-cover" />
                  {p.cell ? (
                    <span className={cn("absolute top-2 left-2 rounded-full px-2 py-0.5 text-xs font-bold", BADGE[p.cell.status])}>
                      {LABEL[p.cell.status]}
                    </span>
                  ) : null}
                  {p.cell?.needs_check ? (
                    <span className="absolute inset-x-0 bottom-0 bg-status-az py-1 text-center text-xs font-bold text-white">
                      Kontrol bekliyor
                    </span>
                  ) : null}
                </span>
                <span className="block p-2">
                  <span className="flex items-baseline justify-between gap-1">
                    <span className="text-xs text-muted-foreground">{p.code}</span>
                    {p.cell?.location_code ? <span className="font-mono text-sm font-bold">{p.cell.location_code}</span> : null}
                  </span>
                  <span className="line-clamp-2 block text-sm leading-tight font-semibold">{p.name}</span>
                  {fresh ? <span className="mt-0.5 block text-[11px] text-muted-foreground">{fresh.ago}</span> : null}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      {list.length === 0 ? <EmptyState emoji="🔍" title="Ürün bulunamadı." hint="Kodu ya da raf adresini kontrol edin." /> : null}

      <Sheet open={open !== null} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent side="bottom" className="mx-auto max-h-[90dvh] w-full max-w-xl gap-0 overflow-y-auto rounded-t-3xl p-0">
          {open ? (
            <StockEditor
              key={open.id}
              me={me}
              product={open}
              onSaved={() => {
                setOpenId(null);
                void load();
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function StockEditor({ me, product, onSaved }: { me: StaffMember; product: StaffStockItem; onSaved: () => void }) {
  const cell = product.cell;
  const [busy, setBusy] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const [quantity, setQuantity] = useState(cell?.quantity_dozen?.toString() ?? "");
  const [location, setLocation] = useState(cell?.location_code ?? "");

  async function save(key: string, json: Record<string, unknown>, done: string) {
    setBusy(key);
    try {
      await fetchJson("/api/stock", {
        method: "POST",
        json: { staff_id: me.id, product_id: product.id, branch_id: me.branch_id, ...json },
      });
      if ("vibrate" in navigator) navigator.vibrate?.(30);
      toast.success(done);
      onSaved();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Kaydedilemedi.");
    } finally {
      setBusy(null);
    }
  }

  // Tek dokunuş: durum kaydedilir. Ayrıntı alanları açıksa onlar da gider.
  function setStatus(status: StockStatus) {
    const q = quantity.trim() === "" ? null : Number(quantity);
    void save(
      status,
      {
        action: "set",
        status,
        ...(details ? { quantity: q, location: location.trim() } : { quantity: status === "yok" ? 0 : (cell?.quantity_dozen ?? null) }),
      },
      `${product.code}: ${LABEL[status]}`,
    );
  }

  return (
    <>
      <SheetHeader className="px-5 pt-5 pb-2">
        <div className="flex gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- Supabase Storage görseli */}
          <img src={product.image_url ?? ""} alt="" className="size-20 shrink-0 rounded-xl bg-muted object-cover" />
          <div className="min-w-0">
            <SheetTitle className="text-lg leading-snug">
              {product.code} {product.name}
            </SheetTitle>
            <SheetDescription>
              {me.branch_name}
              {cell ? ` · şu an ${LABEL[cell.status].toLowerCase()} · ${timeAgo(cell.updated_at)}` : " · kayıt yok"}
              {cell?.updated_by_name ? ` (${cell.updated_by_name})` : ""}
            </SheetDescription>
            {product.others.length ? (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {product.others.map((o) => `${o.short_name}: ${LABEL[o.status].toLowerCase()}`).join(" · ")}
              </p>
            ) : null}
          </div>
        </div>
      </SheetHeader>

      <div className="space-y-3 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        {cell?.needs_check ? (
          <div className="space-y-2 rounded-2xl border-2 border-status-az bg-status-az/10 p-3">
            <p className="font-semibold">Rafta bulunamadı, kontrol bekliyor.</p>
            <div className="grid grid-cols-2 gap-2">
              <Button
                className="h-14 bg-status-var text-base font-bold text-white hover:bg-status-var/90"
                disabled={busy !== null}
                onClick={() => void save("found", { action: "found" }, `${product.code}: bulundu, var.`)}
              >
                {busy === "found" ? <Loader2 className="size-5 animate-spin" /> : null}
                Buldum, var
              </Button>
              <Button
                variant="outline"
                className="h-14 border-2 border-status-yok text-base font-bold text-status-yok"
                disabled={busy !== null}
                onClick={() => void save("soldout", { action: "soldout" }, `${product.code}: tükendi.`)}
              >
                Tükendi
              </Button>
            </div>
          </div>
        ) : null}

        <div className="grid grid-cols-3 gap-2">
          {CHOICES.map((c) => (
            <button
              key={c.status}
              type="button"
              disabled={busy !== null}
              onClick={() => setStatus(c.status)}
              aria-pressed={cell?.status === c.status}
              className={cn(
                "flex h-20 flex-col items-center justify-center rounded-2xl border-2 text-lg font-bold transition active:scale-95",
                c.className,
                cell?.status === c.status && "ring-4 ring-primary/30",
              )}
            >
              {busy === c.status ? <Loader2 className="size-6 animate-spin" /> : c.label}
            </button>
          ))}
        </div>
        <p className="text-center text-xs text-muted-foreground">Bir duruma dokunmak kaydeder.</p>

        <button
          type="button"
          onClick={() => setDetails((d) => !d)}
          aria-expanded={details}
          className="flex h-12 w-full items-center justify-between rounded-xl border px-4 font-semibold"
        >
          Miktar ve raf adresi (isteğe bağlı)
          <ChevronDown className={cn("size-5 transition", details && "rotate-180")} />
        </button>
        {details ? (
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm font-medium">
              Miktar (düzine)
              <Input
                value={quantity}
                onChange={(e) => setQuantity(e.target.value.replace(/\D/g, ""))}
                inputMode="numeric"
                placeholder="bilinmiyor"
                className="mt-1 h-14 text-lg"
              />
            </label>
            <label className="text-sm font-medium">
              Raf adresi
              <Input
                value={location}
                onChange={(e) => setLocation(e.target.value.toUpperCase())}
                maxLength={20}
                placeholder="A-03-2"
                className="mt-1 h-14 font-mono text-lg"
              />
            </label>
            <p className="col-span-2 text-xs text-muted-foreground">
              Alanları doldurup yukarıdan durumu seçin; ikisi birlikte kaydedilir.
            </p>
          </div>
        ) : null}
      </div>
    </>
  );
}
