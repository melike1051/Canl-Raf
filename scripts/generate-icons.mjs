// PWA ikonlarını SVG'den üretir: node scripts/generate-icons.mjs
import sharp from "sharp";

const BORDO = "#7A1F3D";
const ALTIN = "#C9A227";
const KREM = "#FBF8F3";

// Basit işaret: bordo zemin, krem raf çizgileri, altın "canlı" noktası.
function svg({ padding }) {
  const s = 512;
  const inner = s - padding * 2;
  const x = (v) => padding + v * inner;
  const shelf = (y) =>
    `<rect x="${x(0.18)}" y="${x(y)}" width="${inner * 0.64}" height="${inner * 0.06}" rx="${inner * 0.03}" fill="${KREM}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${s}" height="${s}" viewBox="0 0 ${s} ${s}">
  <rect width="${s}" height="${s}" fill="${BORDO}"/>
  ${shelf(0.3)}${shelf(0.5)}${shelf(0.7)}
  <rect x="${x(0.18)}" y="${x(0.3)}" width="${inner * 0.06}" height="${inner * 0.46}" rx="${inner * 0.03}" fill="${KREM}"/>
  <rect x="${x(0.76)}" y="${x(0.3)}" width="${inner * 0.06}" height="${inner * 0.46}" rx="${inner * 0.03}" fill="${KREM}"/>
  <circle cx="${x(0.62)}" cy="${x(0.41)}" r="${inner * 0.07}" fill="${ALTIN}"/>
  <circle cx="${x(0.38)}" cy="${x(0.61)}" r="${inner * 0.07}" fill="${ALTIN}"/>
</svg>`;
}

const outputs = [
  { file: "icon-192.png", size: 192, padding: 24 },
  { file: "icon-512.png", size: 512, padding: 24 },
  // Maskable: içerik güvenli alanda (%80) kalsın diye daha fazla boşluk.
  { file: "icon-maskable-512.png", size: 512, padding: 72 },
  { file: "apple-touch-icon.png", size: 180, padding: 40 },
];

for (const { file, size, padding } of outputs) {
  await sharp(Buffer.from(svg({ padding }))).resize(size, size).png().toFile(`public/icons/${file}`);
  console.log("yazıldı:", file);
}
await sharp(Buffer.from(svg({ padding: 24 }))).resize(48, 48).png().toFile("src/app/icon.png");
console.log("yazıldı: src/app/icon.png");
