"use client";

// Küçük işletme (perakende) tarafının durumu — DEMO MODU.
// Plan §8'deki Supabase Auth + retailers/follows/notifications/reviews tabloları gelene kadar
// profil, takip, sepet, siparişler, bildirimler ve değerlendirmeler bu tarayıcıda (localStorage) tutulur.
// Canlı kataloğu olan toptancıya giden sipariş ise gerçek /api/orders'a yazılır.

import { useSyncExternalStore } from "react";

import type { StockStatus } from "./stock";

export const SALES_CHANNELS = ["Mağaza", "Instagram", "Online mağaza", "Pazar / stant"] as const;

export type RetailerProfile = {
  name: string;
  city: string;
  district: string;
  phone: string;
  channel: string;
  categories: string[];
};

export type FollowPrefs = { newProduct: boolean; lowStock: boolean; since: string };

export type CartLine = {
  wholesalerId: string;
  productId: string;
  code: string;
  name: string;
  category: string;
  price_per_dozen: number | null;
  imageUrl: string | null;
  status: StockStatus;
  qty: number;
};

export const ORDER_STEPS = ["talep", "onaylandi", "hazirlaniyor", "hazir", "teslim"] as const;
export type OrderStatus = (typeof ORDER_STEPS)[number];
export const ORDER_STEP_LABELS: Record<OrderStatus, string> = {
  talep: "Talep",
  onaylandi: "Onaylandı",
  hazirlaniyor: "Hazırlanıyor",
  hazir: "Hazır",
  teslim: "Teslim",
};

export type RetailerOrder = {
  id: string;
  /** Canlı siparişte toptancının sistemindeki numara; demo siparişte yerel numara. */
  publicCode: string;
  wholesalerId: string;
  wholesalerName: string;
  /** canli: gerçek toptancı paneline düştü · demo: örnek toptancı, yalnızca bu tarayıcıda */
  source: "canli" | "demo";
  lines: Omit<CartLine, "wholesalerId">[];
  note: string;
  createdAt: string;
  status: OrderStatus;
};

export type RetailerNotice = {
  id: string;
  kind: "new" | "low" | "order";
  title: string;
  body: string;
  at: string;
  read: boolean;
  href?: string;
};

export type Review = {
  orderId: string;
  wholesalerId: string;
  stars: number;
  comment: string;
  at: string;
};

export type RetailerState = {
  signedIn: boolean;
  profile: RetailerProfile | null;
  follows: Record<string, FollowPrefs>;
  cart: CartLine[];
  orders: RetailerOrder[];
  notices: RetailerNotice[];
  reviews: Review[];
};

const KEY = "canliraf:isletme:v1";
const EMPTY: RetailerState = Object.freeze({
  signedIn: false,
  profile: null,
  follows: {},
  cart: [],
  orders: [],
  notices: [],
  reviews: [],
}) as RetailerState;

export const DEMO_RETAILER: RetailerProfile = {
  name: "Butik Ayşe",
  city: "İstanbul",
  district: "Kadıköy",
  phone: "905551112233",
  channel: "Mağaza",
  categories: ["Küpe", "Kolye", "Saç aksesuarı"],
};

const listeners = new Set<() => void>();
let cache: RetailerState | null = null;

function read(): RetailerState {
  if (cache) return cache;
  let value: RetailerState = EMPTY;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<RetailerState>;
      value = {
        signedIn: parsed.signedIn === true,
        profile: parsed.profile ?? null,
        follows: parsed.follows ?? {},
        cart: Array.isArray(parsed.cart) ? parsed.cart : [],
        orders: Array.isArray(parsed.orders) ? parsed.orders : [],
        notices: Array.isArray(parsed.notices) ? parsed.notices : [],
        reviews: Array.isArray(parsed.reviews) ? parsed.reviews : [],
      };
    }
  } catch {
    // localStorage kapalı ya da bozuk — boş durumla devam
  }
  cache = value;
  return value;
}

function write(next: RetailerState) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // yoksay
  }
  listeners.forEach((l) => l());
}

function update(fn: (s: RetailerState) => RetailerState) {
  write(fn(read()));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function useRetailer(): RetailerState {
  return useSyncExternalStore(subscribe, read, () => EMPTY);
}

const noopSubscribe = () => () => {};
/** Sunucuda/hidrasyonda false, tarayıcıda true: localStorage okunmadan yönlendirme yapılmasın. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const now = () => new Date().toISOString();

/** Örnek toptancıya giden talebin yerel numarası. */
export function newDemoCode(): string {
  return `D-${Math.floor(1000 + Math.random() * 9000)}`;
}

export const retailer = {
  signIn(profile?: RetailerProfile) {
    update((s) => ({ ...s, signedIn: true, profile: profile ?? s.profile ?? DEMO_RETAILER }));
  },
  saveProfile(profile: RetailerProfile) {
    update((s) => ({ ...s, signedIn: true, profile }));
  },
  signOut() {
    update((s) => ({ ...s, signedIn: false }));
  },
  /** Demo verisini tamamen siler (profil dahil). */
  reset() {
    write({ ...EMPTY, follows: {}, cart: [], orders: [], notices: [], reviews: [] });
  },

  follow(wholesalerId: string) {
    update((s) => ({
      ...s,
      follows: { ...s.follows, [wholesalerId]: { newProduct: true, lowStock: true, since: now() } },
    }));
  },
  unfollow(wholesalerId: string) {
    update((s) => {
      const follows = { ...s.follows };
      delete follows[wholesalerId];
      return { ...s, follows };
    });
  },
  setPrefs(wholesalerId: string, prefs: Partial<Omit<FollowPrefs, "since">>) {
    update((s) => {
      const cur = s.follows[wholesalerId];
      if (!cur) return s;
      return { ...s, follows: { ...s.follows, [wholesalerId]: { ...cur, ...prefs } } };
    });
  },

  setQty(line: Omit<CartLine, "qty">, qty: number) {
    update((s) => {
      const rest = s.cart.filter((l) => l.productId !== line.productId);
      if (qty <= 0) return { ...s, cart: rest };
      const existing = s.cart.find((l) => l.productId === line.productId);
      const next = { ...(existing ?? line), qty: Math.min(500, Math.floor(qty)) };
      return { ...s, cart: existing ? s.cart.map((l) => (l.productId === line.productId ? next : l)) : [...s.cart, next] };
    });
  },
  removeFromCart(productIds: string[]) {
    update((s) => ({ ...s, cart: s.cart.filter((l) => !productIds.includes(l.productId)) }));
  },
  addOrder(order: Omit<RetailerOrder, "id" | "createdAt" | "status">) {
    const full: RetailerOrder = { ...order, id: uid(), createdAt: now(), status: "talep" };
    update((s) => ({ ...s, orders: [full, ...s.orders] }));
    return full;
  },
  /** Demo siparişini bir sonraki aşamaya taşır (sunum kontrolü) ve bildirim düşer. */
  advanceOrder(orderId: string) {
    update((s) => {
      const o = s.orders.find((x) => x.id === orderId);
      if (!o) return s;
      const i = ORDER_STEPS.indexOf(o.status);
      if (i >= ORDER_STEPS.length - 1) return s;
      const status = ORDER_STEPS[i + 1];
      const notice: RetailerNotice = {
        id: uid(),
        kind: "order",
        title: `Sipariş ${o.publicCode}: ${ORDER_STEP_LABELS[status]}`,
        body:
          status === "teslim"
            ? `${o.wholesalerName} siparişinizi teslim etti. Toptancıyı puanlayabilirsiniz.`
            : `${o.wholesalerName} siparişinizi "${ORDER_STEP_LABELS[status]}" olarak işaretledi.`,
        at: now(),
        read: false,
        href: "/isletme/siparislerim",
      };
      return {
        ...s,
        orders: s.orders.map((x) => (x.id === orderId ? { ...x, status } : x)),
        notices: [notice, ...s.notices],
      };
    });
  },

  pushNotices(items: Omit<RetailerNotice, "id" | "at" | "read">[]) {
    const fresh = items.map((n) => ({ ...n, id: uid(), at: now(), read: false }));
    update((s) => ({ ...s, notices: [...fresh, ...s.notices] }));
    return fresh;
  },
  markAllRead() {
    update((s) => ({ ...s, notices: s.notices.map((n) => (n.read ? n : { ...n, read: true })) }));
  },
  clearNotices() {
    update((s) => ({ ...s, notices: [] }));
  },

  /** Plan §4.4: yalnızca teslim edilmiş, daha önce puanlanmamış siparişe. */
  addReview(orderId: string, stars: number, comment: string): boolean {
    const s = read();
    const order = s.orders.find((o) => o.id === orderId);
    if (!order || order.status !== "teslim") return false;
    if (s.reviews.some((r) => r.orderId === orderId)) return false;
    if (!Number.isInteger(stars) || stars < 1 || stars > 5) return false;
    write({
      ...s,
      reviews: [
        ...s.reviews,
        { orderId, wholesalerId: order.wholesalerId, stars, comment: comment.trim().slice(0, 280), at: now() },
      ],
    });
    return true;
  },
};
