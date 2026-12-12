"use client";

import { useEffect, useRef, useState } from "react";

import type { StockStatus } from "./stock";
import { getSupabaseBrowser, isSupabaseConfigured } from "./supabase-browser";

export type RealtimeStockRow = {
  product_id: string;
  branch_id: string;
  status: StockStatus;
  quantity_dozen: number | null;
  location_code: string | null;
  needs_check: boolean;
  updated_at: string;
  updated_by_name: string | null;
};

export type ConnState = "connecting" | "live" | "reconnecting" | "off";

/**
 * stock tablosundaki değişiklikleri anon istemciyle dinler.
 * Bağlantı kopup geri gelince onResync çağrılır (kopukken kaçan değişiklikler için).
 */
export function useStockRealtime(
  channelName: string,
  onRow: (row: RealtimeStockRow) => void,
  onResync: () => void,
): ConnState {
  const [conn, setConn] = useState<ConnState>(() => (isSupabaseConfigured() ? "connecting" : "off"));
  const handlers = useRef({ onRow, onResync });
  useEffect(() => {
    handlers.current = { onRow, onResync };
  });

  useEffect(() => {
    if (!isSupabaseConfigured()) return;
    const db = getSupabaseBrowser();
    let wasDown = false;
    const channel = db
      .channel(channelName)
      .on("postgres_changes", { event: "*", schema: "public", table: "stock" }, (payload) => {
        if (payload.eventType === "DELETE") return;
        handlers.current.onRow(payload.new as RealtimeStockRow);
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          if (wasDown) handlers.current.onResync();
          wasDown = false;
          setConn("live");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT" || status === "CLOSED") {
          wasDown = true;
          setConn("reconnecting");
        }
      });
    return () => {
      void db.removeChannel(channel);
    };
  }, [channelName]);

  return conn;
}
