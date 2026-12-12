"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { HttpError, fetchJson } from "@/lib/fetch-json";
import type { StaffTasks } from "@/lib/staff-types";

import { staffStore } from "./staff-store";

const POLL_MS = 3_000;

/** Şubenin açık görevlerini 3 sn'de bir yoklar; yeni görevde titreşim + bildirim. */
export function useStaffTasks(staffId: string) {
  const [data, setData] = useState<StaffTasks | null>(null);
  const [error, setError] = useState<string | null>(null);
  const known = useRef<Set<string> | null>(null);
  const busy = useRef(false);

  const load = useCallback(async () => {
    if (busy.current) return;
    busy.current = true;
    try {
      const next = await fetchJson<StaffTasks>(`/api/staff/tasks?staff=${staffId}`, { cache: "no-store" });
      if (known.current) {
        const fresh = next.tasks.filter((t) => !known.current!.has(t.order_id));
        for (const t of fresh) toast.success(`Yeni görev: ${t.public_code} · ${t.items.length} ürün`, { duration: 6000 });
        if (fresh.length && "vibrate" in navigator) navigator.vibrate?.([150, 80, 150]);
      }
      known.current = new Set(next.tasks.map((t) => t.order_id));
      setData(next);
      setError(null);
    } catch (err) {
      // Çalışan kaydı silinmişse seçimi sıfırla.
      if (err instanceof HttpError && err.status === 404) staffStore.set(null);
      setError(err instanceof Error ? err.message : "Görevler alınamadı.");
    } finally {
      busy.current = false;
    }
  }, [staffId]);

  useEffect(() => {
    // İlk yükleme ve yoklama: veri dışarıdan (API) geliyor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    let timer: ReturnType<typeof setInterval> | null = null;
    const start = () => {
      if (timer === null) timer = setInterval(() => void load(), POLL_MS);
    };
    const stop = () => {
      if (timer !== null) clearInterval(timer);
      timer = null;
    };
    const onVis = () => {
      if (document.visibilityState === "visible") {
        void load();
        start();
      } else stop();
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [load]);

  return { data, error, reload: load };
}
