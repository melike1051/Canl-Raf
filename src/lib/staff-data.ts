import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { hydrateOrders, loadPanelContext, ORDER_COLUMNS, type PanelContext } from "./panel-data";
import type { PanelOrder, StockCell, TaskStatus } from "./panel-types";
import type { StaffMember, StaffStock, StaffTasks } from "./staff-types";
import { pickingOrder } from "./staff-logic";

// Çalışan ekranı verisi. Tarayıcı sadece staff_id gönderir; şube ve kayıtlara yazılan
// ad (actor) HER ZAMAN sunucuda staff tablosundan bulunur.

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return (res.data ?? []) as T;
}

export async function listStaff(db: SupabaseClient, ctx: PanelContext): Promise<StaffMember[]> {
  const rows = check(
    await db.from("staff").select("id, display_name, branch_id").eq("wholesaler_id", ctx.id).order("display_name"),
    "Çalışanlar okunamadı",
  ) as { id: string; display_name: string; branch_id: string }[];
  const order = new Map(ctx.branches.map((b, i) => [b.id, i]));
  return rows
    .map((r) => ({ ...r, branch_name: ctx.branches.find((b) => b.id === r.branch_id)?.short_name ?? "Şube" }))
    .sort((a, b) => (order.get(a.branch_id) ?? 0) - (order.get(b.branch_id) ?? 0) || a.display_name.localeCompare(b.display_name, "tr"));
}

/** staff_id → çalışan (bu toptancıya ait değilse null). */
export async function resolveStaff(db: SupabaseClient, ctx: PanelContext, staffId: string): Promise<StaffMember | null> {
  return (await listStaff(db, ctx)).find((s) => s.id === staffId) ?? null;
}

const OPEN_TASK: TaskStatus[] = ["bekliyor", "hazirlaniyor"];

export async function loadStaffTasks(db: SupabaseClient, ctx: PanelContext, staff: StaffMember): Promise<StaffTasks> {
  const tasks = check(
    await db.from("order_branch_tasks").select("order_id, status").eq("branch_id", staff.branch_id).in("status", OPEN_TASK),
    "Görevler okunamadı",
  ) as { order_id: string; status: TaskStatus }[];

  let orders: PanelOrder[] = [];
  if (tasks.length) {
    const rows = check(
      await db
        .from("orders")
        .select(ORDER_COLUMNS)
        .eq("wholesaler_id", ctx.id)
        .in(
          "id",
          tasks.map((t) => t.order_id),
        )
        .in("status", ["onaylandi", "hazirlaniyor"]),
      "Siparişler okunamadı",
    ) as PanelOrder[];
    orders = await hydrateOrders(db, ctx, rows);
  }

  const nameOf = (id: string) => ctx.branches.find((b) => b.id === id)?.short_name ?? "Şube";
  return {
    staff,
    branches: ctx.branches.map((b) => ({ id: b.id, short_name: b.short_name })),
    thresholds: ctx.thresholds,
    tasks: orders
      .map((o) => ({
        order_id: o.id,
        public_code: o.public_code,
        customer_name: o.customer_name,
        note: o.note,
        order_status: o.status,
        confirmed_at: o.confirmed_at,
        task_status: tasks.find((t) => t.order_id === o.id)!.status,
        items: pickingOrder(
          o.items.filter((i) => i.assigned_branch_id === staff.branch_id),
          staff.branch_id,
        ),
        other_tasks: o.tasks
          .filter((t) => t.branch_id !== staff.branch_id)
          .map((t) => ({ ...t, short_name: nameOf(t.branch_id) })),
      }))
      // En eski onay en üstte (ilk gelen ilk hazırlanır).
      .sort((a, b) => (a.confirmed_at ?? "").localeCompare(b.confirmed_at ?? "")),
  };
}

/** Bu şubeye atanmış, açık görevdeki bir kalem mi? */
export async function staffItem(db: SupabaseClient, ctx: PanelContext, staff: StaffMember, itemId: string) {
  const rows = check(
    await db.from("order_items").select("id, order_id, product_id, assigned_branch_id, status").eq("id", itemId),
    "Kalem okunamadı",
  ) as { id: string; order_id: string; product_id: string; assigned_branch_id: string | null; status: string }[];
  const item = rows[0];
  if (!item || item.assigned_branch_id !== staff.branch_id) return null;
  const order = check(
    await db.from("orders").select("id, status").eq("id", item.order_id).eq("wholesaler_id", ctx.id),
    "Sipariş okunamadı",
  ) as { id: string; status: string }[];
  if (!order.length || !["onaylandi", "hazirlaniyor"].includes(order[0].status)) return null;
  return item;
}

/** Siparişin bu şubede açık bir görevi var mı? */
export async function staffTask(db: SupabaseClient, ctx: PanelContext, staff: StaffMember, orderId: string) {
  const order = check(
    await db.from("orders").select("id, status").eq("id", orderId).eq("wholesaler_id", ctx.id),
    "Sipariş okunamadı",
  ) as { id: string; status: string }[];
  if (!order.length) return null;
  const task = check(
    await db.from("order_branch_tasks").select("status").eq("order_id", orderId).eq("branch_id", staff.branch_id),
    "Görev okunamadı",
  ) as { status: TaskStatus }[];
  return task.length ? { order: order[0], task: task[0] } : null;
}

/** Ürünün diğer şubelerdeki durumu: "Mahmutpaşa'da var · 2 saat önce". */
export async function otherBranches(db: SupabaseClient, ctx: PanelContext, staff: StaffMember, productId: string) {
  const cells = check(
    await db
      .from("stock")
      .select("branch_id, status, updated_at")
      .eq("product_id", productId)
      .in(
        "branch_id",
        ctx.branches.filter((b) => b.id !== staff.branch_id).map((b) => b.id),
      ),
    "Stok okunamadı",
  ) as Pick<StockCell, "branch_id" | "status" | "updated_at">[];
  return cells.map((c) => ({
    short_name: ctx.branches.find((b) => b.id === c.branch_id)?.short_name ?? "Şube",
    status: c.status,
    updated_at: c.updated_at,
  }));
}

export async function loadStaffStock(db: SupabaseClient, ctx: PanelContext, staff: StaffMember): Promise<StaffStock> {
  const products = check(
    await db
      .from("products")
      .select("id, code, name, category, image_url")
      .eq("wholesaler_id", ctx.id)
      .eq("is_active", true)
      .order("code"),
    "Ürünler okunamadı",
  ) as { id: string; code: string; name: string; category: string; image_url: string | null }[];

  const cells: (StockCell & { product_id: string })[] = [];
  const ids = products.map((p) => p.id);
  for (let i = 0; i < ids.length; i += 150) {
    cells.push(
      ...(check(
        await db
          .from("stock")
          .select("product_id, branch_id, status, quantity_dozen, location_code, needs_check, updated_at, updated_by_name")
          .in("product_id", ids.slice(i, i + 150))
          .in(
            "branch_id",
            ctx.branches.map((b) => b.id),
          ),
        "Stok okunamadı",
      ) as (StockCell & { product_id: string })[]),
    );
  }

  return {
    staff,
    thresholds: ctx.thresholds,
    products: products.map((p) => {
      const mine = cells.filter((c) => c.product_id === p.id);
      const own = mine.find((c) => c.branch_id === staff.branch_id);
      return {
        ...p,
        cell: own
          ? {
              branch_id: own.branch_id,
              status: own.status,
              quantity_dozen: own.quantity_dozen,
              location_code: own.location_code,
              needs_check: own.needs_check,
              updated_at: own.updated_at,
              updated_by_name: own.updated_by_name,
            }
          : null,
        others: mine
          .filter((c) => c.branch_id !== staff.branch_id)
          .map((c) => ({
            short_name: ctx.branches.find((b) => b.id === c.branch_id)?.short_name ?? "Şube",
            status: c.status,
          })),
      };
    }),
  };
}

export { loadPanelContext };
