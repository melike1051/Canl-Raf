// Çalışan ekranı veri tipleri.

import type { FreshnessThresholds } from "./freshness";
import type { OrderStatus, PanelItem, StockCell, TaskStatus } from "./panel-types";

export type StaffMember = { id: string; display_name: string; branch_id: string; branch_name: string };

export type StaffTask = {
  order_id: string;
  public_code: string;
  customer_name: string;
  note: string | null;
  order_status: OrderStatus;
  confirmed_at: string | null;
  task_status: TaskStatus;
  /** Bu şubeye atanmış kalemler (toplama sırasına göre). */
  items: PanelItem[];
  /** Siparişin diğer şubelerdeki görevleri. */
  other_tasks: { branch_id: string; short_name: string; status: TaskStatus }[];
};

export type StaffTasks = {
  staff: StaffMember;
  branches: { id: string; short_name: string }[];
  thresholds: FreshnessThresholds;
  tasks: StaffTask[];
};

export type StaffStockItem = {
  id: string;
  code: string;
  name: string;
  category: string;
  image_url: string | null;
  cell: StockCell | null;
  /** Diğer şubelerdeki durum (bilgi için). */
  others: { short_name: string; status: StockCell["status"] }[];
};

export type StaffStock = {
  staff: StaffMember;
  thresholds: FreshnessThresholds;
  products: StaffStockItem[];
};
