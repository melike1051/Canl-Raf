// Ürünün genel stok durumu — public_catalog görünümündeki mantıkla BİREBİR aynı:
//   herhangi bir şubede 'var' → 'var'; yoksa 'az' → 'az'; değilse 'yok'.
//   last_updated_at: durumu var/az olan şubelerin en yeni updated_at'i.

export type StockStatus = "var" | "az" | "yok";

export type BranchStock = {
  branch_id: string;
  short_name: string;
  status: StockStatus;
  quantity_dozen: number | null;
  updated_at: string;
};

export function getOverallStatus(branches: Pick<BranchStock, "status">[]): StockStatus {
  if (branches.some((b) => b.status === "var")) return "var";
  if (branches.some((b) => b.status === "az")) return "az";
  return "yok";
}

export function getLastUpdatedAt(branches: Pick<BranchStock, "status" | "updated_at">[]): string | null {
  let latest: string | null = null;
  for (const b of branches) {
    if (b.status === "yok") continue;
    if (!latest || new Date(b.updated_at) > new Date(latest)) latest = b.updated_at;
  }
  return latest;
}
