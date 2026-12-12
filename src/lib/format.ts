const tl = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });

/** 1240 → "₺1.240" */
export function formatTL(value: number): string {
  return `₺${tl.format(value)}`;
}

/** "Merhaba" → "merhaba" (Türkçe kurallarıyla, arama için; İ/ı doğru) */
export function normalizeForSearch(text: string): string {
  return text.toLocaleLowerCase("tr-TR").normalize("NFC").trim();
}
