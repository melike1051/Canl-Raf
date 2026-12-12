# CanlıRaf

Bijuteri toptancısının fiziksel mağazasını, dijital kataloğunu ve müşterisinin siparişini birbirine bağlayan **canlı katalog ve sipariş hazırlama asistanı**. Hackathon demosu. Planın tamamı: [hackathon-demo-plan.md](hackathon-demo-plan.md).

## Kurulum

```bash
npm install
cp .env.example .env.local   # değerleri doldurun
npm run dev                  # http://localhost:3000
```

| Değişken | Nerede kullanılır |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Tarayıcı: sadece katalog okuma ve stok Realtime |
| `SUPABASE_SERVICE_ROLE_KEY` | **Sadece sunucu.** Bütün yazmalar. Asla `NEXT_PUBLIC_` önekiyle tanımlamayın |
| `OWNER_PIN`, `STAFF_PIN` | 4 haneli PIN'ler (toptancı / çalışan) |
| `SESSION_SECRET` | Oturum çerezinin imzası. `openssl rand -base64 48` |
| `GOOGLE_API_KEY` | Drive içe aktarma (Faz 3), sadece sunucu |

## Veritabanı (Supabase)

1. Supabase'de proje açın. **Project Settings → API**'den URL, `anon` ve `service_role` anahtarlarını `.env.local`'a yazın.
2. **SQL Editor**'e [supabase/schema.sql](supabase/schema.sql) dosyasının tamamını yapıştırıp çalıştırın.
   Dosya tekrar çalıştırılabilir, ama **her çalıştırmada bütün veriyi silip baştan kurar.**
3. Örnek veriyi yükleyin:

```bash
npm run seed
```

4. Her demo provasından önce:

```bash
npm run reset-demo
```

5. Demodan önce her şeyin hazır olduğunu kontrol edin (hiçbir şeyi değiştirmez; site adresi verilirse yayındaki siteyi de dener):

```bash
npm run demo-kontrol -- https://<site-adresi>
```

Sahne düzeni, senaryo ve B planları: [DEMO.md](DEMO.md).

**Fotoğraflar:** `seed-images/<Kategori>/<KOD Ad>.jpg` (örn. `seed-images/Küpe/BK-001 Pembe inci küpe.jpg`). Klasör yoksa seed, üzerinde "örnek görsel" yazan yer tutucularla 36 kurgusal ürün oluşturur. Fotoğraflar sıkıştırılıp herkese açık `products` bucket'ına yüklenir. `seed-images/` git'e girmez.

**Güvenlik kontrolü** (SQL Editor'de):

```sql
set role anon;
select count(*) from orders;          -- "permission denied" beklenir
select iban from wholesalers;         -- "permission denied" beklenir
select count(*) from public_catalog;  -- çalışmalı
reset role;
```

| Tablo / görünüm | anon (tarayıcı) | Yazma |
|---|---|---|
| `products` (aktif), `stock`, `branches`, `public_catalog`, `public_wholesalers` | Okur | Sadece sunucu |
| `wholesalers` | Sadece ad, slug, WhatsApp ve tazelik eşikleri (IBAN yok) | Sadece sunucu |
| `staff`, `orders`, `order_items`, `order_branch_tasks`, `stock_movements` | Hiç erişemez | Sadece sunucu |

Realtime yalnızca `stock` tablosunda açık. İş kuralları veritabanı fonksiyonlarında (`suggest_branch`, `create_order_request`, `confirm_order`, `pick_item`, `report_not_on_shelf`, `set_stock_status`, `complete_branch_task`, `reassign_item` …) ve yalnızca `service_role` çalıştırabilir.

## Katalog oluşturma (Panel → Katalog)

**Drive'dan içe aktarma**
1. Google Cloud'da bir proje açıp **Google Drive API**'yi etkinleştirin. Bir API anahtarı oluşturun ve anahtarı yalnızca Drive API ile sınırlayın. Anahtarı `.env.local` → `GOOGLE_API_KEY` alanına yazın.
2. Drive klasörü: alt klasörler kategori olur (`Küpe/`, `Kolye/` …). Dosya adı `BK-001 Pembe inci küpe.jpg`; sona fiyat eklenebilir: `BK-001 Pembe inci küpe 240TL.jpg`.
3. Paylaşım ayarı **"Bağlantıya sahip herkes – Görüntüleyen"** olmalı; **"indirmeyi engelle"** kapalı olmalı.
4. Panelde linki yapıştırın, onay kutusunu işaretleyip **İçe aktar**'a basın. Sunucu her çağrıda ~10 fotoğraf işler, tarayıcı bitene kadar devam ettirir.
5. Sonraki taramalar (**Yeniden tara**):
   - Yeni dosyalar eklenir.
   - Fotoğrafı değişen ürünlerin görseli yenilenir (md5 karşılaştırması).
   - Değişmeyenler atlanır.
   - Klasörden silinen dosyaların ürünleri pasif yapılır (silinmez).

**Fotoğraf yükleme:** Fotoğraflar tarayıcıda 1200 px JPEG'e küçültülür ve sunucunun verdiği tek kullanımlık imzalı URL ile doğrudan Storage'a yüklenir. Ad ve fiyat yüklemeden sonra yerinde düzenlenebilir.

**Örnek katalog:** Drive sahnede çalışmazsa eksik olan 36 örnek ürünü ekler. Mevcut ürünlere ve siparişlere dokunmaz.

Kodsuz dosyalara otomatik kod verilir: Drive'dan gelenlere `IMP-001`, yüklenenlere `YK-001`. Aynı kodlu ikinci dosya atlanır ve özet ekranında nedeniyle birlikte listelenir.

## Sayfalar

| Yol | Kim | Giriş |
|---|---|---|
| `/` | Herkes | — |
| `/giris?rol=owner\|staff` | — | PIN ekranı |
| `/panel` | Toptancı | `owner` çerezi |
| `/calisan` | Çalışan (ve toptancı) | `staff` veya `owner` çerezi |
| `/katalog/[slug]` | Müşteri (butik) | Yok |
| `/sahne` | Sunum (projektör) | `owner` çerezi |
| `/embed/[slug]` | Toptancının web sitesi (iframe) | Yok |
| `/ornek-site` | Gömme kodu örneği (kurgusal site) | Yok |
| `/kesfet` | Sunum: yeni fikirlerin demo ekranı (örnek veri, hiçbir şey kaydedilmez) | Yok |
| `/isletme/giris`, `/isletme/kayit` | Küçük işletme (perakende) girişi ve kaydı — demo modu, profil tarayıcıda | Yok |
| `/isletme`, `/isletme/toptanci/[id]` | Toptancı keşfi (arama, filtre, sıralama, en çok 2 Sponsorlu) ve toptancı sayfası | Küçük işletme (demo) |
| `/isletme/sepet`, `/isletme/siparislerim` | Çoklu toptancı sepeti (toptancı başına ayrı talep), sipariş durumu, teslim sonrası puan | Küçük işletme (demo) |
| `/isletme/takip`, `/isletme/bildirimler` | Takip + bildirim tercihleri, uygulama içi bildirim kutusu | Küçük işletme (demo) |

## Toptancı paneli (`/panel`, PIN: owner)

- **Özet şeridi** (her sekmede): bekleyen talep · hazırlanan sipariş · kontrol bekleyen ürün · tükenen ürün. Panel `GET /api/panel/overview`'u 3 sn'de bir yoklar (sekme arka plandaysa durur); yeni talepte bildirim + titreşim, "Talepler" sekmesinde sayı rozeti.
- **Talepler:** her kalem için önerilen şube ve nedeni ("Merkez'de var · 12 dk önce (Ayşe)", "Sadece Mahmutpaşa'da var", "Teyit gerekiyor", "Hiçbir şubede görünmüyor"); şube seçici + "Temin edilemez"; bilinen miktar azsa turuncu uyarı. **Onayla** → `confirm_order` → şube görevleri. Sonra mesaj önizlemesi (düzenlenebilir, IBAN dahil) → "Müşteriye WhatsApp'tan yaz".
- **Siparişler:** şube görevleri ("Merkez ✓ hazır · Mahmutpaşa ⏳ hazırlanıyor"), sipariş ancak bütün şubeler hazır olunca "Hazır"; **Teslim edildi** (`deliver_order`). Toplamada "tükendi" bildirilen / rafta bulunamayan kalem için kırmızı kart: **[Merkez'den karşıla]** (`reassign_item`) · **[Temin edilemez]**.
- **Stok:** ürün × şube tablosu (durum, miktar, raf, tazelik), filtreler (Az, Tükenen, Kontrol bekleyen, Bayat, Şubeler arası fark), hücreye dokununca Var/Az/Yok + miktar + raf (`POST /api/stock`, "Patron"; çalışan ekranı da aynı route'u kendi adıyla kullanır). Realtime ile değişen hücre 1 sn sarı yanıp söner. "Kontrol bekleyenler" kutusu: [Buldum, var] / [Tükendi]. Ürün adına dokununca son 10 stok hareketi.
- **Paylaş:** katalog linki, kopyala, WhatsApp'ta paylaş, QR kod (PNG indirilebilir), "Web sitenize ekleyin" gömme kodu.
- Uygulama ödeme almaz ve takip etmez; IBAN sadece owner çerezli route'tan gelir.

## Çalışan ekranı (`/calisan`, PIN: staff)

Telefonda tek elle kullanım için: düğmeler en az 56px, yüksek kontrast, az yazı.

- **Siz kimsiniz?** İlk girişte çalışanlar ad + şube düğmesi olarak listelenir; seçim bu cihazda (localStorage) hatırlanır, üstte "Değiştir". İstemci sadece `staff_id` gönderir; şube ve hareket kaydındaki ad sunucuda `staff` tablosundan bulunur.
- **Siparişler:** `GET /api/staff/tasks?staff=` 3 sn'de bir yoklanır (sekme arka plandaysa durur). Sekmede bekleyen görev rozeti, yeni görevde titreşim + bildirim. Kart: no, müşteri, "Bu şubeden 4 ürün · 7 düzine", "Onaylandı · 5 dk önce".
- **Toplama:** açılınca görev "hazırlanıyor" olur (`start_branch_task`). Sadece bu şubeye atanmış kalemler; raf adresi olanlar önce (A-01-1 → D-06-5), olmayanlar sonra kategoriye göre; alınanlar soluklaşıp alta iner. **Aldım** → `pick_item`. Üstte "3 / 4 toplandı".
- **Bulamadım:**
  - *Rafta yok, kontrol edilsin* → `report_not_on_shelf`. Stok değişmez, ürün katalogda kalır; panelde "Kontrol bekleyen". Kartta "Kontrol istendi".
  - *Şubede tamamen tükendi* → onay → `set_stock_status(…, 'yok', 'tukendi_bildirimi', sipariş)`. Diğer şubelerin durumu gösterilir; kalem panelde kırmızı yeniden atama kartına düşer.
- **Bu şubenin kısmı hazır:** bütün kalemler toplanınca (ya da patron başka şubeye aktarınca / temin edilemez deyince) açılır → `complete_branch_task`. Diğer şube bitmediyse "Sipariş, Mahmutpaşa'nın kısmı bekleniyor."
- **Stok (`?mod=stok`):** arama + fotoğraf ızgarası, kontrol bekleyenler sarı çerçeveyle en başta. Ürüne dokununca 🟢 Var / 🟡 Az / 🔴 Tükendi (tek dokunuş kaydeder), katlanır Miktar + Raf adresi; kontrol bekleyende [Buldum, var] / [Tükendi]. Kayıt `POST /api/stock` ile; çalışan sadece kendi şubesini değiştirebilir.

## Müşteri kataloğu (`/katalog/demo-bijuteri`)

- Giriş gerekmez. Veri anon anahtarla `public_wholesalers` ve `public_catalog` görünümlerinden okunur; tükenen (`yok`) ürünler gösterilmez.
- Her kartta tazelik etiketi (`src/lib/freshness.ts`): ≤ `fresh_hours` "Güncel · 12 dk önce", ≤ `warn_hours` gri, ≤ `stale_hours` turuncu "kontrol önerilir", üstü kırmızı "Stok teyidi gerekir".
- **Sipariş listesi** tarayıcıda (localStorage) tutulur. "WhatsApp'tan gönder" → ad + telefon → `POST /api/orders` (zod doğrulama, IP başına dakikada 5 istek) → `create_order_request` RPC talebi ve önerilen şubeleri kaydeder → WhatsApp, talep numarasıyla açılır. Kayıt başarısız olsa da WhatsApp "No: —" ile açılır.
- **Uygulamada ödeme yoktur.** Toptancı stoğu teyit edip toplamı ve IBAN'ı WhatsApp'tan yazar.
- **Canlı stok:** `stock` tablosu Supabase Realtime ile dinlenir (`getOverallStatus` görünümle aynı kural). Ürün tükenirse kartı 1 sn'de solar ve listeden çıkarılır (bildirimle); `az` olursa rozet hemen güncellenir. Bağlantı koparsa üstte "Bağlantı yeniden kuruluyor…" şeridi çıkar; ayrıca her 15 sn'de sessiz yenileme yapılır.
- Supabase panelinde Realtime'ın `stock` tablosu için açık olduğundan emin olun (şema bunu `supabase_realtime` yayınına ekler).
- `?ekle=<ürün_id>` ile gelen ziyaretçinin listesine o ürün eklenir (Faz 7 gömülü katalog için).

## Sahne ekranı ve gömülü katalog

- **`/sahne`** (owner): projektörde açık kalır. Solda panel (`/panel?sekme=stok|siparisler|talepler`), sağda müşteri kataloğu ya da örnek site (üstteki düğmelerle geçilir; `?sol=` ve `?sag=katalog|ornek` ile de açılır). Altta "Son hareketler" şeridi: `GET /api/panel/movements/recent` (son 5 kayıt, 3 sn'de bir), yeni kayıt sarı yanar — "Ayşe · Merkez · BK-001 → Tükendi · az önce".
- **`/embed/[slug]`**: kataloğun sade sürümü (başlık ve sipariş listesi yok, canlı stok aynı). "Listeye ekle" `/katalog/[slug]?ekle=<ürün>`'ü yeni sekmede açar; ürün oradaki listeye eklenir. Gömme kodu Panel → Paylaş'ta:
  `<iframe src="https://<alan-adi>/embed/demo-bijuteri" style="width:100%;border:0;min-height:800px" loading="lazy"></iframe>`
- **`/ornek-site`**: kurgusal bir toptancı sitesi; üstte "Demo amaçlı örnek sayfa" şeridi, ortada `/embed` iframe'i. Gerçek marka ya da isim içermez, arama motorlarına kapalıdır.
- **Çerçeveleme:** `next.config.ts` bütün sayfalara `frame-ancestors 'self'` (tıklama tuzağına karşı; `/sahne` iframe'leri çalışır), sadece `/embed/*`'e `frame-ancestors *` başlığı verir. Gömülü katalogda service worker kurulmaz.

## Güvenlik notları

- PIN, `POST /api/auth/pin` ile sunucuda doğrulanır; doğruysa HMAC imzalı, `httpOnly` bir `cr_session` çerezi (12 saat) verilir. IP başına dakikada 5 yanlış deneme sınırı vardır.
- `src/proxy.ts` (Next 16'da eski adıyla middleware) `/panel` ve `/calisan`'ı korur. API route'ları ayrıca `requireRole()` ile korunmalıdır (`src/lib/session.ts`).
- `src/lib/supabase-admin.ts` `server-only` ile işaretlidir; istemci koduna import edilirse build hata verir.
- Build sonrası sızıntı kontrolü: `grep -r "<anahtarın ilk 12 karakteri>" .next/static` boş dönmelidir.

## PWA

- Manifest: `src/app/manifest.ts`, ikonlar: `public/icons/` (`npm run icons` ile yeniden üretilir), service worker: `public/sw.js`.
- Service worker yalnızca production build'de kaydolur (`npm run build && npm start`). `/api/*` ve Supabase istekleri asla önbelleğe alınmaz.
- **Uygulama ikonu rozeti** (`src/lib/use-app-badge.ts`): panelde bekleyen talep, çalışan ekranında bekleyen görev sayısı `navigator.setAppBadge` ile ikona yazılır, 0'da silinir. Destek yoksa (çoğu masaüstü tarayıcı, iOS'ta bildirim izni olmadan) sessizce atlanır; hiçbir akış buna bağlı değildir. İframe içinde (sahne ekranı) çalışmaz.
- **Kısayollar** (Android'de ikona uzun basınca): Görevler → `/calisan`, Talepler → `/panel?sekme=talepler`, Stok → `/calisan?mod=stok`. Giriş yoksa önce PIN ekranı açılır, sonra kısayolun sayfasına dönülür.
- Türkçe 404 (`src/app/not-found.tsx`) ve hata (`src/app/error.tsx`) sayfaları; boş listeler için `EmptyState` (emoji + kısa metin); `prefers-reduced-motion` açıksa animasyonlar kapanır.
- **PWA'yı telefonda test etmek için Vercel'deki HTTPS adresini kullanın.** Ana ekrana ekleme ve service worker HTTPS ister (yalnızca `localhost` istisnadır). Android Chrome'da ana sayfadaki "Yükle" düğmesi, iPhone Safari'de "Paylaş → Ana Ekrana Ekle" kullanılır.

## Teknoloji

Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · shadcn/ui · Supabase · Vercel
