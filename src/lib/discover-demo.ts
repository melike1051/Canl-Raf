// /kesfet demo ekranının SABİT örnek verisi. Hiçbir şey veritabanına yazılmaz.
// Ürün kodları ve adları seed'deki örnek katalogla (FALLBACK_PRODUCTS) aynıdır; böylece
// yerel/sahte Supabase açıksa gerçek katalog görseli, fiyatı ve şube durumu kullanılabilir.
// Benzerlik oranları, toptancılar ve puanlar tamamen kurgusaldır.

import { DEMO_SLUG, FALLBACK_PRODUCTS } from "./demo-data";
import type { StockStatus } from "./stock";

export type DemoBranch = { short_name: string; status: StockStatus };

export type DemoProduct = {
  code: string;
  name: string;
  category: string;
  /** Katalog okunamazsa gösterilen örnek düzine fiyatı. */
  price_per_dozen: number;
  /** Katalog okunamazsa gösterilen örnek şube durumu. */
  branches: DemoBranch[];
};

const MOCK_PRICE: Record<string, number> = {
  "BK-001": 240, "BK-002": 210, "BK-003": 320, "BK-004": 260, "BK-006": 280, "BK-007": 190,
  "BK-009": 420, "BK-010": 560, "BK-011": 390, "BK-013": 610, "BK-014": 450,
  "BK-016": 330, "BK-017": 480, "BK-019": 410, "BK-020": 290,
  "BK-023": 260, "BK-025": 230, "BK-026": 340, "BK-028": 280,
  "BK-029": 220, "BK-031": 200, "BK-032": 360, "BK-033": 190,
};

const MOCK_BRANCHES: Record<string, DemoBranch[]> = {
  var2: [{ short_name: "Merkez", status: "var" }, { short_name: "Mahmutpaşa", status: "var" }],
  mpOnly: [{ short_name: "Merkez", status: "yok" }, { short_name: "Mahmutpaşa", status: "var" }],
  azMerkez: [{ short_name: "Merkez", status: "az" }, { short_name: "Mahmutpaşa", status: "var" }],
  merkezOnly: [{ short_name: "Merkez", status: "var" }, { short_name: "Mahmutpaşa", status: "yok" }],
};

function product(code: string, stock: keyof typeof MOCK_BRANCHES): DemoProduct {
  const base = FALLBACK_PRODUCTS.find((p) => p.code === code);
  if (!base) throw new Error(`Örnek ürün yok: ${code}`);
  return { ...base, price_per_dozen: MOCK_PRICE[code] ?? 250, branches: MOCK_BRANCHES[stock] };
}

// ---------------------------------------------------------------------
// Görselden ürün bulma (Pro) — sabit örnek sonuçlar
// ---------------------------------------------------------------------
export type VisualMatch = { product: DemoProduct; similarity: number };

/** Kullanıcı fotoğrafın kategorisini seçer; sonuçlar o kategorinin sabit örnek listesidir. */
export const VISUAL_RESULTS: Record<string, VisualMatch[]> = {
  Küpe: [
    { product: product("BK-001", "var2"), similarity: 92 },
    { product: product("BK-006", "azMerkez"), similarity: 84 },
    { product: product("BK-003", "mpOnly"), similarity: 77 },
    { product: product("BK-007", "var2"), similarity: 69 },
  ],
  Kolye: [
    { product: product("BK-010", "azMerkez"), similarity: 90 },
    { product: product("BK-009", "var2"), similarity: 83 },
    { product: product("BK-013", "merkezOnly"), similarity: 74 },
    { product: product("BK-014", "var2"), similarity: 66 },
  ],
  Bileklik: [
    { product: product("BK-020", "var2"), similarity: 89 },
    { product: product("BK-019", "mpOnly"), similarity: 81 },
    { product: product("BK-017", "azMerkez"), similarity: 72 },
    { product: product("BK-016", "var2"), similarity: 64 },
  ],
  Yüzük: [
    { product: product("BK-023", "var2"), similarity: 91 },
    { product: product("BK-028", "azMerkez"), similarity: 80 },
    { product: product("BK-025", "var2"), similarity: 73 },
    { product: product("BK-026", "mpOnly"), similarity: 65 },
  ],
  "Saç aksesuarı": [
    { product: product("BK-029", "var2"), similarity: 88 },
    { product: product("BK-032", "merkezOnly"), similarity: 79 },
    { product: product("BK-033", "var2"), similarity: 71 },
    { product: product("BK-031", "azMerkez"), similarity: 63 },
  ],
};

export const VISUAL_CATEGORIES = Object.keys(VISUAL_RESULTS);

/** Fotoğrafı olmayan sunucu için hazır örnek: kataloğun kendi ürün görseli kullanılır. */
export const SAMPLE_PHOTOS: { code: string; label: string; category: string }[] = [
  { code: "BK-001", label: "İnci küpe", category: "Küpe" },
  { code: "BK-010", label: "İnci kolye", category: "Kolye" },
  { code: "BK-023", label: "Taşlı yüzük", category: "Yüzük" },
];

/** Ücretsiz planda günlük önizleme hakkı (fikir gösterimi; sayfa yenilenince sıfırlanır). */
export const FREE_DAILY_SEARCHES = 3;

// ---------------------------------------------------------------------
// Öne çıkarılan toptancılar — kurgusal örnek işletmeler
// ---------------------------------------------------------------------
export type DemoWholesaler = {
  id: string;
  name: string;
  district: string;
  categories: string[];
  productCount: number;
  /** Örnek puan (demo verisi; gerçek değerlendirme değildir). */
  rating: number;
  ratingCount: number;
  sponsored: boolean;
  /** Sadece gerçekten çalışan demo kataloğu olan toptancıda dolu. */
  catalogHref?: string;
  /** Bildirim olaylarında kullanılan örnek ürünler. */
  newProduct: string;
  lowStock: { product: string; branch: string };
};

export const DEMO_WHOLESALERS: DemoWholesaler[] = [
  {
    id: "demo-bijuteri",
    name: "Demo Bijuteri",
    district: "Eminönü · 2 şube",
    categories: ["Küpe", "Kolye", "Bileklik", "Yüzük"],
    productCount: 36,
    rating: 4.7,
    ratingCount: 128,
    sponsored: true,
    catalogHref: `/katalog/${DEMO_SLUG}`,
    newProduct: "BK-037 Taşlı halka küpe",
    lowStock: { product: "BK-010 İnci dizi kolye", branch: "Merkez" },
  },
  {
    id: "ornek-sedef",
    name: "Örnek Sedef Aksesuar",
    district: "Mahmutpaşa",
    categories: ["Saç aksesuarı", "Küpe"],
    productCount: 54,
    rating: 4.4,
    ratingCount: 61,
    sponsored: false,
    newProduct: "SA-112 Saten fiyonk toka",
    lowStock: { product: "SA-087 İncili mandal toka", branch: "Mahmutpaşa" },
  },
  {
    id: "ornek-boncuk",
    name: "Örnek Boncuk Toptan",
    district: "Tahtakale",
    categories: ["Bileklik", "Kolye"],
    productCount: 41,
    rating: 4.1,
    ratingCount: 37,
    sponsored: true,
    newProduct: "BT-205 Nazar boncuklu bileklik",
    lowStock: { product: "BT-118 Doğal taş bileklik", branch: "Tahtakale" },
  },
  {
    id: "ornek-yuzuk",
    name: "Örnek Yüzük Atölyesi",
    district: "Kapalıçarşı çevresi",
    categories: ["Yüzük"],
    productCount: 23,
    rating: 4.8,
    ratingCount: 19,
    sponsored: false,
    newProduct: "YA-031 Ayarlanabilir dalga yüzük",
    lowStock: { product: "YA-014 İnce set yüzük", branch: "Atölye" },
  },
];

// ---------------------------------------------------------------------
// Yol haritası — çalışan özellik DEĞİL
// ---------------------------------------------------------------------
export const ROADMAP = [
  {
    title: "Çok işletmeli pazar yeri",
    text: "Butik, birçok toptancının canlı kataloğunu tek yerde arar; her toptancı kendi stoğunu yönetir.",
  },
  {
    title: "Teklif toplama / teklifli satış",
    text: "Butik büyük adetli listesini paylaşır, toptancılar fiyat teklifi verir; butik teklifleri karşılaştırır.",
  },
] as const;
