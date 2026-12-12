// Stok bilgisinin ne kadar taze olduğu. Realtime sistemdeki değişikliği aktarır ama raftaki
// gerçeği kendiliğinden bilmez; bu yüzden tazelik her zaman gösterilir.

export type FreshnessThresholds = {
  fresh_hours: number; // ≤ bu süre: "Güncel"
  warn_hours: number; // ≤ bu süre: nötr
  stale_hours: number; // ≤ bu süre: "kontrol önerilir"; üstü: "Stok teyidi gerekir"
};

export type FreshnessLevel = "fresh" | "normal" | "warn" | "stale";

export type Freshness = {
  level: FreshnessLevel;
  label: string;
  ago: string; // "12 dk önce"
};

export const DEFAULT_THRESHOLDS: FreshnessThresholds = { fresh_hours: 1, warn_hours: 24, stale_hours: 72 };

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** "az önce", "12 dk önce", "5 saat önce", "dün", "3 gün önce" */
export function timeAgo(date: Date | string, now: number = Date.now()): string {
  const diff = Math.max(0, now - new Date(date).getTime());
  if (diff < MINUTE) return "az önce";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)} dk önce`;
  if (diff < 24 * HOUR) return `${Math.floor(diff / HOUR)} saat önce`;
  const days = Math.floor(diff / (24 * HOUR));
  return days === 1 ? "dün" : `${days} gün önce`;
}

export function getFreshness(
  updatedAt: Date | string | null | undefined,
  t: FreshnessThresholds = DEFAULT_THRESHOLDS,
  now: number = Date.now(),
): Freshness {
  if (!updatedAt) return { level: "stale", label: "Stok teyidi gerekir", ago: "bilinmiyor" };
  const hours = (now - new Date(updatedAt).getTime()) / HOUR;
  const ago = timeAgo(updatedAt, now);

  if (hours <= t.fresh_hours) return { level: "fresh", label: `Güncel · ${ago}`, ago };
  if (hours <= t.warn_hours) return { level: "normal", label: `${ago} güncellendi`, ago };
  if (hours <= t.stale_hours) {
    const when = ago === "dün" ? "Dün" : ago.charAt(0).toLocaleUpperCase("tr-TR") + ago.slice(1);
    return { level: "warn", label: `${when} güncellendi · kontrol önerilir`, ago };
  }
  return { level: "stale", label: "Stok teyidi gerekir", ago };
}
