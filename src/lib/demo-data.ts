// Demo verisinin saf (veritabanına dokunmayan) kısmı.
// Hem scripts/seed.ts hem de panelin "Örnek kataloğu yükle" route'u kullanır.

export const DEMO_SLUG = "demo-bijuteri";

// ---------------------------------------------------------------------
// Tekrarlanabilir rastgelelik (reset-demo aynı başlangıç durumunu üretsin)
// ---------------------------------------------------------------------
export function rng(seed: number) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: (min: number, max: number) => min + Math.floor(next() * (max - min + 1)),
    pick: <T>(arr: readonly T[]) => arr[Math.floor(next() * arr.length)],
    shuffle: <T>(arr: readonly T[]) => {
      const out = [...arr];
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [out[i], out[j]] = [out[j], out[i]];
      }
      return out;
    },
  };
}

// ---------------------------------------------------------------------
// Sabit demo verisi (hepsi kurgusal)
// ---------------------------------------------------------------------
export const WHOLESALER = {
  name: "Demo Bijuteri",
  slug: DEMO_SLUG,
  whatsapp_phone: "905550000000", // sahte
  iban: "TR00 0000 0000 0000 0000 0000 00", // açıkça sahte
  iban_holder: "Demo Bijuteri Tic. (örnek)",
};

export const BRANCHES = [
  { key: "merkez", name: "Eminönü Merkez", short_name: "Merkez", sort_order: 1 },
  { key: "mahmutpasa", name: "Mahmutpaşa", short_name: "Mahmutpaşa", sort_order: 2 },
] as const;
export type BranchKey = (typeof BRANCHES)[number]["key"];

export const STAFF: { display_name: string; branch: BranchKey }[] = [
  { display_name: "Ayşe", branch: "merkez" },
  { display_name: "Mehmet", branch: "merkez" },
  { display_name: "Zeynep", branch: "mahmutpasa" },
];

export const CATEGORIES = ["Küpe", "Kolye", "Bileklik", "Yüzük", "Saç aksesuarı"] as const;

/** Kategoriye göre düzine fiyat aralığı (TL). Sonuç 10'un katı. */
const PRICE_RANGE: Record<string, [number, number]> = {
  Küpe: [180, 450],
  Kolye: [350, 900],
  Bileklik: [250, 650],
  Yüzük: [200, 500],
  "Saç aksesuarı": [180, 400],
  Diğer: [180, 600],
};

export function priceFor(category: string, r: ReturnType<typeof rng>): number {
  const [min, max] = PRICE_RANGE[category] ?? PRICE_RANGE["Diğer"];
  return r.int(min / 10, max / 10) * 10;
}

/** seed-images/ klasörü boşsa kullanılan yedek ürün listesi (yer tutucu görsellerle). */
export const FALLBACK_PRODUCTS: { code: string; name: string; category: string }[] = [
  { code: "BK-001", name: "Pembe inci küpe", category: "Küpe" },
  { code: "BK-002", name: "Altın halka küpe", category: "Küpe" },
  { code: "BK-003", name: "Taşlı damla küpe", category: "Küpe" },
  { code: "BK-004", name: "Gümüş yıldız küpe", category: "Küpe" },
  { code: "BK-005", name: "Uzun zincir küpe", category: "Küpe" },
  { code: "BK-006", name: "Sedef çiçek küpe", category: "Küpe" },
  { code: "BK-007", name: "Mini top küpe", category: "Küpe" },
  { code: "BK-008", name: "Renkli boncuk küpe", category: "Küpe" },
  { code: "BK-009", name: "Kalpli ince kolye", category: "Kolye" },
  { code: "BK-010", name: "İnci dizi kolye", category: "Kolye" },
  { code: "BK-011", name: "Harf uçlu kolye", category: "Kolye" },
  { code: "BK-012", name: "Nazar boncuklu kolye", category: "Kolye" },
  { code: "BK-013", name: "Katmanlı zincir kolye", category: "Kolye" },
  { code: "BK-014", name: "Ay yıldız kolye", category: "Kolye" },
  { code: "BK-015", name: "Taşlı gerdanlık", category: "Kolye" },
  { code: "BK-016", name: "Doğal taş bileklik", category: "Bileklik" },
  { code: "BK-017", name: "Altın kaplama kelepçe", category: "Bileklik" },
  { code: "BK-018", name: "İp örgü bileklik", category: "Bileklik" },
  { code: "BK-019", name: "Charm bileklik", category: "Bileklik" },
  { code: "BK-020", name: "İnce zincir bileklik", category: "Bileklik" },
  { code: "BK-021", name: "Boncuklu esnek bileklik", category: "Bileklik" },
  { code: "BK-022", name: "Halhal", category: "Bileklik" },
  { code: "BK-023", name: "Tek taş yüzük", category: "Yüzük" },
  { code: "BK-024", name: "Ayarlanabilir yaprak yüzük", category: "Yüzük" },
  { code: "BK-025", name: "Burgu yüzük", category: "Yüzük" },
  { code: "BK-026", name: "Mühür yüzük", category: "Yüzük" },
  { code: "BK-027", name: "İnce set yüzük (3'lü)", category: "Yüzük" },
  { code: "BK-028", name: "Renkli taşlı yüzük", category: "Yüzük" },
  { code: "BK-029", name: "İncili toka", category: "Saç aksesuarı" },
  { code: "BK-030", name: "Kadife scrunchie", category: "Saç aksesuarı" },
  { code: "BK-031", name: "Mandal toka", category: "Saç aksesuarı" },
  { code: "BK-032", name: "Taşlı taç", category: "Saç aksesuarı" },
  { code: "BK-033", name: "Fiyonklu toka", category: "Saç aksesuarı" },
  { code: "BK-034", name: "Saten saç bandı", category: "Saç aksesuarı" },
  { code: "BK-035", name: "Metal çıtçıt toka", category: "Saç aksesuarı" },
  { code: "BK-036", name: "Çiçekli pens seti", category: "Saç aksesuarı" },
];

/** Demoda Merkez'de "tükendi" yapılacak ürün. */
export const HERO_CODE = "BK-001";

// ---------------------------------------------------------------------
// Başlangıç stok planı
// ---------------------------------------------------------------------
export type StockPlanRow = {
  product_id: string;
  branch: BranchKey;
  status: "var" | "az" | "yok";
  quantity_dozen: number | null;
  location_code: string | null;
  age_minutes: number; // updated_at = şimdi - age_minutes
  updated_by_name: string;
};

const SHELF_BY_CATEGORY: Record<string, string> = {
  Küpe: "A",
  Kolye: "B",
  Bileklik: "C",
};

/**
 * Demo hikâyesi için bilerek dağıtılmış stok:
 *   ~%55 iki şubede var · ~%15 sadece Mahmutpaşa · ~%15 bir şubede az
 *   ~%10 iki şubede yok · ~%5 var ama 4 gün önce güncellenmiş (bayat)
 *   BK-001: iki şubede var, Merkez rafı A-01-1, 10 dk önce
 *   ~%70 raf adresi var, ~%20 miktar biliniyor, yaşlar 5 dk – 30 saat
 * Aynı ürün listesi için her zaman aynı sonucu verir.
 */
export function planStock(
  products: { id: string; code: string; category: string }[],
): StockPlanRow[] {
  const r = rng(20261212);
  const sorted = [...products].sort((a, b) => a.code.localeCompare(b.code));
  const hero = sorted.find((p) => p.code === HERO_CODE);
  const others = r.shuffle(sorted.filter((p) => p.code !== HERO_CODE));

  const n = others.length;
  const cut = (pct: number) => Math.round(n * pct);
  const bounds = {
    both: cut(0.55),
    onlyMp: cut(0.55) + cut(0.15),
    az: cut(0.55) + cut(0.15) + cut(0.15),
    none: cut(0.55) + cut(0.15) + cut(0.15) + cut(0.1),
  };

  const staffOf = (branch: BranchKey) => STAFF.filter((s) => s.branch === branch).map((s) => s.display_name);
  const usedLocations = new Set<string>();
  const location = (category: string, branch: BranchKey): string | null => {
    if (r.next() >= 0.75) return null; // ~%70 raf adresli (BK-001 sabit)
    const wall = SHELF_BY_CATEGORY[category] ?? "D";
    for (let tries = 0; tries < 30; tries++) {
      const code = `${wall}-${String(r.int(1, 6)).padStart(2, "0")}-${r.int(1, 5)}`;
      if (!usedLocations.has(`${branch}:${code}`)) {
        usedLocations.add(`${branch}:${code}`);
        return code;
      }
    }
    return null;
  };
  const quantity = (status: string) =>
    status !== "yok" && r.next() < 0.28 ? (status === "az" ? r.int(1, 2) : r.int(3, 20)) : null;
  const age = () => r.int(5, 30 * 60);

  const rows: StockPlanRow[] = [];
  const push = (
    p: { id: string; category: string },
    branch: BranchKey,
    status: StockPlanRow["status"],
    opts: Partial<StockPlanRow> = {},
  ) =>
    rows.push({
      product_id: p.id,
      branch,
      status,
      quantity_dozen: opts.quantity_dozen !== undefined ? opts.quantity_dozen : quantity(status),
      location_code: opts.location_code !== undefined ? opts.location_code : location(p.category, branch),
      age_minutes: opts.age_minutes ?? age(),
      updated_by_name: r.pick(staffOf(branch)),
    });

  if (hero) {
    usedLocations.add("merkez:A-01-1");
    push(hero, "merkez", "var", { location_code: "A-01-1", age_minutes: 10, quantity_dozen: null });
    push(hero, "mahmutpasa", "var", { quantity_dozen: null, age_minutes: 120 });
  }

  others.forEach((p, i) => {
    if (i < bounds.both) {
      push(p, "merkez", "var");
      push(p, "mahmutpasa", "var");
    } else if (i < bounds.onlyMp) {
      push(p, "merkez", "yok");
      push(p, "mahmutpasa", "var");
    } else if (i < bounds.az) {
      const azBranch: BranchKey = r.next() < 0.5 ? "merkez" : "mahmutpasa";
      push(p, azBranch, "az");
      // Çoğunda diğer şube boş: katalogda "Son düzineler" görünsün.
      push(p, azBranch === "merkez" ? "mahmutpasa" : "merkez", r.next() < 0.25 ? "var" : "yok");
    } else if (i < bounds.none) {
      push(p, "merkez", "yok");
      push(p, "mahmutpasa", "yok");
    } else {
      // Bayat: 4 gün önce "var" denmiş, kimse teyit etmemiş.
      push(p, "merkez", "var", { age_minutes: 4 * 24 * 60 + r.int(0, 120) });
      push(p, "mahmutpasa", "var", { age_minutes: 4 * 24 * 60 + r.int(0, 120) });
    }
  });

  return rows;
}

