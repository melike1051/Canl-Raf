"use client";

import { AlertOctagon, CheckCheck, ChevronDown, Loader2, MessageCircle, PackageCheck } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { fetchJson } from "@/lib/fetch-json";
import { formatTL } from "@/lib/format";
import { timeAgo } from "@/lib/freshness";
import { ablative, itemProblem, locative, orderTotals } from "@/lib/panel-logic";
import type { PanelBranch, PanelOrder } from "@/lib/panel-types";
import { cn } from "@/lib/utils";

import { MessageComposer, OrderStatusBadge, OverviewGate, Thumb, formatPhone, type Overview } from "./panel-bits";
import { EmptyState } from "@/components/empty-state";

const GROUPS: { key: string; label: string; statuses: PanelOrder["status"][] }[] = [
  { key: "hazir", label: "Hazır · teslim bekliyor", statuses: ["hazir"] },
  { key: "aktif", label: "Hazırlanıyor", statuses: ["onaylandi", "hazirlaniyor"] },
  { key: "teslim", label: "Teslim edilenler", statuses: ["teslim"] },
];

export function OrdersTab({ overview }: { overview: Overview }) {
  const [message, setMessage] = useState<{ order: PanelOrder; text: string } | null>(null);
  const data = overview.data;
  const orders = useMemo(() => (data?.orders ?? []).filter((o) => o.status !== "talep"), [data]);

  if (!data) return <OverviewGate overview={overview} />;

  async function openMessage(order: PanelOrder) {
    try {
      const res = await fetchJson<{ message: string }>(`/api/panel/orders/${order.id}/message`);
      setMessage({ order, text: res.message });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Mesaj hazırlanamadı.");
    }
  }

  if (orders.length === 0) {
    return (
      <EmptyState
        emoji="📦"
        title="Henüz onaylanmış sipariş yok."
        hint="Talepler sekmesinden bir talebi onaylayınca burada görünür."
      />
    );
  }

  return (
    <div className="space-y-6">
      {GROUPS.map((g) => {
        // Tükendi bildirimi olan siparişler en üstte.
        const list = orders
          .filter((o) => g.statuses.includes(o.status))
          .map((o) => ({ o, p: o.items.some((i) => itemProblem(o, i, data.branches)) }))
          .sort((a, b) => Number(b.p) - Number(a.p))
          .map((x) => x.o);
        if (!list.length) return null;
        return (
          <section key={g.key}>
            <h2 className="mb-2 text-sm font-semibold tracking-wide text-muted-foreground uppercase">
              {g.label} <span className="font-normal">({list.length})</span>
            </h2>
            <ul className="grid gap-3 lg:grid-cols-2">
              {list.map((o) => (
                <OrderCard
                  key={o.id}
                  order={o}
                  branches={data.branches}
                  collapsed={o.status === "teslim"}
                  onChanged={() => void overview.reload()}
                  onMessage={() => void openMessage(o)}
                />
              ))}
            </ul>
          </section>
        );
      })}

      <Sheet open={message !== null} onOpenChange={(o) => !o && setMessage(null)}>
        <SheetContent side="right" className="gap-0 p-0 data-[side=right]:w-full data-[side=right]:sm:max-w-xl">
          {message ? (
            <>
              <SheetHeader className="border-b px-5 pt-5 pb-3">
                <SheetTitle>
                  {message.order.public_code} · {message.order.customer_name}
                </SheetTitle>
              </SheetHeader>
              <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
                <MessageComposer key={message.order.id} phone={message.order.customer_phone} initial={message.text} />
              </div>
            </>
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

const TASK_ICON = { bekliyor: "•", hazirlaniyor: "⏳", hazir: "✓" } as const;
const TASK_LABEL = { bekliyor: "bekliyor", hazirlaniyor: "hazırlanıyor", hazir: "hazır" } as const;

function OrderCard({
  order,
  branches,
  collapsed,
  onChanged,
  onMessage,
}: {
  order: PanelOrder;
  branches: PanelBranch[];
  collapsed: boolean;
  onChanged: () => void;
  onMessage: () => void;
}) {
  const [expanded, setExpanded] = useState(!collapsed);
  const [busy, setBusy] = useState<string | null>(null);
  const nameOf = (id: string | null) => branches.find((b) => b.id === id)?.short_name ?? "—";
  const t = orderTotals(order.items);
  const problems = order.items
    .map((i) => ({ item: i, problem: itemProblem(order, i, branches) }))
    .filter((x) => x.problem !== null);

  async function act(key: string, url: string, json?: unknown, done?: string) {
    setBusy(key);
    try {
      await fetchJson(url, { method: "POST", json: json ?? {} });
      if (done) toast.success(done);
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "İşlem yapılamadı.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <li
      className={cn(
        "rounded-2xl border bg-card shadow-sm",
        problems.length > 0 && "border-status-yok/50 ring-1 ring-status-yok/20",
        order.status === "hazir" && "border-status-var/50",
      )}
    >
      <div className="flex items-start gap-3 p-4">
        <div className="min-w-0 flex-1">
          <p className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            <span className="font-mono font-bold text-foreground">{order.public_code}</span>
            <OrderStatusBadge status={order.status} />
            <span>
              {order.status === "teslim" && order.delivered_at
                ? `teslim ${timeAgo(order.delivered_at)}`
                : order.confirmed_at
                  ? `onay ${timeAgo(order.confirmed_at)}`
                  : timeAgo(order.created_at)}
            </span>
          </p>
          <p className="mt-1 truncate text-lg font-semibold">{order.customer_name}</p>
          <p className="text-sm text-muted-foreground">
            {t.count} ürün · {t.dozens} düzine · tahmini {formatTL(t.total)} · {formatPhone(order.customer_phone)}
          </p>
          {order.tasks.length ? (
            <p className="mt-2 flex flex-wrap gap-1.5">
              {order.tasks.map((task) => (
                <span
                  key={task.branch_id}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs font-semibold",
                    task.status === "hazir" && "bg-status-var/15 text-status-var",
                    task.status === "hazirlaniyor" && "bg-status-az/15 text-[#9a5a00]",
                    task.status === "bekliyor" && "bg-muted text-muted-foreground",
                  )}
                >
                  {nameOf(task.branch_id)} {TASK_ICON[task.status]} {TASK_LABEL[task.status]}
                </span>
              ))}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted"
          aria-label={expanded ? "Kalemleri gizle" : "Kalemleri göster"}
          aria-expanded={expanded}
        >
          <ChevronDown className={cn("size-5 transition", expanded && "rotate-180")} />
        </button>
      </div>

      {problems.map(({ item, problem }) => (
        <div key={item.id} className="mx-4 mb-3 rounded-xl border border-status-yok/40 bg-status-yok/5 p-3" role="alert">
          <p className="flex items-start gap-2 text-sm font-semibold text-status-yok">
            <AlertOctagon className="mt-0.5 size-4 shrink-0" />
            {problem!.text}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {problem!.alternatives.map((alt) => (
              <Button
                key={alt.branch_id}
                className="h-11"
                disabled={busy !== null}
                onClick={() =>
                  void act(
                    `re-${item.id}`,
                    `/api/panel/items/${item.id}/reassign`,
                    { branch_id: alt.branch_id },
                    `${item.code} artık ${alt.short_name} şubesinden karşılanacak.`,
                  )
                }
              >
                {busy === `re-${item.id}` ? <Loader2 className="size-4 animate-spin" /> : null}
                {ablative(alt.short_name)} karşıla
              </Button>
            ))}
            <Button
              variant="outline"
              className="h-11 border-status-yok/40 text-status-yok"
              disabled={busy !== null}
              onClick={() =>
                void act(`un-${item.id}`, `/api/panel/items/${item.id}/unavailable`, undefined, `${item.code} temin edilemez olarak işaretlendi.`)
              }
            >
              Temin edilemez
            </Button>
          </div>
        </div>
      ))}

      {expanded ? (
        <ul className="divide-y border-t px-4">
          {order.items.map((i) => (
            <li key={i.id} className={cn("flex items-center gap-3 py-2", i.status === "temin_edilemez" && "opacity-50")}>
              <Thumb src={i.image_url} className="size-10" />
              <div className="min-w-0 flex-1">
                <p className={cn("truncate text-sm font-medium", i.status === "temin_edilemez" && "line-through")}>
                  {i.code} {i.name}
                </p>
                <p className="text-xs text-muted-foreground">
                  {i.quantity_dozen} düzine
                  {i.status === "temin_edilemez"
                    ? " · temin edilemez"
                    : i.status === "toplandi"
                      ? ` · ${locative(nameOf(i.assigned_branch_id))} toplandı`
                      : ` · ${locative(nameOf(i.assigned_branch_id))} toplanacak`}
                </p>
              </div>
              {i.status === "toplandi" ? (
                <span className="flex items-center gap-1 text-xs font-semibold text-status-var">
                  <CheckCheck className="size-4" />
                  {i.picked_by_name ?? "Toplandı"}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-wrap gap-2 border-t p-3">
        <Button variant="outline" className="h-11" onClick={onMessage}>
          <MessageCircle className="size-4" />
          Müşteriye mesaj
        </Button>
        {order.status === "hazir" ? (
          <Button
            className="h-11 flex-1 bg-status-var text-white hover:bg-status-var/90"
            disabled={busy !== null}
            onClick={() =>
              void act("deliver", `/api/panel/orders/${order.id}/deliver`, undefined, `${order.public_code} teslim edildi.`)
            }
          >
            {busy === "deliver" ? <Loader2 className="size-4 animate-spin" /> : <PackageCheck className="size-4" />}
            Teslim edildi
          </Button>
        ) : null}
      </div>
    </li>
  );
}
