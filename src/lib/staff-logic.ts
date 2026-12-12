// Çalışan ekranının saf mantığı.

import type { PanelItem } from "./panel-types";

/** "A-01-1" < "A-01-2" < "A-10-1" < "B-01-1" (sayıları sayı olarak karşılaştırır). */
export function compareLocation(a: string, b: string): number {
  return a.localeCompare(b, "tr", { numeric: true, sensitivity: "base" });
}

export function locationOf(item: PanelItem, branchId: string): string | null {
  return item.stocks.find((s) => s.branch_id === branchId)?.location_code ?? null;
}

/**
 * Toplama sırası: önce raf adresi olanlar (A-01-1 → D-06-5), sonra adresi olmayanlar
 * (kategori, sonra kod). Toplananlar ve temin edilemeyenler en alta iner.
 */
export function pickingOrder(items: PanelItem[], branchId: string): PanelItem[] {
  const rank = (i: PanelItem) => (i.status === "bekliyor" ? 0 : i.status === "toplandi" ? 1 : 2);
  return [...items].sort((a, b) => {
    const r = rank(a) - rank(b);
    if (r) return r;
    const la = locationOf(a, branchId);
    const lb = locationOf(b, branchId);
    if (la && lb) return compareLocation(la, lb) || a.code.localeCompare(b.code, "tr");
    if (la) return -1;
    if (lb) return 1;
    return a.category.localeCompare(b.category, "tr") || a.code.localeCompare(b.code, "tr");
  });
}

/** Kalemin bu şubedeki durumu: normal / kontrol istendi / tükendi bildirildi. */
export function itemFlag(item: PanelItem, branchId: string): "ok" | "check" | "soldout" {
  if (item.status !== "bekliyor") return "ok";
  const cell = item.stocks.find((s) => s.branch_id === branchId);
  if (!cell) return "ok";
  if (cell.status === "yok") return "soldout";
  if (cell.needs_check) return "check";
  return "ok";
}

/** "Bu şubenin kısmı hazır" butonu: bekleyen kalem kalmadıysa. */
export function canComplete(items: PanelItem[]): boolean {
  return items.length > 0 && items.every((i) => i.status !== "bekliyor");
}
