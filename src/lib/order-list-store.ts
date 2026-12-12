// Müşterinin sipariş listesi: localStorage'da, ürün kimliği → düzine.
// useSyncExternalStore ile okunur; sunucuda her zaman boş (hidrasyon farkı olmaz).

export type OrderList = Record<string, number>;

const EMPTY: OrderList = Object.freeze({}) as OrderList;
const listeners = new Set<() => void>();
const cache = new Map<string, OrderList>();

const keyOf = (slug: string) => `canliraf:liste:${slug}`;

function read(slug: string): OrderList {
  if (cache.has(slug)) return cache.get(slug)!;
  let value = EMPTY;
  try {
    const raw = localStorage.getItem(keyOf(slug));
    if (raw) {
      const parsed = JSON.parse(raw) as unknown;
      if (parsed && typeof parsed === "object") {
        value = Object.fromEntries(
          Object.entries(parsed as Record<string, unknown>).filter(
            ([, q]) => typeof q === "number" && Number.isInteger(q) && q > 0 && q <= 500,
          ),
        ) as OrderList;
      }
    }
  } catch {
    // localStorage kapalı (gizli sekme vb.) — bellek içinde devam
  }
  cache.set(slug, value);
  return value;
}

function write(slug: string, next: OrderList) {
  cache.set(slug, next);
  try {
    if (Object.keys(next).length) localStorage.setItem(keyOf(slug), JSON.stringify(next));
    else localStorage.removeItem(keyOf(slug));
  } catch {
    // yoksay
  }
  listeners.forEach((l) => l());
}

export const orderListStore = {
  subscribe(listener: () => void) {
    listeners.add(listener);
    const onStorage = (e: StorageEvent) => {
      if (e.key?.startsWith("canliraf:liste:")) {
        cache.clear();
        listener();
      }
    };
    window.addEventListener("storage", onStorage);
    return () => {
      listeners.delete(listener);
      window.removeEventListener("storage", onStorage);
    };
  },
  get: read,
  serverSnapshot: () => EMPTY,
  set(slug: string, productId: string, qty: number) {
    const current = read(slug);
    const next = { ...current };
    if (qty <= 0) delete next[productId];
    else next[productId] = Math.min(500, Math.floor(qty));
    write(slug, next);
  },
  remove(slug: string, productIds: string[]) {
    const current = read(slug);
    if (!productIds.some((id) => id in current)) return;
    const next = { ...current };
    for (const id of productIds) delete next[id];
    write(slug, next);
  },
  clear(slug: string) {
    write(slug, EMPTY);
  },
};

// Müşterinin adı ve telefonu bir sonraki sefer için hatırlanır.
const CUSTOMER_KEY = "canliraf:musteri";
export type CustomerInfo = { name: string; phone: string };

export function loadCustomer(): CustomerInfo {
  try {
    const v = JSON.parse(localStorage.getItem(CUSTOMER_KEY) ?? "{}") as Partial<CustomerInfo>;
    return { name: typeof v.name === "string" ? v.name : "", phone: typeof v.phone === "string" ? v.phone : "" };
  } catch {
    return { name: "", phone: "" };
  }
}

export function saveCustomer(info: CustomerInfo) {
  try {
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify(info));
  } catch {
    // yoksay
  }
}
