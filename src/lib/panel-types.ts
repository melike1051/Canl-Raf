// Toptancı paneli veri tipleri. Sunucu route'ları üretir, panel istemcisi tüketir.
// Sipariş ve müşteri bilgisi SADECE owner çerezli /api/panel/* route'larından gelir.

import type { FreshnessThresholds } from "./freshness";
import type { StockStatus } from "./stock";

export type OrderStatus = "talep" | "onaylandi" | "hazirlaniyor" | "hazir" | "teslim" | "iptal";
export type ItemStatus = "bekliyor" | "toplandi" | "temin_edilemez";
export type TaskStatus = "bekliyor" | "hazirlaniyor" | "hazir";

export type PanelBranch = { id: string; name: string; short_name: string };

export type StockCell = {
  branch_id: string;
  status: StockStatus;
  quantity_dozen: number | null;
  location_code: string | null;
  needs_check: boolean;
  updated_at: string;
  updated_by_name: string | null;
};

export type PanelItem = {
  id: string;
  product_id: string;
  code: string;
  name: string;
  category: string;
  image_url: string | null;
  price_per_dozen: number | null;
  quantity_dozen: number;
  suggested_branch_id: string | null;
  assigned_branch_id: string | null;
  status: ItemStatus;
  picked_by_name: string | null;
  /** Ürünün bütün şubelerdeki ŞU ANKİ stoğu (öneri nedeni ve uyarılar için). */
  stocks: StockCell[];
};

export type PanelTask = { branch_id: string; status: TaskStatus };

export type PanelOrder = {
  id: string;
  public_code: string;
  customer_name: string;
  customer_phone: string;
  note: string | null;
  status: OrderStatus;
  created_at: string;
  confirmed_at: string | null;
  ready_at: string | null;
  delivered_at: string | null;
  items: PanelItem[];
  tasks: PanelTask[];
};

export type PanelSummary = {
  pendingRequests: number;
  preparing: number;
  needsCheck: number;
  soldOut: number;
};

export type PanelOverview = {
  wholesaler: FreshnessThresholds & { name: string; slug: string };
  branches: PanelBranch[];
  summary: PanelSummary;
  orders: PanelOrder[];
};

export type StockRowData = {
  id: string;
  code: string;
  name: string;
  category: string;
  image_url: string | null;
  cells: StockCell[];
};

export type PanelStock = {
  wholesaler: FreshnessThresholds;
  branches: PanelBranch[];
  products: StockRowData[];
};

export type MovementReason =
  | "manuel"
  | "toplama"
  | "tukendi_bildirimi"
  | "rafta_bulunamadi"
  | "kontrol_tamam"
  | "ice_aktarma"
  | "yeniden_atama";

export type Movement = {
  id: number;
  branch_id: string;
  prev_status: StockStatus | null;
  new_status: StockStatus | null;
  prev_quantity: number | null;
  new_quantity: number | null;
  reason: MovementReason;
  actor_name: string | null;
  created_at: string;
  order_code: string | null;
};

/** Sahne ekranındaki "Son hareketler" şeridi için. */
export type RecentMovement = {
  id: number;
  code: string;
  name: string;
  branch: string;
  prev_status: StockStatus | null;
  new_status: StockStatus | null;
  reason: MovementReason;
  actor_name: string | null;
  created_at: string;
};
