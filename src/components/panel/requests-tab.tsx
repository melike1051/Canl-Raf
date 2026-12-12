"use client";

import { CheckCircle2, ChevronRight, Loader2 } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { fetchJson } from "@/lib/fetch-json";
import { formatTL } from "@/lib/format";
import { timeAgo } from "@/lib/freshness";
import { branchHint, orderTotals, quantityWarning } from "@/lib/panel-logic";
import type { PanelBranch, PanelOrder, PanelOverview } from "@/lib/panel-types";
import { cn } from "@/lib/utils";

import { MessageComposer, OverviewGate, Thumb, formatPhone, type Overview } from "./panel-bits";
import { EmptyState } from "@/components/empty-state";

const NONE = "none";

export function RequestsTab({ overview }: { overview: Overview }) {
  const [openId, setOpenId] = useState<string | null>(null);
  // Onaydan sonra sipariş "talep" listesinden çıkar; sheet açık kalsın diye kopyasını tut.
  const [confirmed, setConfirmed] = useState<{ order: PanelOrder; message: string } | null>(null);

  const data = overview.data;
  const requests = useMemo(() => (data?.orders ?? []).filter((o) => o.status === "talep"), [data]);
  const open = requests.find((o) => o.id === openId) ?? (confirmed?.order.id === openId ? confirmed.order : null);

  if (!data) return <OverviewGate overview={overview} />;

  return (
    <>
      {requests.length === 0 ? (
        <EmptyState
          emoji="📭"
          title="Bekleyen talep yok."
          hint="Müşteri katalogdan liste gönderince burada 3 saniye içinde görünür."
        />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {requests.map((o) => {
            const t = orderTotals(o.items);
            return (
              <li key={o.id}>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmed(null);
                    setOpenId(o.id);
                  }}
                  className="flex w-full items-center gap-3 rounded-2xl border bg-card p-4 text-left shadow-sm transition hover:border-primary/40 active:scale-[0.99]"
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 text-xs text-muted-foreground">
                      <span className="rounded bg-gold/20 px-1.5 py-0.5 font-mono font-bold text-[#7a5d00]">{o.public_code}</span>
                      {timeAgo(o.created_at)}
                    </p>
                    <p className="mt-1 truncate text-lg font-semibold">{o.customer_name}</p>
                    <p className="text-sm text-muted-foreground">
                      {t.count} ürün · {t.dozens} düzine · tahmini {formatTL(t.total)}
                    </p>
                  </div>
                  <ChevronRight className="size-5 text-muted-foreground" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <Sheet open={open !== null} onOpenChange={(o) => !o && setOpenId(null)}>
        <SheetContent side="right" className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
          {open ? (
            <RequestDetail
              key={open.id}
              order={open}
              data={data}
              confirmed={confirmed?.order.id === open.id ? confirmed : null}
              onConfirmed={(result) => {
                setConfirmed(result);
                void overview.reload();
              }}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </>
  );
}

function RequestDetail({
  order,
  data,
  confirmed,
  onConfirmed,
}: {
  order: PanelOrder;
  data: PanelOverview;
  confirmed: { order: PanelOrder; message: string } | null;
  onConfirmed: (r: { order: PanelOrder; message: string }) => void;
}) {
  const { branches, wholesaler } = data;
  const [choices, setChoices] = useState<Record<string, string>>(() =>
    Object.fromEntries(order.items.map((i) => [i.id, i.suggested_branch_id ?? NONE])),
  );
  const [busy, setBusy] = useState(false);

  const preview = order.items.map((i) => ({
    ...i,
    status: choices[i.id] === NONE ? ("temin_edilemez" as const) : i.status,
  }));
  const t = orderTotals(preview);
  const unavailable = preview.filter((i) => i.status === "temin_edilemez").length;
  const perBranch = branches
    .map((b) => ({ b, n: Object.values(choices).filter((c) => c === b.id).length }))
    .filter((x) => x.n > 0);

  async function confirm() {
    setBusy(true);
    try {
      const res = await fetchJson<{ order: PanelOrder; message: string }>(`/api/panel/orders/${order.id}/confirm`, {
        method: "POST",
        json: {
          items: order.items.map((i) => ({ item_id: i.id, branch_id: choices[i.id] === NONE ? null : choices[i.id] })),
        },
      });
      toast.success(`${order.public_code} onaylandı. Şube görevleri oluşturuldu.`);
      onConfirmed(res);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Onaylanamadı.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col">
      <SheetHeader className="border-b px-5 pt-5 pb-3">
        <SheetTitle className="flex items-center gap-2 text-xl">
          <span className="rounded bg-gold/20 px-1.5 py-0.5 font-mono text-base text-[#7a5d00]">{order.public_code}</span>
          {order.customer_name}
        </SheetTitle>
        <SheetDescription>
          {formatPhone(order.customer_phone)} · {timeAgo(order.created_at)}
        </SheetDescription>
      </SheetHeader>

      {confirmed ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <p className="mb-4 flex items-center gap-2 rounded-xl bg-status-var/10 p-3 font-semibold text-status-var">
            <CheckCircle2 className="size-5" />
            Onaylandı · şubelere iş düştü
          </p>
          <MessageComposer phone={confirmed.order.customer_phone} initial={confirmed.message} />
        </div>
      ) : (
        <>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-3">
            {order.note ? (
              <p className="mb-3 rounded-xl bg-accent p-3 text-sm">
                <span className="font-semibold">Müşteri notu:</span> {order.note}
              </p>
            ) : null}
            <ul className="divide-y">
              {order.items.map((item) => (
                <ItemRow
                  key={item.id}
                  item={item}
                  branches={branches}
                  value={choices[item.id]}
                  onChange={(v) => setChoices((c) => ({ ...c, [item.id]: v }))}
                  hint={branchHint(item, choices[item.id] === NONE ? null : choices[item.id], branches, wholesaler)}
                />
              ))}
            </ul>
          </div>
          <div className="space-y-2 border-t px-5 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
            <p className="text-sm">
              <span className="font-semibold">
                {t.count} ürün · {t.dozens} düzine · tahmini {formatTL(t.total)}
              </span>
              {unavailable ? <span className="text-status-yok"> · {unavailable} temin edilemez</span> : null}
            </p>
            {perBranch.length ? (
              <p className="text-xs text-muted-foreground">
                Görev düşecek şubeler: {perBranch.map((x) => `${x.b.short_name} (${x.n})`).join(" · ")}
              </p>
            ) : null}
            <Button className="h-14 w-full text-lg" disabled={busy} onClick={() => void confirm()}>
              {busy ? <Loader2 className="size-5 animate-spin" /> : <CheckCircle2 className="size-5" />}
              Onayla
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function ItemRow({
  item,
  branches,
  value,
  onChange,
  hint,
}: {
  item: PanelOrder["items"][number];
  branches: PanelBranch[];
  value: string;
  onChange: (v: string) => void;
  hint: ReturnType<typeof branchHint>;
}) {
  const qty = quantityWarning(item, value === NONE ? null : value, branches);
  return (
    <li className="flex gap-3 py-3">
      <Thumb src={item.image_url} className="size-16" />
      <div className="min-w-0 flex-1 space-y-1.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs text-muted-foreground">{item.code}</p>
            <p className="line-clamp-2 leading-snug font-semibold">{item.name}</p>
          </div>
          <p className="shrink-0 text-right text-sm font-bold">
            {item.quantity_dozen} <span className="font-normal text-muted-foreground">düzine</span>
          </p>
        </div>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`${item.code} için şube`}
          className={cn(
            "h-11 w-full rounded-lg border bg-background px-2 text-sm font-medium",
            value === NONE && "border-status-yok/50 text-status-yok",
          )}
        >
          {branches.map((b) => {
            const cell = item.stocks.find((s) => s.branch_id === b.id);
            const st = cell ? (cell.status === "var" ? "var" : cell.status === "az" ? "az" : "yok") : "kayıt yok";
            return (
              <option key={b.id} value={b.id}>
                {b.short_name} — {st}
                {b.id === item.suggested_branch_id ? " (önerilen)" : ""}
              </option>
            );
          })}
          <option value={NONE}>Temin edilemez</option>
        </select>
        <p
          className={cn(
            "text-xs",
            hint.tone === "ok" && "text-status-var",
            hint.tone === "warn" && "text-status-az",
            hint.tone === "bad" && "font-semibold text-status-yok",
          )}
        >
          {hint.text}
        </p>
        {qty ? (
          <p className={cn("text-xs", qty.short ? "font-semibold text-status-az" : "text-muted-foreground")}>
            {qty.text}
            {qty.short ? ` · istenen ${item.quantity_dozen} düzineden az!` : ""}
          </p>
        ) : null}
      </div>
    </li>
  );
}
