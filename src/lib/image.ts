// Ürün görselleri: sıkıştırma ve yer tutucu üretimi (sharp, sadece sunucu/betik).

import sharp from "sharp";

import { rng } from "./demo-data";

/** Her fotoğraf en fazla 1200 px, JPEG %80. Telefon fotoğrafları ~10 kat küçülür. */
export async function compressImage(input: Buffer): Promise<Buffer> {
  return sharp(input, { failOn: "error" })
    .rotate() // EXIF yönü
    .resize(1200, 1200, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" }) // saydam PNG'ler siyah olmasın
    .jpeg({ quality: 80, mozjpeg: true })
    .toBuffer();
}

const CATEGORY_COLORS: Record<string, [string, string]> = {
  Küpe: ["#F6E3E8", "#B0476A"],
  Kolye: ["#F4ECD6", "#A6801C"],
  Bileklik: ["#E3EEE6", "#3D7A55"],
  Yüzük: ["#E6E4F2", "#5B4E9E"],
  "Saç aksesuarı": ["#F3E6DC", "#A0593A"],
  Diğer: ["#ECE7E1", "#6B5B60"],
};

function escapeXml(s: string) {
  return s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

/** Gerçek fotoğraf yokken kullanılan, açıkça "örnek" yazan yer tutucu. */
export async function placeholderImage(code: string, name: string, category: string): Promise<Buffer> {
  const [bg, fg] = CATEGORY_COLORS[category] ?? CATEGORY_COLORS["Diğer"];
  const seed = [...code].reduce((a, c) => a + c.charCodeAt(0), 0);
  const r = rng(seed);
  const beads = Array.from({ length: 7 }, (_, i) => {
    const angle = Math.PI * (0.15 + (0.7 * i) / 6);
    const cx = 400 - Math.cos(angle) * 190;
    const cy = 250 + Math.sin(angle) * 190;
    return `<circle cx="${cx.toFixed(0)}" cy="${cy.toFixed(0)}" r="${r.int(16, 30)}" fill="${fg}" opacity="${(0.55 + r.next() * 0.45).toFixed(2)}"/>`;
  }).join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="800">
    <rect width="800" height="800" fill="${bg}"/>
    <path d="M210 250 Q400 ${520 + r.int(-30, 30)} 590 250" stroke="${fg}" stroke-width="6" fill="none" opacity="0.5"/>
    ${beads}
    <text x="400" y="610" font-family="Helvetica, Arial, sans-serif" font-size="44" font-weight="700" fill="${fg}" text-anchor="middle">${escapeXml(code)}</text>
    <text x="400" y="665" font-family="Helvetica, Arial, sans-serif" font-size="34" fill="#2a1a20" text-anchor="middle">${escapeXml(name)}</text>
    <text x="400" y="760" font-family="Helvetica, Arial, sans-serif" font-size="22" fill="#6b5b60" text-anchor="middle">örnek görsel</text>
  </svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 82 }).toBuffer();
}
