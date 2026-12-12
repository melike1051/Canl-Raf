// CanlıRaf service worker — bilerek sade tutuldu.
// - Statik varlıklar (/_next/static, /icons): önce önbellek
// - Sayfalar: önce ağ; ağ yoksa önbellekteki kopya
// - /api/* ve başka alan adlarına (Supabase dahil) giden istekler ASLA önbelleğe alınmaz.

const VERSION = "v1";
const STATIC_CACHE = `canliraf-static-${VERSION}`;
const PAGE_CACHE = `canliraf-pages-${VERSION}`;

// Çevrimdışıyken gösterilebilecek sayfalar. Panel/çalışan sayfaları önbelleğe alınmaz.
const CACHEABLE_PAGES = [/^\/$/, /^\/katalog\//];

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("canliraf-") && k !== STATIC_CACHE && k !== PAGE_CACHE)
          .map((k) => caches.delete(k)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Supabase vb. — dokunma
  if (url.pathname.startsWith("/api/")) return; // API — asla önbellek

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(cacheFirst(request));
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, url));
  }
});

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

async function networkFirst(request, url) {
  const cacheable = CACHEABLE_PAGES.some((re) => re.test(url.pathname));
  try {
    const response = await fetch(request);
    if (cacheable && response.ok && !response.redirected) {
      const cache = await caches.open(PAGE_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = cacheable ? await caches.match(request) : undefined;
    if (cached) return cached;
    return new Response(
      '<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bağlantı yok</title><body style="font-family:system-ui;background:#FBF8F3;color:#2a1a20;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px"><div><h1 style="color:#7A1F3D">İnternet bağlantısı yok</h1><p>Bağlantı gelince sayfayı yenileyin.</p></div></body></html>',
      { status: 503, headers: { "Content-Type": "text/html; charset=utf-8" } },
    );
  }
}
