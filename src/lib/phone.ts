/**
 * Türkiye telefonunu wa.me biçimine getirir (sadece rakam, ülke koduyla).
 *   "0555 000 00 00" → "905550000000",  "5550000000" → "905550000000",  "+90 555..." → "90555..."
 * Geçersizse null.
 */
export function normalizePhone(input: string): string | null {
  let digits = input.replace(/\D/g, "");
  if (digits.startsWith("00")) digits = digits.slice(2);
  if (digits.length === 11 && digits.startsWith("0")) digits = `9${digits}`;
  else if (digits.length === 10 && digits.startsWith("5")) digits = `90${digits}`;
  return digits.length >= 10 && digits.length <= 13 ? digits : null;
}
