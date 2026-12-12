// Dosya adından ürün kodu, adı ve (varsa) fiyatı çıkarır.
// Drive içe aktarma, toplu yükleme ve seed ortak kullanır.
//   "BK-001 Pembe inci küpe.jpg"        → { code: "BK-001", name: "Pembe inci küpe", price: null }
//   "BK-001 Pembe inci küpe 240TL.jpg"  → { code: "BK-001", name: "Pembe inci küpe", price: 240 }
//   "BK001_Altın halka.png"             → { code: "BK001",  name: "Altın halka", price: null }
//   "IMG_2041.jpg"                      → { code: null,     name: "IMG 2041", price: null }

export type ParsedFileName = { code: string | null; name: string; price: number | null };

const CODE_RE = /^([A-Za-zÇĞİÖŞÜçğıöşü]{1,6}-?\d{1,6})(?:[\s_\-–.]+(.*))?$/;
// Sondaki fiyat: "240TL", "240 tl", "₺240", "240₺", "240,50 TL"
const PRICE_RE = /(?:^|[\s_\-–])(?:₺\s*(\d{1,6}(?:[.,]\d{1,2})?)|(\d{1,6}(?:[.,]\d{1,2})?)\s*(?:tl|₺))$/i;

export function parseFileName(fileName: string): ParsedFileName {
  let base = fileName
    .normalize("NFC")
    .replace(/\.[a-z0-9]{2,5}$/i, "") // uzantı
    .replace(/_/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  let price: number | null = null;
  const priceMatch = base.match(PRICE_RE);
  if (priceMatch) {
    price = Number((priceMatch[1] ?? priceMatch[2]).replace(",", "."));
    base = base.slice(0, priceMatch.index).replace(/[\s\-–]+$/, "").trim();
  }

  const match = base.match(CODE_RE);
  if (match && !/^img\s?\d/i.test(base)) {
    const code = match[1].toLocaleUpperCase("tr-TR");
    const name = (match[2] ?? "").trim();
    return { code, name: name || code, price };
  }
  return { code: null, name: base || "Adsız ürün", price };
}

/** Kodu olmayan ürünler için otomatik kod: IMP-001, IMP-002 ... */
export function autoCode(index: number, prefix = "IMP"): string {
  return `${prefix}-${String(index).padStart(3, "0")}`;
}
