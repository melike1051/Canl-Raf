"use client";

import { Boxes, ClipboardList, Loader2, RefreshCw, UserRound } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";
import { fetchJson } from "@/lib/fetch-json";
import type { StaffMember } from "@/lib/staff-types";
import { useAppBadge } from "@/lib/use-app-badge";
import { cn } from "@/lib/utils";

import { StaffStockView } from "./staff-stock";
import { staffStore } from "./staff-store";
import { StaffTasksView } from "./staff-tasks";
import { useStaffTasks } from "./use-staff-tasks";

export function StaffShell() {
  const me = useSyncExternalStore(staffStore.subscribe, staffStore.get, staffStore.serverSnapshot);

  if (me === undefined) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <Loader2 className="size-8 animate-spin text-muted-foreground" />
      </div>
    );
  }
  if (me === null) return <StaffPicker />;
  return <StaffWorkspace key={me.id} me={me} />;
}

function StaffWorkspace({ me }: { me: StaffMember }) {
  const params = useSearchParams();
  const mode = params.get("mod") === "stok" ? "stok" : "siparis";
  const tasks = useStaffTasks(me.id);
  const pending = tasks.data?.tasks.length ?? 0;
  useAppBadge(tasks.data ? pending : null);

  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b bg-card">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2 px-4 py-2 text-sm">
          <p className="flex items-center gap-2 font-semibold">
            <UserRound className="size-4 text-primary" />
            {me.display_name} · <span className="text-primary">{me.branch_name}</span>
          </p>
          <button
            type="button"
            onClick={() => staffStore.set(null)}
            className="h-9 rounded-lg px-3 font-medium text-muted-foreground underline underline-offset-4"
          >
            Değiştir
          </button>
        </div>
        <nav className="mx-auto grid max-w-xl grid-cols-2" aria-label="Çalışan sekmeleri">
          {(
            [
              { key: "siparis", label: "Siparişler", icon: ClipboardList, href: "/calisan" },
              { key: "stok", label: "Stok", icon: Boxes, href: "/calisan?mod=stok" },
            ] as const
          ).map(({ key, label, icon: Icon, href }) => (
            <Link
              key={key}
              href={href}
              replace
              scroll={false}
              aria-current={mode === key ? "page" : undefined}
              className={cn(
                "flex h-14 items-center justify-center gap-2 border-b-4 text-base font-bold",
                mode === key ? "border-primary text-primary" : "border-transparent text-muted-foreground",
              )}
            >
              <Icon className="size-5" />
              {label}
              {key === "siparis" && pending > 0 ? (
                <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-status-yok px-1.5 text-sm text-white">
                  {pending}
                </span>
              ) : null}
            </Link>
          ))}
        </nav>
      </div>

      <main className="mx-auto w-full max-w-xl flex-1 px-4 py-4">
        {mode === "stok" ? <StaffStockView me={me} /> : <StaffTasksView me={me} tasks={tasks} />}
      </main>
    </div>
  );
}

function StaffPicker() {
  const [list, setList] = useState<StaffMember[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = () => {
    setError(null);
    fetchJson<{ staff: StaffMember[] }>("/api/staff/list")
      .then((r) => setList(r.staff))
      .catch((err: unknown) => setError(err instanceof Error ? err.message : "Çalışan listesi alınamadı."));
  };
  useEffect(() => {
    // İlk yükleme: veri dışarıdan (API) geliyor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, []);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 py-8">
      <h1 className="text-2xl font-bold">Siz kimsiniz?</h1>
      <p className="mt-1 text-muted-foreground">Adınızı seçin. Bu telefon sizi hatırlar.</p>
      {error ? (
        <div className="mt-6 space-y-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-4">
          <p className="font-medium">{error}</p>
          <Button variant="outline" className="h-14 w-full text-base" onClick={load}>
            <RefreshCw className="size-5" />
            Tekrar dene
          </Button>
        </div>
      ) : null}
      {!list && !error ? <Loader2 className="mt-8 size-8 animate-spin text-muted-foreground" /> : null}
      <ul className="mt-6 grid gap-3">
        {list?.map((s) => (
          <li key={s.id}>
            <button
              type="button"
              onClick={() => staffStore.set(s)}
              className="flex h-16 w-full items-center justify-between rounded-2xl border-2 bg-card px-5 text-left transition active:scale-[0.98] active:border-primary"
            >
              <span className="text-xl font-bold">{s.display_name}</span>
              <span className="rounded-full bg-accent px-3 py-1 text-sm font-semibold text-primary">{s.branch_name}</span>
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
