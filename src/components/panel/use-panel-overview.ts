"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

import { fetchJson } from "@/lib/fetch-json";
import type { PanelOverview } from "@/lib/panel-types";

const POLL_MS = 3_000;

/**
 * Panel özetini 3 sn'de bir yoklar; sekme görünür değilse durur.
 * Yeni talep gelince toast + kısa titreşim.
 */
export function usePanelOverview() {
  const [data, setData] = useState<PanelOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const known = useRef<Set<string> | null>(null);
  const inFlight = useRef(false);

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      const next = await fetchJson<PanelOverview>("/api/panel/overview", { cache: "no-store" });
      const requests = next.orders.filter((o) => o.status === "talep");
      if (known.current) {
        const fresh = requests.filter((o) => !known.current!.has(o.id));
        for (const o of fresh) {
          toast.success(`Yeni talep: ${o.customer_name} · ${o.items.length} ürün`, {
            description: `No: ${o.public_code}`,
            duration: 8000,
          });
        }
        if (fresh.length && "vibrate" in navigator) navigator.vibrate?.([120, 60, 120]);
      }
      known.current = new Set(next.orders.map((o) => o.id));
      setData(next);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Panel verisi alınamadı.");
    } finally {
      inFlight.current = false;
    }
  }, []);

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
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void load();
        start();
      } else {
        stop();
      }
    };
    if (document.visibilityState === "visible") start();
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [load]);

  return { data, error, reload: load };
}
