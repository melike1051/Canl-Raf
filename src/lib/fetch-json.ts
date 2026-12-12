// İstemci tarafı: JSON isteği at, hata mesajını Türkçe olarak fırlat.

export class HttpError extends Error {
  constructor(
    message: string,
    public status: number, // 0 = ağ hatası
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export async function fetchJson<T>(url: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  let res: Response;
  try {
    res = await fetch(url, {
      ...rest,
      headers: json !== undefined ? { "Content-Type": "application/json", ...rest.headers } : rest.headers,
      body: json !== undefined ? JSON.stringify(json) : rest.body,
    });
  } catch {
    throw new HttpError("Bağlantı hatası. İnternetinizi kontrol edip tekrar deneyin.", 0);
  }
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.status === 401) throw new HttpError("Oturumunuz kapanmış. Sayfayı yenileyip tekrar giriş yapın.", 401);
  if (!res.ok) throw new HttpError(data.error ?? "Bir şeyler ters gitti. Tekrar deneyin.", res.status);
  return data;
}
