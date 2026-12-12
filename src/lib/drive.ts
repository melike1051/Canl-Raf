// Herkese açık Google Drive klasörlerini API anahtarıyla okur (Drive API v3).
// Sadece sunucuda kullanılır; GOOGLE_API_KEY tarayıcıya gitmez.

const API = "https://www.googleapis.com/drive/v3";
const FOLDER_MIME = "application/vnd.google-apps.folder";
export const DRIVE_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const DRIVE_MAX_BYTES = 10 * 1024 * 1024;
export const ROOT_CATEGORY = "Diğer";

export type DriveFile = {
  id: string;
  name: string;
  mimeType: string;
  md5: string | null;
  size: number | null;
  modifiedTime: string | null;
  category: string; // alt klasör adı; kökteyse "Diğer"
};

export type DriveListing = {
  folderName: string;
  images: DriveFile[]; // içe aktarılacaklar, sabit sırada
  skipped: { name: string; reason: string }[]; // görsel olmayan / çok büyük
};

export type DriveErrorCode =
  | "no_key"
  | "bad_link"
  | "not_public"
  | "not_folder"
  | "download_blocked"
  | "quota"
  | "key_invalid"
  | "api_disabled"
  | "unknown";

const MESSAGES: Record<DriveErrorCode, string> = {
  no_key: "Sunucuda GOOGLE_API_KEY tanımlı değil.",
  bad_link: "Bu bir Drive klasör linkine benzemiyor. Drive'da klasörü açıp adres çubuğundaki linki kopyalayın.",
  not_public: "Klasör herkese açık değil. Drive'da Paylaş → 'Bağlantıya sahip herkes' seçin.",
  not_folder: "Bu link bir klasöre değil, tek bir dosyaya ait. Klasörün linkini yapıştırın.",
  download_blocked: "Klasörde 'indirmeyi engelle' açık. Bu ayarı kapatın.",
  quota: "Google şu an yanıt vermiyor, birkaç dakika sonra tekrar deneyin.",
  key_invalid: "Google API anahtarı geçersiz. GOOGLE_API_KEY değerini kontrol edin.",
  api_disabled: "Google Cloud projesinde Drive API açık değil. Konsoldan 'Google Drive API'yi etkinleştirin.",
  unknown: "Drive'a ulaşılamadı. Biraz sonra tekrar deneyin.",
};

export class DriveError extends Error {
  constructor(
    public code: DriveErrorCode,
    public detail?: string,
  ) {
    super(MESSAGES[code]);
    this.name = "DriveError";
  }
}

type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

/** Linkten klasör ID'si: .../folders/<id>, ...?id=<id> ya da doğrudan ID. */
export function extractFolderId(input: string): string | null {
  const text = input.trim();
  const patterns = [
    /\/folders\/([A-Za-z0-9_-]{10,})/,
    /[?&]id=([A-Za-z0-9_-]{10,})/,
    /^([A-Za-z0-9_-]{20,})$/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) return m[1];
  }
  return null;
}

async function errorCodeFrom(res: Response, context: "meta" | "list" | "download"): Promise<DriveErrorCode> {
  let reason = "";
  let message = "";
  try {
    const body = (await res.json()) as {
      error?: { message?: string; errors?: { reason?: string }[]; status?: string };
    };
    reason = body.error?.errors?.[0]?.reason ?? "";
    message = body.error?.message ?? "";
  } catch {
    // gövde JSON değil
  }

  if (/keyInvalid/i.test(reason) || /API key not valid/i.test(message)) return "key_invalid";
  if (/accessNotConfigured|SERVICE_DISABLED/i.test(reason + message)) return "api_disabled";
  if (res.status === 429 || /rateLimit|quotaExceeded|dailyLimit/i.test(reason)) return "quota";
  if (res.status >= 500) return "quota";
  if (context === "download" && (res.status === 403 || /cannotDownload/i.test(reason))) {
    return "download_blocked";
  }
  if (res.status === 404 || res.status === 403) return "not_public";
  return "unknown";
}

export class DriveClient {
  constructor(
    private apiKey: string | undefined,
    private fetchImpl: FetchLike = fetch,
  ) {}

  private key(): string {
    if (!this.apiKey) throw new DriveError("no_key");
    return this.apiKey;
  }

  private async getJson<T>(url: string, context: "meta" | "list"): Promise<T> {
    let res: Response;
    try {
      res = await this.fetchImpl(url, { cache: "no-store" });
    } catch (err) {
      throw new DriveError("unknown", String(err));
    }
    if (!res.ok) throw new DriveError(await errorCodeFrom(res, context), `HTTP ${res.status}`);
    return (await res.json()) as T;
  }

  /** Bir klasörün bütün çocukları (sayfalayarak). */
  private async listChildren(folderId: string) {
    type Item = {
      id: string;
      name: string;
      mimeType: string;
      md5Checksum?: string;
      size?: string;
      modifiedTime?: string;
    };
    const out: Item[] = [];
    let pageToken: string | undefined;
    do {
      const params = new URLSearchParams({
        q: `'${folderId}' in parents and trashed = false`,
        fields: "nextPageToken, files(id, name, mimeType, md5Checksum, size, modifiedTime)",
        pageSize: "1000",
        supportsAllDrives: "true",
        includeItemsFromAllDrives: "true",
        key: this.key(),
      });
      if (pageToken) params.set("pageToken", pageToken);
      const page = await this.getJson<{ files?: Item[]; nextPageToken?: string }>(
        `${API}/files?${params}`,
        "list",
      );
      out.push(...(page.files ?? []));
      pageToken = page.nextPageToken;
    } while (pageToken);
    return out;
  }

  /**
   * Klasörü ve 1 seviye alt klasörlerini tarar. Alt klasör adı = kategori.
   * Not: Drive, herkese açık olmayan klasörün içeriğini sormaya hata değil BOŞ liste döner;
   * bu yüzden önce klasörün kendisi okunur (açık değilse 404).
   */
  async listFolder(folderId: string): Promise<DriveListing> {
    const params = new URLSearchParams({
      fields: "id, name, mimeType",
      supportsAllDrives: "true",
      key: this.key(),
    });
    const meta = await this.getJson<{ id: string; name: string; mimeType: string }>(
      `${API}/files/${encodeURIComponent(folderId)}?${params}`,
      "meta",
    );
    if (meta.mimeType !== FOLDER_MIME) throw new DriveError("not_folder");

    const images: DriveFile[] = [];
    const skipped: DriveListing["skipped"] = [];

    const collect = (items: Awaited<ReturnType<DriveClient["listChildren"]>>, category: string) => {
      for (const f of items) {
        if (f.mimeType === FOLDER_MIME) continue;
        if (!DRIVE_IMAGE_TYPES.includes(f.mimeType)) {
          skipped.push({ name: f.name, reason: "Görsel değil (sadece JPG, PNG, WEBP)" });
          continue;
        }
        const size = f.size ? Number(f.size) : null;
        if (size !== null && size > DRIVE_MAX_BYTES) {
          skipped.push({ name: f.name, reason: "10 MB'tan büyük" });
          continue;
        }
        images.push({
          id: f.id,
          name: f.name.normalize("NFC"),
          mimeType: f.mimeType,
          md5: f.md5Checksum ?? null,
          size,
          modifiedTime: f.modifiedTime ?? null,
          category,
        });
      }
    };

    const root = await this.listChildren(folderId);
    collect(root, ROOT_CATEGORY);

    const subfolders = root
      .filter((f) => f.mimeType === FOLDER_MIME)
      .sort((a, b) => a.name.localeCompare(b.name, "tr"));
    // Alt klasörleri 5'erli paralel tara.
    for (let i = 0; i < subfolders.length; i += 5) {
      const chunk = subfolders.slice(i, i + 5);
      const results = await Promise.all(chunk.map((sf) => this.listChildren(sf.id)));
      results.forEach((items, j) => collect(items, chunk[j].name.normalize("NFC").trim()));
    }

    // Parça parça içe aktarma için her çağrıda aynı sıra.
    images.sort(
      (a, b) =>
        a.category.localeCompare(b.category, "tr") ||
        a.name.localeCompare(b.name, "tr") ||
        a.id.localeCompare(b.id),
    );
    return { folderName: meta.name, images, skipped };
  }

  async download(fileId: string): Promise<Buffer> {
    const params = new URLSearchParams({ alt: "media", supportsAllDrives: "true", key: this.key() });
    let res: Response;
    try {
      res = await this.fetchImpl(`${API}/files/${encodeURIComponent(fileId)}?${params}`, {
        cache: "no-store",
      });
    } catch (err) {
      throw new DriveError("unknown", String(err));
    }
    if (!res.ok) throw new DriveError(await errorCodeFrom(res, "download"), `HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length > DRIVE_MAX_BYTES) throw new DriveError("unknown", "dosya çok büyük");
    return buf;
  }
}
