import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { getWholesaler } from "./catalog-import";
import type {
  RecentMovement,
  Movement,
  PanelBranch,
  PanelItem,
  PanelOrder,
  PanelOverview,
  PanelStock,
  StockCell,
} from "./panel-types";

// Panel verisi: service role ile okunur, SADECE owner çerezli route'lardan çağrılır.

const ACTIVE_STATUSES = ["talep", "onaylandi", "hazirlaniyor", "hazir"];
const DELIVERED_LIMIT = 20;

function check<T>(res: { data: T | null; error: { message: string } | null }, what: string): T {
  if (res.error) throw new Error(`${what}: ${res.error.message}`);
  return (res.data ?? []) as T;
}

/** Toptancı + şubeler + tazelik eşikleri. */
export async function loadPanelContext(db: SupabaseClient) {
  const w = await getWholesaler(db);
  const extra = check(
    await db
      .from("wholesalers")
      .select("fresh_hours, warn_hours, stale_hours, iban, iban_holder")
      .eq("id", w.id)
      .single(),
    "Toptancı okunamadı",
  ) as { fresh_hours: number; warn_hours: number; stale_hours: number; iban: string | null; iban_holder: string | null };
  const branches = check(
    await db.from("branches").select("id, name, short_name").eq("wholesaler_id", w.id).order("sort_order"),
    "Şubeler okunamadı",
  ) as PanelBranch[];
  return {
    id: w.id,
    name: w.name,
    slug: w.slug,
    thresholds: { fresh_hours: extra.fresh_hours, warn_hours: extra.warn_hours, stale_hours: extra.stale_hours },
    payment: { iban: extra.iban, iban_holder: extra.iban_holder },
    branches,
  };
}
export type PanelContext = Awaited<ReturnType<typeof loadPanelContext>>;

const STOCK_COLUMNS = "product_id, branch_id, status, quantity_dozen, location_code, needs_check, updated_at, updated_by_name";
type StockRow = StockCell & { product_id: string };

async function loadStock(db: SupabaseClient, productIds: string[], branchIds: string[]) {
  const byProduct = new Map<string, StockCell[]>();
  if (!productIds.length || !branchIds.length) return byProduct;
  // Uzun URL'lerden kaçınmak için parçalı oku.
  for (let i = 0; i < productIds.length; i += 150) {
    const rows = check(
      await db
        .from("stock")
        .select(STOCK_COLUMNS)
        .in("product_id", productIds.slice(i, i + 150))
        .in("branch_id", branchIds),
      "Stok okunamadı",
    ) as StockRow[];
    for (const { product_id, ...cell } of rows) {
      const list = byProduct.get(product_id) ?? [];
      list.push(cell);
      byProduct.set(product_id, list);
    }
  }
  return byProduct;
}

/** Siparişleri kalemleri, ürün bilgisi, güncel stok ve şube görevleriyle birlikte okur. */
export async function hydrateOrders(db: SupabaseClient, ctx: PanelContext, orders: Omit<PanelOrder, "items" | "tasks">[]) {
  if (!orders.length) return [] as PanelOrder[];
  const orderIds = orders.map((o) => o.id);

  const items = check(
    await db
      .from("order_items")
      .select("id, order_id, product_id, quantity_dozen, suggested_branch_id, assigned_branch_id, status, picked_by_name")
      .in("order_id", orderIds),
    "Sipariş kalemleri okunamadı",
  ) as (Omit<PanelItem, "code" | "name" | "image_url" | "price_per_dozen" | "stocks"> & { order_id: string })[];

  const tasks = check(
    await db.from("order_branch_tasks").select("order_id, branch_id, status").in("order_id", orderIds),
    "Şube görevleri okunamadı",
  ) as (PanelOrder["tasks"][number] & { order_id: string })[];

  const productIds = [...new Set(items.map((i) => i.product_id))];
  const products = productIds.length
    ? (check(
        await db.from("products").select("id, code, name, category, image_url, price_per_dozen").in("id", productIds),
        "Ürünler okunamadı",
      ) as { id: string; code: string; name: string; category: string; image_url: string | null; price_per_dozen: number | string | null }[])
    : [];
  const productMap = new Map(products.map((p) => [p.id, p]));
  const stock = await loadStock(
    db,
    productIds,
    ctx.branches.map((b) => b.id),
  );

  const sortIndex = new Map(ctx.branches.map((b, i) => [b.id, i]));
  return orders.map((o) => ({
    ...o,
    items: items
      .filter((i) => i.order_id === o.id)
      .map((i) => {
        const p = productMap.get(i.product_id);
        return {
          ...i,
          code: p?.code ?? "?",
          name: p?.name ?? "Silinmiş ürün",
          category: p?.category ?? "Diğer",
          image_url: p?.image_url ?? null,
          price_per_dozen: p?.price_per_dozen === null || p?.price_per_dozen === undefined ? null : Number(p.price_per_dozen),
          stocks: (stock.get(i.product_id) ?? []).sort(
            (a, b) => (sortIndex.get(a.branch_id) ?? 0) - (sortIndex.get(b.branch_id) ?? 0),
          ),
        };
      })
      .sort((a, b) => a.code.localeCompare(b.code, "tr")),
    tasks: tasks
      .filter((t) => t.order_id === o.id)
      .sort((a, b) => (sortIndex.get(a.branch_id) ?? 0) - (sortIndex.get(b.branch_id) ?? 0)),
  }));
}

export const ORDER_COLUMNS =
  "id, public_code, customer_name, customer_phone, note, status, created_at, confirmed_at, ready_at, delivered_at";

export async function loadOverview(db: SupabaseClient): Promise<PanelOverview> {
  const ctx = await loadPanelContext(db);

  const active = check(
    await db
      .from("orders")
      .select(ORDER_COLUMNS)
      .eq("wholesaler_id", ctx.id)
      .in("status", ACTIVE_STATUSES)
      .order("created_at", { ascending: false }),
    "Siparişler okunamadı",
  ) as PanelOrder[];
  const delivered = check(
    await db
      .from("orders")
      .select(ORDER_COLUMNS)
      .eq("wholesaler_id", ctx.id)
      .eq("status", "teslim")
      .order("delivered_at", { ascending: false })
      .limit(DELIVERED_LIMIT),
    "Siparişler okunamadı",
  ) as PanelOrder[];
  const orders = await hydrateOrders(db, ctx, [...active, ...delivered]);

  const branchIds = ctx.branches.map((b) => b.id);
  const checks = branchIds.length
    ? (check(
        await db.from("stock").select("product_id").in("branch_id", branchIds).eq("needs_check", true),
        "Stok okunamadı",
      ) as { product_id: string }[])
    : [];
  const soldOut = check(
    await db.from("public_catalog").select("id").eq("wholesaler_id", ctx.id).eq("overall_status", "yok"),
    "Katalog okunamadı",
  ) as { id: string }[];

  return {
    wholesaler: { name: ctx.name, slug: ctx.slug, ...ctx.thresholds },
    branches: ctx.branches,
    summary: {
      pendingRequests: orders.filter((o) => o.status === "talep").length,
      preparing: orders.filter((o) => ["onaylandi", "hazirlaniyor"].includes(o.status)).length,
      needsCheck: new Set(checks.map((c) => c.product_id)).size,
      soldOut: soldOut.length,
    },
    orders,
  };
}

/** Tek sipariş (bu toptancıya ait değilse null). */
export async function loadOrder(db: SupabaseClient, ctx: PanelContext, orderId: string): Promise<PanelOrder | null> {
  const rows = check(
    await db.from("orders").select(ORDER_COLUMNS).eq("id", orderId).eq("wholesaler_id", ctx.id),
    "Sipariş okunamadı",
  ) as PanelOrder[];
  if (!rows.length) return null;
  return (await hydrateOrders(db, ctx, rows))[0];
}

/** Kalem bu toptancının bir siparişine mi ait? */
export async function itemBelongs(db: SupabaseClient, ctx: PanelContext, itemId: string) {
  const items = check(
    await db.from("order_items").select("id, order_id").eq("id", itemId),
    "Kalem okunamadı",
  ) as { id: string; order_id: string }[];
  if (!items.length) return null;
  const order = await loadOrder(db, ctx, items[0].order_id);
  return order ? { order, item: order.items.find((i) => i.id === itemId)! } : null;
}

export async function loadStockTable(db: SupabaseClient): Promise<PanelStock> {
  const ctx = await loadPanelContext(db);
  const products = check(
    await db
      .from("products")
      .select("id, code, name, category, image_url")
      .eq("wholesaler_id", ctx.id)
      .eq("is_active", true)
      .order("code"),
    "Ürünler okunamadı",
  ) as { id: string; code: string; name: string; category: string; image_url: string | null }[];
  const stock = await loadStock(
    db,
    products.map((p) => p.id),
    ctx.branches.map((b) => b.id),
  );
  return {
    wholesaler: ctx.thresholds,
    branches: ctx.branches,
    products: products.map((p) => ({ ...p, cells: stock.get(p.id) ?? [] })),
  };
}

export async function loadMovements(db: SupabaseClient, ctx: PanelContext, productId: string): Promise<Movement[]> {
  const product = check(
    await db.from("products").select("id").eq("id", productId).eq("wholesaler_id", ctx.id),
    "Ürün okunamadı",
  ) as { id: string }[];
  if (!product.length) return [];
  const rows = check(
    await db
      .from("stock_movements")
      .select("id, branch_id, prev_status, new_status, prev_quantity, new_quantity, reason, actor_name, created_at, order_id")
      .eq("product_id", productId)
      .order("id", { ascending: false })
      .limit(10),
    "Stok hareketleri okunamadı",
  ) as (Omit<Movement, "order_code"> & { order_id: string | null })[];
  const orderIds = [...new Set(rows.map((r) => r.order_id).filter((x): x is string => !!x))];
  const codes = orderIds.length
    ? (check(await db.from("orders").select("id, public_code").in("id", orderIds), "Siparişler okunamadı") as {
        id: string;
        public_code: string;
      }[])
    : [];
  return rows.map(({ order_id, ...r }) => ({
    ...r,
    order_code: codes.find((c) => c.id === order_id)?.public_code ?? null,
  }));
}

/** Toptancının bütün şubelerindeki son stok hareketleri (sahne şeridi). */
export async function loadRecentMovements(db: SupabaseClient, ctx: PanelContext, limit = 5): Promise<RecentMovement[]> {
  const branchIds = ctx.branches.map((b) => b.id);
  if (!branchIds.length) return [];
  const rows = check(
    await db
      .from("stock_movements")
      .select("id, product_id, branch_id, prev_status, new_status, reason, actor_name, created_at")
      .in("branch_id", branchIds)
      .order("id", { ascending: false })
      .limit(limit),
    "Stok hareketleri okunamadı",
  ) as (Omit<RecentMovement, "code" | "name" | "branch"> & { product_id: string; branch_id: string })[];
  const productIds = [...new Set(rows.map((r) => r.product_id))];
  const products = productIds.length
    ? (check(await db.from("products").select("id, code, name").in("id", productIds), "Ürünler okunamadı") as {
        id: string;
        code: string;
        name: string;
      }[])
    : [];
  return rows.map(({ product_id, branch_id, ...r }) => {
    const p = products.find((x) => x.id === product_id);
    return {
      ...r,
      code: p?.code ?? "?",
      name: p?.name ?? "",
      branch: ctx.branches.find((b) => b.id === branch_id)?.short_name ?? "Şube",
    };
  });
}
