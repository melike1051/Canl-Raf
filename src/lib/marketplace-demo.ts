// Küçük işletme (perakende) tarafının pazar yeri verisi — pazar-yeri-plan.md §4 ve §6.
// Demo Bijuteri gerçek kataloğa bağlıdır (Supabase açıksa canlı ürün, stok ve sipariş API'si).
// Diğer toptancılar kurgusal örnek işletmelerdir; ürünleri ve puanları sabittir.

import { DEMO_SLUG, FALLBACK_PRODUCTS, priceFor, rng } from "./demo-data";
import { normalizeForSearch } from "./format";
import type { StockStatus } from "./stock";

export const MARKET_CATEGORIES = ["Küpe", "Kolye", "Bileklik", "Yüzük", "Saç aksesuarı"] as const;

export type MarketWholesaler = {
  id: string;
  name: string;
  /** Gerçek katalog slug'ı: yalnızca canlı kataloğu olan toptancıda dolu. */
  slug?: string;
  district: string;
  branchCount: number;
  categories: string[];
  about: string;
  whatsapp: string;
  /** Örnek puan özeti (gerçek değerlendirme değildir). */
  rating: number;
  ratingCount: number;
  /** Yönetici onayı (plan §3). Onaysız toptancı listelenmez. */
  approved: boolean;
  /** Ücretli öne çıkarma paketi var mı (plan §6). Uygunluk ayrıca kontrol edilir. */
  promoted: boolean;
  /** Son stok güncellemesinden bu yana geçen saat (örnek). */
  updatedHoursAgo: number;
  /** En yeni ürünün yaşı, gün (sıralama için). */
  newestProductDays: number;
  /** Bildirim olaylarında kullanılan örnek ürünler. */
  sampleNewProduct: string;
  sampleLowStock: { product: string; branch: string };
};

export type MarketProduct = {
  id: string;
  wholesalerId: string;
  code: string;
  name: string;
  category: string;
  price_per_dozen: number | null;
  status: StockStatus;
  /** "Merkez: az · Mahmutpaşa: var" gibi kısa şube özeti. */
  branchNote: string;
  imageUrl: string | null;
  isNew: boolean;
};

export const MARKET_WHOLESALERS: MarketWholesaler[] = [
  {
    id: "demo-bijuteri",
    name: "Demo Bijuteri",
    slug: DEMO_SLUG,
    district: "Eminönü",
    branchCount: 2,
    categories: ["Küpe", "Kolye", "Bileklik", "Yüzük", "Saç aksesuarı"],
    about: "Eminönü Merkez ve Mahmutpaşa şubeleri. Stok şubelerde canlı güncellenir.",
    whatsapp: "905550000000",
    rating: 4.7,
    ratingCount: 128,
    approved: true,
    promoted: true,
    updatedHoursAgo: 1,
    newestProductDays: 2,
    sampleNewProduct: "BK-037 Taşlı halka küpe",
    sampleLowStock: { product: "BK-010 İnci dizi kolye", branch: "Merkez" },
  },
  {
    id: "ornek-sedef",
    name: "Örnek Sedef Aksesuar",
    district: "Mahmutpaşa",
    branchCount: 1,
    categories: ["Saç aksesuarı", "Küpe"],
    about: "Toka, taç ve sedef küpe. Haftada iki gün yeni model.",
    whatsapp: "905550000001",
    rating: 4.4,
    ratingCount: 61,
    approved: true,
    promoted: false,
    updatedHoursAgo: 5,
    newestProductDays: 1,
    sampleNewProduct: "SA-112 Saten fiyonk toka",
    sampleLowStock: { product: "SA-087 İncili mandal toka", branch: "Mahmutpaşa" },
  },
  {
    id: "ornek-boncuk",
    name: "Örnek Boncuk Toptan",
    district: "Tahtakale",
    branchCount: 1,
    categories: ["Bileklik", "Kolye"],
    about: "Doğal taş, nazar ve boncuk bileklik; karışık seri satış.",
    whatsapp: "905550000002",
    rating: 4.1,
    ratingCount: 37,
    approved: true,
    promoted: true,
    updatedHoursAgo: 20,
    newestProductDays: 6,
    sampleNewProduct: "BT-205 Nazar boncuklu bileklik",
    sampleLowStock: { product: "BT-118 Doğal taş bileklik", branch: "Tahtakale" },
  },
  {
    id: "ornek-yuzuk",
    name: "Örnek Yüzük Atölyesi",
    district: "Kapalıçarşı",
    branchCount: 1,
    categories: ["Yüzük"],
    about: "Kendi atölyesinde üretim; ayarlanabilir ve set yüzük.",
    whatsapp: "905550000003",
    rating: 4.8,
    ratingCount: 19,
    approved: true,
    promoted: false,
    updatedHoursAgo: 30,
    newestProductDays: 4,
    sampleNewProduct: "YA-031 Ayarlanabilir dalga yüzük",
    sampleLowStock: { product: "YA-014 İnce set yüzük", branch: "Atölye" },
  },
  {
    id: "ornek-celik",
    name: "Örnek Çelik Takı",
    district: "Eminönü",
    branchCount: 2,
    categories: ["Kolye", "Bileklik", "Küpe"],
    about: "Kararmayan çelik takı. Pazar yerine yeni katıldı.",
    whatsapp: "905550000004",
    rating: 5,
    ratingCount: 2,
    approved: true,
    promoted: false,
    updatedHoursAgo: 3,
    newestProductDays: 0,
    sampleNewProduct: "CT-044 Çelik baget kolye",
    sampleLowStock: { product: "CT-012 Çelik halka küpe", branch: "Eminönü" },
  },
  {
    // Paketi var ama 7 günden uzun süredir stok güncellemedi → kural 5 gereği öne çıkamaz.
    id: "ornek-gelin",
    name: "Örnek Gelin Aksesuar",
    district: "Mahmutpaşa",
    branchCount: 1,
    categories: ["Saç aksesuarı", "Kolye"],
    about: "Gelin tacı, saç tokası ve gerdanlık.",
    whatsapp: "905550000005",
    rating: 4.2,
    ratingCount: 24,
    approved: true,
    promoted: true,
    updatedHoursAgo: 24 * 9,
    newestProductDays: 20,
    sampleNewProduct: "GA-090 Kristal gelin tacı",
    sampleLowStock: { product: "GA-021 İncili gelin tokası", branch: "Mahmutpaşa" },
  },
  {
    // Başvurusu yönetici onayı bekliyor → pazar yerinde görünmez.
    id: "ornek-basvuru",
    name: "Örnek Başvuru Takı",
    district: "Laleli",
    branchCount: 1,
    categories: ["Küpe"],
    about: "Onay bekliyor.",
    whatsapp: "905550000006",
    rating: 0,
    ratingCount: 0,
    approved: false,
    promoted: false,
    updatedHoursAgo: 2,
    newestProductDays: 0,
    sampleNewProduct: "",
    sampleLowStock: { product: "", branch: "" },
  },
];

export function getWholesaler(id: string): MarketWholesaler | undefined {
  return MARKET_WHOLESALERS.find((w) => w.id === id && w.approved);
}

// ---------------------------------------------------------------------
// Örnek ürünler
// ---------------------------------------------------------------------
const SAMPLE_NAMES: Record<string, string[]> = {
  Küpe: ["Sedef yaprak küpe", "Mini halka küpe", "İnci sallantı küpe", "Taşlı çivi küpe", "Çelik halka küpe", "Kalp küpe"],
  Kolye: ["Baget taşlı kolye", "İnce zincir kolye", "Nazar uçlu kolye", "Madalyon kolye", "Kristal gerdanlık", "Harf kolye"],
  Bileklik: ["Doğal taş bileklik", "Nazar boncuklu bileklik", "Örgü bileklik", "Çelik kelepçe", "Charm bileklik", "Kristal bileklik"],
  Yüzük: ["Ayarlanabilir dalga yüzük", "İnce set yüzük", "Taşlı tek yüzük", "Burgu yüzük", "Mühür yüzük", "Kalp yüzük"],
  "Saç aksesuarı": ["Saten fiyonk toka", "İncili mandal toka", "Kristal taç", "Kadife saç bandı", "Çiçekli pens", "Metal toka"],
};

const PREFIX: Record<string, string> = {
  "ornek-sedef": "SA",
  "ornek-boncuk": "BT",
  "ornek-yuzuk": "YA",
  "ornek-celik": "CT",
  "ornek-gelin": "GA",
};

const STATUS_CYCLE: StockStatus[] = ["var", "var", "az", "var", "yok", "var"];

function sampleProducts(w: MarketWholesaler, seed: number): MarketProduct[] {
  const r = rng(seed);
  const out: MarketProduct[] = [];
  let n = 1;
  for (const category of w.categories) {
    const count = w.categories.length === 1 ? 6 : 4;
    for (const name of SAMPLE_NAMES[category].slice(0, count)) {
      const status = STATUS_CYCLE[(n + seed) % STATUS_CYCLE.length];
      const code = `${PREFIX[w.id] ?? "XX"}-${String(n * 7 + 3).padStart(3, "0")}`;
      out.push({
        id: `${w.id}:${code}`,
        wholesalerId: w.id,
        code,
        name,
        category,
        price_per_dozen: priceFor(category, r),
        status,
        branchNote: status === "az" ? `${w.district}: son düzineler` : status === "yok" ? "Şu an tükendi" : `${w.district}: var`,
        imageUrl: null,
        isNew: n <= 2,
      });
      n++;
    }
  }
  return out;
}

/** Demo Bijuteri'nin canlı katalog okunamadığında kullanılan örnek ürünleri. */
function demoBijuteriFallback(): MarketProduct[] {
  const r = rng(42);
  return FALLBACK_PRODUCTS.map((p, i) => {
    const status = STATUS_CYCLE[i % STATUS_CYCLE.length];
    return {
      id: `demo-bijuteri:${p.code}`,
      wholesalerId: "demo-bijuteri",
      code: p.code,
      name: p.name,
      category: p.category,
      price_per_dozen: priceFor(p.category, r),
      status,
      branchNote: status === "az" ? "Merkez: az · Mahmutpaşa: var" : status === "yok" ? "İki şubede tükendi" : "Merkez · Mahmutpaşa",
      imageUrl: null,
      isNew: i >= FALLBACK_PRODUCTS.length - 2,
    };
  });
}

const SAMPLE_CACHE = new Map<string, MarketProduct[]>();

/** Toptancının örnek ürünleri (Demo Bijuteri için canlı katalog yoksa yedek liste). */
export function sampleProductsFor(wholesalerId: string): MarketProduct[] {
  if (!SAMPLE_CACHE.has(wholesalerId)) {
    const w = MARKET_WHOLESALERS.find((x) => x.id === wholesalerId);
    const list = !w ? [] : w.id === "demo-bijuteri" ? demoBijuteriFallback() : sampleProducts(w, w.name.length);
    SAMPLE_CACHE.set(wholesalerId, list);
  }
  return SAMPLE_CACHE.get(wholesalerId)!;
}

export function productCountOf(w: MarketWholesaler): number {
  return sampleProductsFor(w.id).length;
}

// ---------------------------------------------------------------------
// Keşfet: filtre, sıralama ve Sponsorlu kuralları (plan §4.1, §6)
// ---------------------------------------------------------------------
export type SortKey = "uygun" | "puan" | "yeni" | "urun";

export const SORT_LABELS: Record<SortKey, string> = {
  uygun: "Size uygun",
  puan: "Puan",
  yeni: "En yeni ürün",
  urun: "En çok ürün",
};

export type ExploreFilter = {
  query: string;
  category: string | null;
  district: string | null;
  updatedToday: boolean;
  minRating: number;
  sort: SortKey;
};

export const DEFAULT_FILTER: ExploreFilter = {
  query: "",
  category: null,
  district: null,
  updatedToday: false,
  minRating: 0,
  sort: "uygun",
};

/** Puan ortalaması en az 3 değerlendirmeden sonra gösterilir (plan §4.4). */
export const MIN_REVIEWS_FOR_RATING = 3;
/** Öne çıkmak için en düşük puan (plan §6 kural 5). */
export const PROMOTION_MIN_RATING = 4;
/** Sayfa başına en fazla sponsorlu kart (plan §6 kural 2). */
export const MAX_SPONSORED = 2;

export type RatingSummary = { avg: number; count: number };

export function hasRating(r: RatingSummary): boolean {
  return r.count >= MIN_REVIEWS_FOR_RATING;
}

export function listedWholesalers(): MarketWholesaler[] {
  return MARKET_WHOLESALERS.filter((w) => w.approved);
}

export const DISTRICTS = [...new Set(listedWholesalers().map((w) => w.district))].sort((a, b) => a.localeCompare(b, "tr"));

function matchesQuery(w: MarketWholesaler, q: string): boolean {
  if (!q) return true;
  const hay = [w.name, w.district, w.about, ...w.categories, ...sampleProductsFor(w.id).map((p) => `${p.code} ${p.name}`)]
    .map(normalizeForSearch)
    .join(" ");
  return normalizeForSearch(q)
    .split(/\s+/)
    .every((t) => hay.includes(t));
}

export function applyFilter(
  list: MarketWholesaler[],
  f: ExploreFilter,
  ratingOf: (w: MarketWholesaler) => RatingSummary,
): MarketWholesaler[] {
  return list.filter((w) => {
    if (f.category && !w.categories.includes(f.category)) return false;
    if (f.district && w.district !== f.district) return false;
    if (f.updatedToday && w.updatedHoursAgo > 24) return false;
    if (f.minRating > 0) {
      const r = ratingOf(w);
      if (!hasRating(r) || r.avg < f.minRating) return false;
    }
    return matchesQuery(w, f.query);
  });
}

/** "Size uygun": kategori eşleşmesi + puan + canlılık. Sponsorluk hesaba katılmaz. */
export function fitScore(w: MarketWholesaler, myCategories: string[], r: RatingSummary): number {
  const overlap = w.categories.filter((c) => myCategories.includes(c)).length;
  const rating = hasRating(r) ? r.avg : 3.5;
  const live = w.updatedHoursAgo <= 24 ? 1 : w.updatedHoursAgo <= 72 ? 0.4 : 0;
  return overlap * 1.5 + rating + live;
}

export function sortWholesalers(
  list: MarketWholesaler[],
  sort: SortKey,
  myCategories: string[],
  ratingOf: (w: MarketWholesaler) => RatingSummary,
): MarketWholesaler[] {
  const key = (w: MarketWholesaler): number => {
    switch (sort) {
      case "puan": {
        const r = ratingOf(w);
        return hasRating(r) ? r.avg : 0;
      }
      case "yeni":
        return -w.newestProductDays;
      case "urun":
        return productCountOf(w);
      default:
        return fitScore(w, myCategories, ratingOf(w));
    }
  };
  return [...list].sort((a, b) => key(b) - key(a) || a.name.localeCompare(b.name, "tr"));
}

/** Plan §6 kural 5: onaylı, son 7 günde stok güncellemiş, puanı eşiğin altında olmayan. */
export function promotionEligible(w: MarketWholesaler, r: RatingSummary): boolean {
  if (!w.approved || !w.promoted) return false;
  if (w.updatedHoursAgo > 24 * 7) return false;
  if (hasRating(r) && r.avg < PROMOTION_MIN_RATING) return false;
  return true;
}

/**
 * Sponsorlu yerleşim: kural 4 gereği yalnızca filtrelenmiş (alakalı) listeden seçilir,
 * en fazla 2 kart. Organik liste ayrı sıralanır; sponsorluk onu değiştirmez (kural 3).
 */
export function pickSponsored(
  filtered: MarketWholesaler[],
  ratingOf: (w: MarketWholesaler) => RatingSummary,
): MarketWholesaler[] {
  return filtered.filter((w) => promotionEligible(w, ratingOf(w))).slice(0, MAX_SPONSORED);
}

export const LOW_STOCK_DISCLAIMER = "Stok değişebilir; toptancı siparişte teyit eder.";

export function updatedLabel(hours: number): string {
  if (hours <= 1) return "Son 1 saatte güncellendi";
  if (hours < 24) return `Bugün güncellendi · ${hours} saat önce`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "Dün güncellendi" : `${days} gün önce güncellendi`;
}
