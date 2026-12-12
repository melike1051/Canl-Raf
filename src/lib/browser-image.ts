// Tarayıcıda fotoğrafı küçültür: en fazla 1200 px, JPEG %80.
// Telefon fotoğrafları (3–8 MB) ~200–400 KB'a iner, mağaza internetinde hızlı yüklenir.

const MAX_SIDE = 1200;

export async function compressInBrowser(file: File): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new Error("Bu fotoğraf biçimi okunamadı (JPG, PNG ya da WEBP seçin).");
  }
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const width = Math.round(bitmap.width * scale);
  const height = Math.round(bitmap.height * scale);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Fotoğraf işlenemedi.");
  ctx.fillStyle = "#ffffff"; // saydam PNG'ler siyah olmasın
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Fotoğraf işlenemedi."))), "image/jpeg", 0.8),
  );
}
