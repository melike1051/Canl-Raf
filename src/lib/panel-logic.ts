// Panelin saf mantığı (sunucuda da istemcide de çalışır, test edilebilir).

import { formatTL } from "./format";
import { getFreshness, timeAgo, type FreshnessThresholds } from "./freshness";
import type { MovementReason, PanelBranch, PanelItem, PanelOrder, StockCell, StockRowData } from "./panel-types";
import type { StockStatus } from "./stock";

const HOUR = 3_600_000;

function harmony(name: string) {
  const lower = name.toLocaleLowerCase("tr-TR");
  const vowels = lower.match(/[aıoueiöü]/g);
  return {
    back: vowels ? "aıou".includes(vowels[vowels.length - 1]) : false,
    hard: /[çfhkpsşt]$/.test(lower),
  };
}

/** Bulunma eki: "Merkez" → "Merkez'de", "Mahmutpaşa" → "Mahmutpaşa'da". */
export function locative(name: string): string {
  const { back, hard } = harmony(name);
  return `${name}'${hard ? "t" : "d"}${back ? "a" : "e"}`;
}

/** Ayrılma eki: "Merkez" → "Merkez'den", "Mahmutpaşa" → "Mahmutpaşa'dan". */
export function ablative(name: string): string {
  const { back, hard } = harmony(name);
  return `${name}'${hard ? "t" : "d"}${back ? "an" : "en"}`;
}

/** İlgi eki: "Merkez" → "Merkez'in", "Mahmutpaşa" → "Mahmutpaşa'nın", "Sirkeci Depo" → "Sirkeci Depo'nun". */
export function genitive(name: string): string {
  const lower = name.toLocaleLowerCase("tr-TR");
  const vowels = lower.match(/[aıoueiöü]/g);
  const last = vowels ? vowels[vowels.length - 1] : "e";
  const v = ({ a: "ı", ı: "ı", o: "u", u: "u", e: "i", i: "i", ö: "ü", ü: "ü" } as Record<string, string>)[last];
  const endsWithVowel = /[aıoueiöü]$/.test(lower);
  return `${name}'${endsWithVowel ? "n" : ""}${v}n`;
}

export const STATUS_LABEL: Record<StockStatus, string> = { var: "Var", az: "Az", yok: "Yok" };

export const REASON_LABEL: Record<MovementReason, string> = {
  manuel: "elle güncelleme",
  toplama: "sipariş toplandı",
  tukendi_bildirimi: "tükendi bildirimi",
  rafta_bulunamadi: "rafta bulunamadı",
  kontrol_tamam: "kontrol edildi",
  ice_aktarma: "katalog içe aktarma",
  yeniden_atama: "başka şubeye aktarıldı",
};

export const ORDER_STATUS_LABEL: Record<PanelOrder["status"], string> = {
  talep: "Talep",
  onaylandi: "Onaylandı",
  hazirlaniyor: "Hazırlanıyor",
  hazir: "Hazır",
  teslim: "Teslim edildi",
  iptal: "İptal",
};

function isStale(cell: StockCell, t: FreshnessThresholds, now: number) {
  return now - new Date(cell.updated_at).getTime() > t.stale_hours * HOUR;
}

export type BranchHint = { text: string; tone: "ok" | "warn" | "bad" };

/**
 * Seçili şube için açıklama:
 *   "Merkez'de var · 12 dk önce (Ayşe)" / "Sadece Mahmutpaşa'da var" /
 *   "Teyit gerekiyor · 4 gün önce" / "Hiçbir şubede görünmüyor"
 */
export function branchHint(
  item: Pick<PanelItem, "stocks" | "quantity_dozen">,
  branchId: string | null,
  branches: PanelBranch[],
  t: FreshnessThresholds,
  now: number = Date.now(),
): BranchHint {
  const nameOf = (id: string) => branches.find((b) => b.id === id)?.short_name ?? "Şube";
  const available = item.stocks.filter((s) => s.status !== "yok");
  if (available.length === 0) return { text: "Hiçbir şubede görünmüyor", tone: "bad" };
  if (!branchId) return { text: "Temin edilemez olarak işaretlenecek", tone: "bad" };

  const cell = item.stocks.find((s) => s.branch_id === branchId);
  const name = nameOf(branchId);
  if (!cell || cell.status === "yok") {
    const others = available.map((s) => nameOf(s.branch_id)).join(", ");
    return { text: `${locative(name)} yok · ${others} şubesinde var`, tone: "bad" };
  }

  const ago = timeAgo(cell.updated_at, now);
  if (cell.needs_check) return { text: `${name}: rafta bulunamadı, kontrol bekliyor`, tone: "warn" };
  if (isStale(cell, t, now)) return { text: `Teyit gerekiyor · ${ago}`, tone: "warn" };

  const statusWord = cell.status === "az" ? "az kaldı" : "var";
  const who = cell.updated_by_name ? ` (${cell.updated_by_name})` : "";
  if (available.length === 1) {
    return { text: `Sadece ${locative(name)} ${statusWord} · ${ago}${who}`, tone: cell.status === "az" ? "warn" : "ok" };
  }
  return { text: `${locative(name)} ${statusWord} · ${ago}${who}`, tone: cell.status === "az" ? "warn" : "ok" };
}

/** Bilinen miktar istenenden azsa uyarı metni. */
export function quantityWarning(item: Pick<PanelItem, "stocks" | "quantity_dozen">, branchId: string | null, branches: PanelBranch[]) {
  const cell = item.stocks.find((s) => s.branch_id === branchId);
  if (!cell || cell.quantity_dozen === null || cell.status === "yok") return null;
  const name = branches.find((b) => b.id === branchId)?.short_name ?? "Şube";
  return {
    text: `${locative(name)} ${cell.quantity_dozen} düzine`,
    short: cell.quantity_dozen < item.quantity_dozen,
  };
}

/**
 * Onaylanmış siparişte sorunlu kalem: hâlâ toplanmayı bekliyor ama atandığı şubede
 * tükendi bildirildi (stok 'yok') ya da rafta bulunamadı. Alternatif şubeleri döner.
 */
export function itemProblem(order: PanelOrder, item: PanelItem, branches: PanelBranch[]) {
  if (!["onaylandi", "hazirlaniyor"].includes(order.status)) return null;
  if (item.status !== "bekliyor" || !item.assigned_branch_id) return null;
  const cell = item.stocks.find((s) => s.branch_id === item.assigned_branch_id);
  if (cell && cell.status !== "yok" && !cell.needs_check) return null;

  const nameOf = (id: string) => branches.find((b) => b.id === id)?.short_name ?? "Şube";
  const alternatives = item.stocks
    .filter((s) => s.branch_id !== item.assigned_branch_id && s.status !== "yok")
    .sort((a, b) => (a.status === b.status ? 0 : a.status === "var" ? -1 : 1))
    .map((s) => ({ branch_id: s.branch_id, short_name: nameOf(s.branch_id), status: s.status }));
  const where = nameOf(item.assigned_branch_id);
  const what = !cell || cell.status === "yok" ? `${locative(where)} tükendi` : `${locative(where)} rafta bulunamadı`;
  const alt = alternatives.length
    ? `${locative(alternatives.map((a) => a.short_name).join(", "))} ${alternatives[0].status === "az" ? "az var" : "var"}.`
    : "Başka şubede de yok.";
  return { text: `${item.code} ${what}. ${alt}`, alternatives };
}

export function orderTotals(items: Pick<PanelItem, "quantity_dozen" | "price_per_dozen" | "status">[]) {
  const active = items.filter((i) => i.status !== "temin_edilemez");
  return {
    count: active.length,
    dozens: active.reduce((s, i) => s + i.quantity_dozen, 0),
    total: active.reduce((s, i) => s + (i.price_per_dozen ?? 0) * i.quantity_dozen, 0),
    unpriced: active.filter((i) => i.price_per_dozen === null).length,
  };
}

/** Onay sonrası müşteriye gidecek WhatsApp mesajı. IBAN sadece owner route'unda eklenir. */
export function confirmationMessage(
  order: Pick<PanelOrder, "customer_name" | "public_code" | "items">,
  payment: { iban: string | null; iban_holder: string | null },
): string {
  const ok = order.items.filter((i) => i.status !== "temin_edilemez");
  const missing = order.items.filter((i) => i.status === "temin_edilemez");
  const { total, unpriced } = orderTotals(order.items);
  const lines = [
    `Merhaba ${order.customer_name}, siparişiniz (No: ${order.public_code}) onaylandı.`,
    "Hazırlanacaklar:",
    ...ok.map(
      (i) =>
        `- ${i.code} ${i.name} × ${i.quantity_dozen} düzine — ${
          i.price_per_dozen !== null ? formatTL(i.price_per_dozen * i.quantity_dozen) : "fiyatı ayrıca yazılacak"
        }`,
    ),
  ];
  if (missing.length) lines.push(`Temin edilemeyen: ${missing.map((i) => `${i.code} ${i.name}`).join(", ")}`);
  lines.push(`Toplam: ${formatTL(total)}${unpriced ? ` (+ ${unpriced} ürünün fiyatı)` : ""}`);
  if (payment.iban) {
    lines.push(`Ödeme için IBAN: ${payment.iban}${payment.iban_holder ? ` — Alıcı: ${payment.iban_holder}` : ""}`);
    lines.push(`Lütfen açıklamaya sipariş no yazınız: ${order.public_code}`);
  } else {
    lines.push("Ödeme bilgisini ayrıca ileteceğim.");
  }
  return lines.join("\n");
}

// ---------------------------------------------------------------------
// Stok tablosu filtreleri
// ---------------------------------------------------------------------
export type StockFilter = "tumu" | "az" | "tukenen" | "kontrol" | "bayat" | "fark";

export const STOCK_FILTERS: { key: StockFilter; label: string }[] = [
  { key: "tumu", label: "Tümü" },
  { key: "az", label: "Az" },
  { key: "tukenen", label: "Tükenen" },
  { key: "kontrol", label: "Kontrol bekleyen" },
  { key: "bayat", label: "Bayat" },
  { key: "fark", label: "Şubeler arası fark" },
];

export function matchesStockFilter(
  row: StockRowData,
  filter: StockFilter,
  t: FreshnessThresholds,
  now: number = Date.now(),
): boolean {
  const c = row.cells;
  switch (filter) {
    case "tumu":
      return true;
    case "az":
      return c.some((x) => x.status === "az");
    case "tukenen":
      return c.length > 0 && c.every((x) => x.status === "yok");
    case "kontrol":
      return c.some((x) => x.needs_check);
    case "bayat":
      return c.some((x) => x.status !== "yok" && getFreshness(x.updated_at, t, now).level === "stale");
    case "fark":
      return new Set(c.map((x) => x.status)).size > 1;
  }
}
