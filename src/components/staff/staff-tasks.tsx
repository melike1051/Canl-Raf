"use client";

import { ArrowLeft, Check, CheckCircle2, ChevronRight, Loader2, PackageX, SearchX, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { HttpError, fetchJson } from "@/lib/fetch-json";
import { timeAgo } from "@/lib/freshness";
import { genitive, locative } from "@/lib/panel-logic";
import type { PanelItem } from "@/lib/panel-types";
import { canComplete, itemFlag, locationOf } from "@/lib/staff-logic";
import type { StaffMember, StaffTask } from "@/lib/staff-types";
import { cn } from "@/lib/utils";

import type { useStaffTasks } from "./use-staff-tasks";
import { EmptyState } from "@/components/empty-state";

type Tasks = ReturnType<typeof useStaffTasks>;

export function StaffTasksView({ me, tasks }: { me: StaffMember; tasks: Tasks }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [done, setDone] = useState<{ code: string; waiting: string[] } | null>(null);
  const open = tasks.data?.tasks.find((t) => t.order_id === openId) ?? null;

  if (open) {
    return (
      <PickingScreen
        me={me}
        task={open}
        reload={tasks.reload}
        onBack={() => setOpenId(null)}
        onCompleted={(waiting) => {
          setDone({ code: open.public_code, waiting });
          setOpenId(null);
          void tasks.reload();
        }}
      />
    );
  }

  if (!tasks.data) {
    return tasks.error ? (
      <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
        <p className="font-medium">{tasks.error}</p>
        <Button variant="outline" className="mt-3 h-14 w-full text-base" onClick={() => void tasks.reload()}>
          Tekrar dene
        </Button>
      </div>
    ) : (
      <Loader2 className="mx-auto mt-10 size-8 animate-spin text-muted-foreground" />
    );
  }

  return (
    <div className="space-y-3">
      {done ? (
        <div className="flex items-start gap-3 rounded-2xl border border-status-var/40 bg-status-var/10 p-4" role="status">
          <CheckCircle2 className="mt-0.5 size-6 shrink-0 text-status-var" />
          <div className="flex-1">
            <p className="font-bold">{done.code} · bu şubenin kısmı hazır</p>
            <p className="text-sm">
              {done.waiting.length
                ? `Sipariş, ${done.waiting.map(genitive).join(" ve ")} kısmı bekleniyor.`
                : "Sipariş tamamen hazır. Toptancıya bildirildi."}
            </p>
          </div>
          <button type="button" onClick={() => setDone(null)} className="flex size-10 items-center justify-center" aria-label="Kapat">
            <X className="size-5" />
          </button>
        </div>
      ) : null}

      {tasks.data.tasks.length === 0 ? (
        <EmptyState
          emoji="☕"
          title="Bekleyen görev yok."
          hint="Toptancı bir siparişi onaylayınca burada görünür, telefon titrer."
        />
      ) : (
        tasks.data.tasks.map((t) => {
          const mine = t.items.filter((i) => i.status !== "temin_edilemez");
          const picked = mine.filter((i) => i.status === "toplandi").length;
          return (
            <button
              key={t.order_id}
              type="button"
              onClick={() => setOpenId(t.order_id)}
              className="flex w-full items-center gap-3 rounded-2xl border-2 bg-card p-4 text-left shadow-sm transition active:scale-[0.98]"
            >
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2">
                  <span className="rounded bg-gold/20 px-2 py-0.5 font-mono text-lg font-bold text-[#7a5d00]">{t.public_code}</span>
                  {t.task_status === "hazirlaniyor" ? (
                    <span className="rounded-full bg-status-az/15 px-2 py-0.5 text-xs font-bold text-[#9a5a00]">
                      Toplanıyor · {picked}/{mine.length}
                    </span>
                  ) : (
                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-xs font-bold text-sky-800">Yeni</span>
                  )}
                </p>
                <p className="mt-1 truncate text-lg font-semibold">{t.customer_name}</p>
                <p className="text-sm text-muted-foreground">
                  Bu şubeden {mine.length} ürün · {mine.reduce((s, i) => s + i.quantity_dozen, 0)} düzine
                </p>
                <p className="text-xs text-muted-foreground">Onaylandı · {t.confirmed_at ? timeAgo(t.confirmed_at) : "—"}</p>
              </div>
              <ChevronRight className="size-6 text-muted-foreground" />
            </button>
          );
        })
      )}
    </div>
  );
}

function PickingScreen({
  me,
  task,
  reload,
  onBack,
  onCompleted,
}: {
  me: StaffMember;
  task: StaffTask;
  reload: () => Promise<void>;
  onBack: () => void;
  onCompleted: (waiting: string[]) => void;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [missing, setMissing] = useState<PanelItem | null>(null);
  const started = useRef(false);

  // Ekran açılınca görev "hazırlanıyor" olur.
  useEffect(() => {
    if (started.current || task.task_status !== "bekliyor") return;
    started.current = true;
    fetchJson("/api/staff/tasks/start", { method: "POST", json: { staff_id: me.id, order_id: task.order_id } })
      .then(() => reload())
      .catch(() => {
        // Sessiz: toplamaya engel değil.
      });
  }, [me.id, task.order_id, task.task_status, reload]);

  const active = task.items.filter((i) => i.status !== "temin_edilemez");
  const picked = active.filter((i) => i.status === "toplandi").length;
  const ready = canComplete(task.items);

  async function post(key: string, url: string, json: unknown) {
    setBusy(key);
    try {
      return await fetchJson<Record<string, unknown>>(url, { method: "POST", json });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "İşlem yapılamadı.");
      if (err instanceof HttpError && err.status === 409) void reload();
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function pick(item: PanelItem) {
    const ok = await post(`pick-${item.id}`, `/api/staff/items/${item.id}/picked`, { staff_id: me.id });
    if (ok) {
      if ("vibrate" in navigator) navigator.vibrate?.(30);
      await reload();
    }
  }

  async function complete() {
    const res = (await post("complete", "/api/staff/tasks/complete", { staff_id: me.id, order_id: task.order_id })) as {
      waiting: string[];
    } | null;
    if (res) onCompleted(res.waiting);
  }

  return (
    <div className="space-y-3 pb-28">
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onBack}
          className="flex size-12 items-center justify-center rounded-xl border bg-card"
          aria-label="Görevlere dön"
        >
          <ArrowLeft className="size-6" />
        </button>
        <div className="min-w-0 flex-1">
          <p className="font-mono text-lg font-bold">{task.public_code}</p>
          <p className="truncate text-sm text-muted-foreground">{task.customer_name}</p>
        </div>
        <p className="text-right text-lg font-bold tabular-nums">
          {picked} / {active.length}
          <span className="block text-xs font-normal text-muted-foreground">toplandı</span>
        </p>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={picked} aria-valuemax={active.length}>
        <div className="h-full bg-status-var transition-all" style={{ width: `${active.length ? (picked / active.length) * 100 : 0}%` }} />
      </div>
      {task.other_tasks.length ? (
        <p className="text-xs text-muted-foreground">
          Bu siparişin bir kısmı da {task.other_tasks.map((t) => locative(t.short_name)).join(", ")} hazırlanıyor.
        </p>
      ) : null}
      {task.note ? <p className="rounded-xl bg-accent p-3 text-sm">Not: {task.note}</p> : null}

      <ul className="space-y-3">
        {task.items.map((item) => (
          <ItemCard
            key={item.id}
            item={item}
            branchId={me.branch_id}
            busy={busy}
            onPick={() => void pick(item)}
            onMissing={() => setMissing(item)}
          />
        ))}
      </ul>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)] backdrop-blur">
        <div className="mx-auto max-w-xl">
          <Button
            className="h-16 w-full bg-status-var text-lg font-bold text-white hover:bg-status-var/90 disabled:bg-muted disabled:text-muted-foreground"
            disabled={!ready || busy !== null}
            onClick={() => void complete()}
          >
            {busy === "complete" ? <Loader2 className="size-6 animate-spin" /> : <CheckCircle2 className="size-6" />}
            Bu şubenin kısmı hazır
          </Button>
          {!ready ? (
            <p className="mt-1 text-center text-xs text-muted-foreground">
              Bütün ürünleri toplayınca açılır. Bulunamayanlar için toptancının kararı beklenir.
            </p>
          ) : null}
        </div>
      </div>

      <Sheet open={missing !== null} onOpenChange={(o) => !o && setMissing(null)}>
        <SheetContent side="bottom" className="mx-auto w-full max-w-xl gap-0 rounded-t-3xl p-0">
          {missing ? (
            <MissingFlow
              key={missing.id}
              me={me}
              item={missing}
              onDone={() => {
                void reload();
              }}
              onClose={() => setMissing(null)}
            />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}

function ItemCard({
  item,
  branchId,
  busy,
  onPick,
  onMissing,
}: {
  item: PanelItem;
  branchId: string;
  busy: string | null;
  onPick: () => void;
  onMissing: () => void;
}) {
  const location = locationOf(item, branchId);
  const flag = itemFlag(item, branchId);
  const pickedItem = item.status === "toplandi";
  const unavailable = item.status === "temin_edilemez";

  return (
    <li
      className={cn(
        "rounded-2xl border-2 bg-card p-3 transition-all duration-500",
        (pickedItem || unavailable) && "opacity-50",
        flag === "check" && "border-status-az",
        flag === "soldout" && "border-status-yok",
      )}
    >
      <div className="flex gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element -- Supabase Storage görseli */}
        <img src={item.image_url ?? ""} alt="" className="size-28 shrink-0 rounded-xl bg-muted object-cover" />
        <div className="min-w-0 flex-1">
          {location ? (
            <p className="font-mono text-3xl leading-none font-black tracking-tight">{location}</p>
          ) : (
            <p className="text-sm text-muted-foreground">Raf adresi yok</p>
          )}
          <p className="mt-1.5 text-sm text-muted-foreground">{item.code}</p>
          <p className="leading-snug font-semibold">{item.name}</p>
          <p className="mt-1 text-xl font-bold">{item.quantity_dozen} düzine</p>
        </div>
      </div>

      {pickedItem ? (
        <p className="mt-2 flex items-center gap-2 font-bold text-status-var">
          <Check className="size-5" /> Alındı{item.picked_by_name ? ` · ${item.picked_by_name}` : ""}
        </p>
      ) : unavailable ? (
        <p className="mt-2 font-semibold text-muted-foreground">Temin edilemez (toptancı kararı)</p>
      ) : flag === "soldout" ? (
        <p className="mt-2 rounded-xl bg-status-yok/10 p-3 text-sm font-semibold text-status-yok">
          Tükendi bildirildi · toptancının kararı bekleniyor
        </p>
      ) : (
        <>
          {flag === "check" ? (
            <p className="mt-2 rounded-lg bg-status-az/15 px-3 py-1.5 text-sm font-semibold text-[#9a5a00]">Kontrol istendi</p>
          ) : null}
          <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
            <Button
              className="h-14 bg-status-var text-lg font-bold text-white hover:bg-status-var/90"
              disabled={busy !== null}
              onClick={onPick}
            >
              {busy === `pick-${item.id}` ? <Loader2 className="size-6 animate-spin" /> : <Check className="size-6" />}
              Aldım
            </Button>
            <Button
              variant="outline"
              className="h-14 border-2 border-status-yok px-4 text-base font-bold text-status-yok"
              disabled={busy !== null}
              onClick={onMissing}
            >
              Bulamadım
            </Button>
          </div>
        </>
      )}
    </li>
  );
}

type Other = { short_name: string; status: "var" | "az" | "yok"; updated_at: string };

function MissingFlow({
  me,
  item,
  onDone,
  onClose,
}: {
  me: StaffMember;
  item: PanelItem;
  onDone: () => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState<"choose" | "confirm" | "result">("choose");
  const [kind, setKind] = useState<"check" | "soldout" | null>(null);
  const [busy, setBusy] = useState(false);
  const [others, setOthers] = useState<Other[]>([]);

  async function send(k: "check" | "soldout") {
    setBusy(true);
    try {
      const res = await fetchJson<{ others: Other[] }>(`/api/staff/items/${item.id}/not-found`, {
        method: "POST",
        json: { staff_id: me.id, kind: k },
      });
      setKind(k);
      setOthers(res.others);
      setStep("result");
      if ("vibrate" in navigator) navigator.vibrate?.(60);
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Kaydedilemedi.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <SheetHeader className="px-5 pt-5 pb-2">
        <SheetTitle className="text-xl">
          {item.code} {item.name}
        </SheetTitle>
        <SheetDescription>{me.branch_name} şubesi · {item.quantity_dozen} düzine</SheetDescription>
      </SheetHeader>
      <div className="space-y-3 px-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
        {step === "choose" ? (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => void send("check")}
              className="flex min-h-20 w-full items-center gap-3 rounded-2xl border-2 border-status-az bg-status-az/15 p-4 text-left active:scale-[0.98]"
            >
              <SearchX className="size-8 shrink-0 text-[#9a5a00]" />
              <span>
                <span className="block text-lg font-bold">Rafta yok, kontrol edilsin</span>
                <span className="block text-sm text-muted-foreground">Stok değişmez; patron kontrol eder.</span>
              </span>
              {busy ? <Loader2 className="ml-auto size-5 animate-spin" /> : null}
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => setStep("confirm")}
              className="flex min-h-20 w-full items-center gap-3 rounded-2xl border-2 border-status-yok bg-status-yok/10 p-4 text-left active:scale-[0.98]"
            >
              <PackageX className="size-8 shrink-0 text-status-yok" />
              <span>
                <span className="block text-lg font-bold text-status-yok">Şubede tamamen tükendi</span>
                <span className="block text-sm text-muted-foreground">Başka yerlere de baktım, bu şubede kalmadı.</span>
              </span>
            </button>
            <Button variant="ghost" className="h-12 w-full text-base" onClick={onClose}>
              Vazgeç
            </Button>
          </>
        ) : null}

        {step === "confirm" ? (
          <>
            <p className="rounded-2xl bg-status-yok/10 p-4 text-lg font-semibold">
              {item.code} {locative(me.branch_name)} &apos;tükendi&apos; olarak işaretlenecek. Emin misiniz?
            </p>
            <Button
              className="h-16 w-full bg-status-yok text-lg font-bold text-white hover:bg-status-yok/90"
              disabled={busy}
              onClick={() => void send("soldout")}
            >
              {busy ? <Loader2 className="size-6 animate-spin" /> : null}
              Evet, tükendi
            </Button>
            <Button variant="outline" className="h-14 w-full text-base" disabled={busy} onClick={() => setStep("choose")}>
              Vazgeç
            </Button>
          </>
        ) : null}

        {step === "result" ? (
          <>
            <p className="flex items-start gap-2 rounded-2xl bg-muted p-4 text-base font-semibold">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-status-var" />
              {kind === "check"
                ? "Kontrol istendi. Ürün katalogda kalıyor; patron raf kontrolünü görecek."
                : `${item.code} ${locative(me.branch_name)} tükendi olarak işaretlendi.`}
            </p>
            {kind === "soldout" ? (
              <div className="space-y-1 rounded-2xl border p-4">
                {others.filter((o) => o.status !== "yok").length ? (
                  others
                    .filter((o) => o.status !== "yok")
                    .map((o) => (
                      <p key={o.short_name} className="font-semibold text-status-var">
                        {locative(o.short_name)} {o.status === "az" ? "az var" : "var"} · {timeAgo(o.updated_at)}
                      </p>
                    ))
                ) : (
                  <p className="font-semibold text-status-yok">Başka şubede de görünmüyor.</p>
                )}
                <p className="text-sm text-muted-foreground">Toptancıya bildirildi.</p>
              </div>
            ) : null}
            <Button className="h-14 w-full text-lg" onClick={onClose}>
              Tamam
            </Button>
          </>
        ) : null}
      </div>
    </>
  );
}
