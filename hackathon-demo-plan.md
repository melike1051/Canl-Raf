# CanlıRaf — Hackathon Demo Planı (v2)

> **Konumlandırma:** CanlıRaf bir ERP ya da klasik stok programı değildir. Toptancının **fiziksel mağazasını, dijital kataloğunu ve müşterisinin siparişini birbirine bağlayan** bir *canlı katalog ve sipariş hazırlama asistanıdır*.
> (CanlıRaf geçici bir isimdir.)

---

## v1'den bu yana değişenler

| Konu | v1 | v2 |
|---|---|---|
| Stok | Var / Az / Yok | Aynı sinyal + **son güncelleme zamanı, güncelleyen kişi, isteğe bağlı miktar** |
| Sipariş | Hemen kesinleşip şubeye atanıyordu | Önce **sipariş talebi** → sistem **şube önerir** → **toptancı onaylar** → çalışana düşer |
| "Rafta yok" | Stoğu doğrudan "yok" yapıyordu | İki ayrı işlem: **"Rafta bulamadım" (kontrol açılır)** ve **"Şubede tükendi"** |
| Çok şubeli sipariş | Tek durum | Sipariş durumu ile **şube görevleri ayrı**. Sipariş, bütün şubeler hazır olunca "Hazır" olur |
| Raf adresi | Zorunlu | **İsteğe bağlı** |
| Stok geçmişi | Yoktu | **`stock_movements`** tablosu |
| Güvenlik | Anonim kullanıcı her tabloya yazabiliyordu | Herkes yalnızca katalog verisini okuyabiliyor. **Bütün yazmalar sunucu üzerinden** yapılıyor, çalışan ve patron ekranları **PIN'li** |
| Drive | Opsiyonel | **İlk sürümde var** (herkese açık klasör linkiyle). Yedek olarak toplu fotoğraf yükleme de var |
| PWA | Rozet ve kısayollar öndeydi | Zorunlu olan: **ana ekrana ekleme ve tam ekran açılma**. İkon rozeti ve kısayollar bonus. **Uygulama içi rozet zorunlu** |
| Zaman planı | 24–36 saat | **Önceden hazırlık + 6 saatlik etkinlik (10:00–16:00)** |
| Sunum | Teknik demo ağırlıklı | **Case'in 5 sorusunun cevabı**, büyüme modeli ve ölçülecek metrikler eklendi |
| Satın alma ve ödeme | Sepet ve sipariş uygulamada | **Uygulamada satın alma ve ödeme YOK.** Müşteri ürünleri seçip listeyi WhatsApp'tan gönderir. Toptancı onaylayınca WhatsApp'tan toplam tutarı ve IBAN'ı yazar, müşteri havaleyle öder |

---

## 0. Bu doküman nasıl kullanılır?

- Her fazda **amaç, ne zaman yapılacağı, çıktı, prompt ve kontrol listesi** var.
- Promptlar Claude Code, Cursor, Lovable, v0 gibi araçlara **olduğu gibi yapıştırılır**.
- Her yeni sohbette önce **Ana Bağlam Promptu**, sonra fazın promptu yapıştırılır.
- Her faz bittiğinde uygulama **çalışır durumda** olmalı. Her fazdan sonra commit atın.
- ⭐ ile işaretli işler **bonus**. Sadece vakit kalırsa yapın.

---

## 1. Demo kapsamı

### MVP 1.0'da olacaklar
1. **Katalog oluşturma:** Herkese açık Drive klasör linki yapıştırılınca ürünler içe aktarılır. Yedek olarak toplu fotoğraf yükleme vardır.
2. **Müşteri katalog linki:** Uygulama indirmeden açılır. Arama, kategori ve **sipariş listesi** var. Liste **WhatsApp'tan gönderilir** ve aynı anda sisteme talep olarak düşer. Tükenen ürün görünmez, her üründe stoğun **ne kadar yeni olduğu** görünür.
3. **Şube bazlı stok:** Ürün bilgisi merkezi, stok durumu her şube için ayrıdır: 🟢 Var / 🟡 Az / 🔴 Yok, isteğe bağlı miktar ve raf adresiyle.
4. **Toptancı onayı:** Talep panele düşer. Sistem her kalem için şube önerir, toptancı gerekirse değiştirip onaylar. Onaydan sonra tek dokunuşla müşteriye **WhatsApp mesajı** hazırlanır: onaylanan ürünler, toplam tutar, **IBAN** ve havale açıklamasına yazılacak sipariş numarası.
5. **Çalışan ekranı:** Fotoğraflı ve (varsa) raf adresli toplama listesi. "Aldım", "Rafta bulamadım" ve "Şubede tükendi" işlemleri.
6. **Canlı katalog:** Stok durumu değişince katalog ve panel anında güncellenir.
7. **PWA:** Ana ekrana eklenir ve tam ekran açılır. Bekleyen siparişler uygulama içinde rozetle gösterilir.

### Uygulamada OLMAYACAKLAR
- **Satın alma ve ödeme:** Kart, sanal POS ya da ödeme sağlayıcısı yok. Uygulama içinde ödeme adımı yok, para uygulamadan geçmiyor. Ödeme, esnafın bugün yaptığı gibi **WhatsApp'ta konuşulup IBAN'a havaleyle** yapılır.
- Ödeme takibi, fatura ve muhasebe.

### Bonus (vakit kalırsa) ⭐
- Telefon ikonunda sipariş rozeti ve Android kısayolları
- Web sitesine gömülebilir katalog ve bunu gösteren, açıkça "demo" etiketli örnek bir sayfa
- CSV ile toplu ürün ve stok yükleme

### Sonraki sürümler (sunumda yol haritası olarak anlatılır)
- **v2:** Drive klasörünün otomatik ve düzenli taranması, şubeler arası fiziksel transfer akışı, internetsiz çalışma, sesli "bitti" komutu, işletme hesapları ve çalışan rolleri
- **v3:** Drive ile çift yönlü senkronizasyon ("Tükendi" klasörü), Ticimax ve ikas gibi altyapılarla stok entegrasyonu, **fotoğraftan ürün bulma** (yapay zekâ ile görsel benzerlik araması), yerel (native) widget

> ⚠️ Sunumda gömülebilir katalog demosunu **gerçek bir e-ticaret entegrasyonuymuş gibi sunmayın.** Doğru ifade: "Mevcut bir siteye tek satır kodla eklenebiliyor."

---

## 2. Teknoloji seçimi

| Katman | Seçim | Not |
|---|---|---|
| Uygulama | **Next.js (App Router) + TypeScript** | Tek kod tabanı, sunucu tarafı route'lar |
| Arayüz | **Tailwind CSS + shadcn/ui** | Mobil öncelikli tasarım |
| Veritabanı | **Supabase (Postgres)** | Ücretsiz katman |
| Canlı güncelleme | **Supabase Realtime** yalnızca `stock` tablosu için. Siparişler için 3 saniyelik yoklama (polling) | Siparişlerde kişisel veri olduğu için tarayıcıya açılmıyor |
| Fotoğraflar | **Supabase Storage** (Drive'dan kopyalanır) | Drive linki değişse de katalog bozulmaz |
| Yayın | **Vercel** | HTTPS (PWA için şart) |

### Güvenlik ilkeleri (demo için de geçerli)
- **Sadece sahte veri.** Gerçek müşteri adı ve telefonu kullanılmaz.
- Tarayıcıdaki **anonim anahtar yalnızca katalog verisini okuyabilir:** `products`, `stock`, `branches` ve `public_catalog` görünümü. Bunlarda kişisel veri yok.
- **Bütün yazma işlemleri** Next.js sunucu route'larından yapılır ve `SUPABASE_SERVICE_ROLE_KEY` ile Supabase'e yazar. Bu anahtar **asla** `NEXT_PUBLIC_` önekiyle tanımlanmaz ve tarayıcıya gitmez.
- `orders`, `order_items`, `order_branch_tasks`, `stock_movements` ve `staff` tablolarında anonim kullanıcıya **hiçbir izin yok**.
- Çalışan ve patron ekranlarına **PIN** ile girilir. Sunucu PIN'i doğrulayıp imzalı, httpOnly bir çerez verir.
- `GOOGLE_API_KEY` sadece sunucuda tutulur.
- Gerçek ürüne geçişte yapılacaklar: Supabase Auth, işletme hesapları, çalışan rolleri ve her işletmenin yalnızca kendi verisini görmesini sağlayan tablo bazlı RLS politikaları.

---

## 3. Zaman planı

> ⚠️ **Önce etkinlik kurallarını teyit edin:** Etkinlik öncesinde kod yazmaya izin var mı? Aşağıdaki plan izin olduğunu varsayıyor. İzin yoksa en alttaki **"Plan B"** tablosunu kullanın.
> Görüşmeler ve segment seçimi ayrıca puanlanıyor. Kod uğruna görüşmeleri ihmal etmeyin.

### Plan A: Önceden hazırlık serbestse

| Ne zaman | Faz | Kim |
|---|---|---|
| **Önceden** | 0 – Hazırlık ve saha görüşmeleri | Herkes |
| **Önceden** | 1 – İskelet, PWA, PIN'li giriş | A |
| **Önceden** | 2 – Veri modeli, güvenlik, örnek veri | B |
| **Önceden** | 3 – Katalog oluşturma (Drive ve toplu yükleme) | B |
| **Etkinlik 10:00–12:00** | 4 – Müşteri kataloğu ve sipariş talebi | A |
| **Etkinlik 10:00–12:00** | 5 – Toptancı paneli ve talep onayı | B |
| **Etkinlik 12:00–13:30** | 6 – Çalışan ekranı | A + B |
| **Etkinlik 13:30–14:30** | 7 – Canlı güncelleme ve sahne ekranı | B + C |
| **Etkinlik 14:30–15:00** | 8 ⭐ – Bonuslar (sadece her şey çalışıyorsa) | A |
| **Etkinlik 15:00–16:00** | 9 – **Kod dondurma (15:00)**, prova, yedek video | Herkes |

Etkinlik boyunca **Kişi C**: sunum, görüşme bulguları, case'in 5 sorusu, test ve demo senaryosu.

### Plan B: Her şey 6 saatte yapılacaksa

| Saat | İş |
|---|---|
| 10:00–10:45 | Faz 1 (PWA sadece manifest) + Faz 2 (şema ve örnek veri) |
| 10:45–12:15 | Faz 4 (katalog ve sipariş talebi) |
| 12:15–13:30 | Faz 5 (sadece talep onayı ve stok tablosu) |
| 13:30–14:45 | Faz 6 (toplama listesi ve iki ayrı "yok" işlemi) |
| 14:45–15:15 | Faz 7 (sadece stok için Realtime) |
| 15:15–16:00 | Prova ve yedek video |
| **Kesilecekler** | Drive içe aktarma (sunumda örnek veriyle "Drive'dan aktarıldı" diye gösterilir), sahne ekranı, gömülebilir katalog, bütün bonuslar |

---

## 4. Ana Bağlam Promptu (her sohbette ilk yapıştırılacak)

~~~text
Bir hackathon için ÇALIŞAN bir demo geliştiriyoruz. Proje adı: CanlıRaf.

KONUMLANDIRMA
CanlıRaf bir ERP veya stok programı değil. Bijuteri toptancısının fiziksel mağazasını, dijital kataloğunu ve müşterisinin siparişini birbirine bağlayan bir canlı katalog ve sipariş hazırlama asistanı.

PROBLEM (İstanbul Eminönü bijuteri toptancıları ile görüşmelerden)
- Stok takip edilemiyor; birden fazla şube var, bir şubede biten ürün diğerinde olabiliyor.
- Müşteriler (küçük butikler) ürünleri Google Drive klasörlerinden seçiyor ama Drive güncel değil.
- Müşteri siparişi WhatsApp'tan fotoğrafları tek tek atarak veriyor; bazen toptancı bütün fotoğrafları gönderiyor.
- Bazı toptancıların web sitesi var ama güncel değil.
- Çalışanlar online siparişi hazırlarken ürünleri mağazada bulamıyor.

TEMEL İLKELER
1. Stok sinyali + tazelik: Her ürünün her şubede durumu 'var' | 'az' | 'yok'. Yanında son güncelleme zamanı ve güncelleyen çalışan. Miktar (düzine) İSTEĞE BAĞLI; bilen işletme girer, bilmeyen girmez.
   Realtime sistemdeki değişikliği aktarır, raftaki gerçeği kendiliğinden bilmez; bu yüzden tazeliği her zaman göster.
2. Sipariş önce TALEPTİR: Müşteri talep gönderir → sistem her kalem için şube ÖNERİR → toptancı onaylar (şube değiştirebilir, kalemi "temin edilemez" yapabilir) → onaylanan kalemler şube görevlerine dönüşür → çalışan toplar.
3. "Rafta bulamadım" ≠ "Şubede tükendi":
   - Rafta bulamadım → stok durumu DEĞİŞMEZ, ürün için "kontrol gerekiyor" işareti açılır, katalogdan kalkmaz.
   - Şubede tükendi → o şubede durum 'yok' olur; diğer şubede varsa toptancıya "diğer şubeden karşıla" önerisi çıkar.
4. Çok şubeli sipariş: Siparişin genel durumu ile şube görevlerinin durumu ayrıdır. Sipariş ancak bütün şube görevleri 'hazir' olunca 'hazir' olur.
5. Raf adresi isteğe bağlı (örn. "A-03-2" = A duvarı, 3. sıra, 2. kanca). Yoksa ürün fotoğrafı yeterli.
6. Her stok değişikliği stock_movements tablosuna yazılır.
7. UYGULAMADA SATIN ALMA VE ÖDEME YOK. Kart, sanal POS, ödeme sağlayıcısı, "Satın al" ya da "Öde" butonu, ödeme takibi EKLEME.
   Akış: müşteri ürünleri seçer → listeyi WhatsApp'tan toptancıya gönderir (aynı anda sisteme talep düşer) → toptancı onaylar → müşteriye WhatsApp'tan toplam tutar + IBAN + sipariş no içeren mesaj gider → müşteri IBAN'a havale yapar. Para ve ödeme konuşması tamamen WhatsApp'ta kalır.
   Arayüzde "sepet" yerine "sipariş listesi", "satın al" yerine "WhatsApp'tan gönder" ifadeleri kullanılır. Fiyatlar bilgi amaçlıdır; toplam her zaman "tahmini tutar" olarak gösterilir.

KULLANICILAR
- Müşteri (butik): giriş YOK, /katalog/[slug] linkiyle gelir.
- Toptancı (patron): /panel, PIN ile girer.
- Çalışan: /calisan, PIN ile girer, bir kez listeden adını ve şubesini seçer.

TEKNOLOJİ
Next.js (App Router) + TypeScript + Tailwind + shadcn/ui, Supabase (Postgres, Storage, Realtime), Vercel, PWA.

GÜVENLİK KURALLARI (DEMO DAHİ)
- Tarayıcıda yalnızca NEXT_PUBLIC_SUPABASE_URL ve NEXT_PUBLIC_SUPABASE_ANON_KEY bulunur. Anon rol SADECE products, stock, branches tablolarını ve public_catalog görünümünü OKUYABİLİR.
- Bütün yazmalar Next.js route handler'larında (src/app/api/...) SUPABASE_SERVICE_ROLE_KEY ile yapılır. Bu anahtar asla istemci koduna import edilmez (src/lib/supabase-admin.ts dosyasının başına import 'server-only' koy).
- Çalışan/patron uç noktaları imzalı httpOnly çerez ister (PIN ile alınır). PIN'ler ve SESSION_SECRET ortam değişkenindedir.
- Siparişler, müşteri bilgileri ve stok geçmişi tarayıcıdan doğrudan okunmaz; sunucu route'larından gelir.
- Sadece sahte veri kullanılır.

GENEL KURALLAR
- Arayüz metinleri TÜRKÇE; kod, değişken ve tablo adları İNGİLİZCE.
- Mobil öncelikli: butonlar en az 48px (çalışan ekranında 56px), büyük yazı, az metin, form neredeyse yok.
- Para birimi TL, satış birimi "düzine".
- Gereksiz kütüphane ekleme. Her adımda uygulamayı çalışır bırak.
- Yazmaya başlamadan önce kısa bir plan yaz, sonra kodla.
~~~

---

## FAZ 0 — Hazırlık (önceden, kod yok)

**Yapılacaklar**
- [ ] Etkinlik kurallarını teyit edin: Önceden kod yazmak serbest mi? Plan A mı, Plan B mi?
- [ ] GitHub reposu, Supabase projesi, Vercel bağlantısı
- [ ] **Demo Drive klasörü (Kişi C):** Görüştüğünüz bir toptancıdan **izin alarak** ya da kendi takılarınızla 30–40 fotoğraf çekin. İnternetten fotoğraf kullanmayın.
  - Alt klasörler kategori olacak: `Küpe/`, `Kolye/`, `Bileklik/`, `Yüzük/`, `Saç aksesuarı/`
  - Dosya adı: `BK-001 Pembe inci küpe.jpg`
  - Paylaşım: **"Bağlantıya sahip herkes – Görüntüleyen"**. "İndirmeyi engelle" ayarı **kapalı** olmalı.
- [ ] Google Cloud'da Drive API'yi açın ve bir API anahtarı oluşturun. Anahtarı sadece Drive API ile sınırlayın.
- [ ] **Saha görüşmeleri** (case puanı için kritik). Her görüşmede not alın ve şunları mutlaka sorun:
  - Kaç ürününüz ve kaç şubeniz var? Drive'ı kim, ne sıklıkla güncelliyor?
  - Stokta olmayan bir ürüne sipariş geldiği oldu mu? En son ne zaman? Ne yaptınız?
  - Bir siparişi hazırlamak ne kadar sürüyor? Ürün aramak bunun ne kadarı?
  - Ürünün kesin adedini biliyor musunuz, yoksa "var / az / yok" bilgisi yeter mi?
  - Kataloğunuzun fotoğraflarının müşteriye açık bir linkte olması sizin için uygun mu?
  - **Ödeme isteği:** "Bu sizi her ay şu kadar zahmetten kurtarsa, aylık ne öderdiniz? Hangi fiyatta 'pahalı' derdiniz?"
- [ ] Sunumun açılışı için 1–2 gerçek alıntı seçin. Kaç toptancıyla görüştüğünüzü not edin.

---

## FAZ 1 — İskelet, PWA, PIN'li giriş

**Amaç:** Yayında olan, ana ekrana eklenebilen ve rollere göre ayrılmış boş bir uygulama.

### Prompt 1.1 — İskelet ve giriş

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: Projenin iskeletini ve PIN'li girişi kur.

1. Next.js (App Router, TypeScript, Tailwind, ESLint, src/) projesi. shadcn/ui: button, card, badge, input, sheet, dialog, tabs, select, sonner, skeleton.
2. Supabase istemcileri:
   - src/lib/supabase-browser.ts → anon key ile (sadece okuma, Realtime)
   - src/lib/supabase-admin.ts → service role key ile, dosyanın en başında import 'server-only'
   - .env.example: NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, OWNER_PIN, STAFF_PIN, SESSION_SECRET, GOOGLE_API_KEY
3. Sayfalar:
   - /                 → 3 büyük kart: "Toptancı paneli", "Çalışan", "Müşteri kataloğu (demo)"
   - /giris?rol=owner|staff → PIN ekranı (büyük sayı tuşları, 4 hane)
   - /panel            → toptancı (owner çerezi gerekli)
   - /calisan          → çalışan (staff veya owner çerezi gerekli)
   - /katalog/[slug]   → herkese açık
4. PIN akışı:
   - POST /api/auth/pin { role, pin } → env'deki PIN ile karşılaştır; doğruysa SESSION_SECRET ile HMAC imzalı, httpOnly, secure, sameSite=lax bir "cr_session" çerezi ver (içerik: role, exp — 12 saat).
   - src/lib/session.ts: çerezi doğrulayan yardımcı (route handler'larda kullanılacak).
   - src/middleware.ts: /panel ve /calisan için çerez yoksa /giris'e yönlendir.
   - Sağ üstte "Çıkış" (çerezi siler).
5. Tema: ana renk koyu bordo #7A1F3D, vurgu altın #C9A227, arka plan krem #FBF8F3. Durum renkleri: var yeşil, az turuncu, yok kırmızı. Yazı tipi Inter.

Bitirince dosya yapısını ve çalıştırma adımlarını yaz.
~~~

### Prompt 1.2 — PWA

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: Uygulamayı PWA yap (ek kütüphane yok).

ZORUNLU
1. src/app/manifest.ts: name/short_name "CanlıRaf", start_url "/", display "standalone", theme_color "#7A1F3D", background_color "#FBF8F3", 192 ve 512 PNG ikon + maskable ikon (public/icons/).
2. public/sw.js: sade service worker. Statik varlıkları önbelleğe al, sayfalarda ağ öncelikli strateji. /api/* ve Supabase isteklerini ASLA önbelleğe alma.
3. Kök layout'ta service worker'ı kaydeden client bileşeni.
4. iPhone: apple-touch-icon ve apple-mobile-web-app-capable meta etiketleri.
5. Ana sayfada "Ana ekrana ekle" kartı: Android'de beforeinstallprompt ile "Yükle" butonu; iPhone'da "Paylaş → Ana Ekrana Ekle" talimatı. Uygulama zaten standalone açıldıysa kartı gösterme.

BONUS (bu fazda yapma, sadece manifest'e ekle)
- shortcuts: "Siparişler" → /panel?sekme=talepler, "Stok güncelle" → /calisan?mod=stok

README'ye: PWA testi için Vercel'deki HTTPS adresinin kullanılması gerektiğini yaz.
~~~

**Kontrol listesi**
- [ ] Vercel'de yayında, telefonda ana ekrana ekleniyor ve tam ekran açılıyor
- [ ] PIN olmadan /panel ve /calisan açılmıyor
- [ ] Tarayıcıya gelen JavaScript paketlerinde service role anahtarı yok. Kontrol için: build sonrası `.next/static` içinde anahtarın ilk birkaç karakterini aratın.

---

## FAZ 2 — Veri modeli, güvenlik, örnek veri

### Prompt 2.1 — Şema ve güvenlik

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: supabase/schema.sql yaz (SQL Editor'de tek seferde çalışsın, tekrar çalıştırılabilir olsun: drop if exists ile başlasın).

ENUM'LAR
- stock_status: 'var','az','yok'
- order_status: 'talep','onaylandi','hazirlaniyor','hazir','teslim','iptal'
- item_status: 'bekliyor','toplandi','temin_edilemez'
- task_status: 'bekliyor','hazirlaniyor','hazir'
- movement_reason: 'manuel','toplama','tukendi_bildirimi','rafta_bulunamadi','kontrol_tamam','ice_aktarma','yeniden_atama'

TABLOLAR
1. wholesalers: id uuid pk, name, slug unique, whatsapp_phone, iban text, iban_holder text, default_branch_id, fresh_hours int default 1, warn_hours int default 24, stale_hours int default 72
   (iban ve iban_holder sadece onay sonrası WhatsApp mesajında kullanılır; anon'a AÇILMAZ — public_wholesalers görünümüne koyma.)
2. branches: id, wholesaler_id, name, short_name, sort_order
3. staff: id, wholesaler_id, branch_id, display_name   (çalışan bir kez listeden kendini seçer)
4. products: id, wholesaler_id, code, name, category, price_per_dozen numeric, image_url, source text ('drive'|'upload'|'seed'), drive_file_id text null, drive_md5 text null, is_active bool default true, created_at
   unique(wholesaler_id, code), unique(wholesaler_id, drive_file_id)
5. stock: product_id, branch_id, status stock_status default 'var', quantity_dozen int null, location_code text null, needs_check bool default false, updated_at timestamptz default now(), updated_by_name text null
   primary key(product_id, branch_id)
6. stock_movements: id, product_id, branch_id, prev_status, new_status, prev_quantity, new_quantity, reason movement_reason, actor_name, order_id null, created_at
7. orders: id, wholesaler_id, public_code text unique (6 karakter, örn. "K7M2QA"), customer_name, customer_phone, note, status order_status default 'talep', created_at, confirmed_at, ready_at
8. order_items: id, order_id, product_id, quantity_dozen int check > 0, suggested_branch_id null, assigned_branch_id null, status item_status default 'bekliyor', note
9. order_branch_tasks: order_id, branch_id, status task_status default 'bekliyor', started_at, ready_at, primary key(order_id, branch_id)

GÖRÜNÜM
public_catalog (security_invoker = true): aktif ürünler + her şube için {branch_id, short_name, status, quantity_dozen, updated_at} JSON dizisi + overall_status ('var' > 'az' > 'yok' önceliğiyle en iyisi) + last_updated_at (durumu var/az olan şubelerin en yeni updated_at'i).
Bu görünümde müşteri bilgisi YOK.

FONKSİYONLAR (hepsi security definer; anon ve authenticated'dan EXECUTE yetkisini kaldır, sadece service_role çalıştırabilsin)
a) set_stock_status(p_product, p_branch, p_status, p_quantity, p_actor, p_reason, p_order default null)
   → stock'u günceller (updated_at = now(), needs_check = false), stock_movements'a satır ekler.
b) report_not_on_shelf(p_product, p_branch, p_actor, p_order)
   → stock.status DEĞİŞMEZ; needs_check = true; movement reason 'rafta_bulunamadi'.
c) suggest_branch(p_product, p_qty, p_wholesaler) → uuid null
   Sıra: (1) varsayılan şube 'var' ve taze (updated_at > now() - stale_hours) ve (quantity null veya >= p_qty),
         (2) başka şube aynı koşullarla,
         (3) 'var' ama bayat,
         (4) 'az',
         (5) null.
   needs_check = true olan şubeleri bir alt sıraya düşür.
d) create_order_request(p_slug, p_name, p_phone, p_note, p_items jsonb [{product_id, quantity_dozen}])
   → order (status 'talep', rastgele public_code) + her kalem için suggested_branch_id = suggest_branch(...). Dönüş: order id ve public_code.
e) confirm_order(p_order, p_items jsonb [{item_id, assigned_branch_id | null, unavailable bool}])
   → kalemleri ata ya da 'temin_edilemez' yap; atanan şubeler için order_branch_tasks oluştur; order.status 'onaylandi', confirmed_at.
f) complete_branch_task(p_order, p_branch)
   → task 'hazir'. Bütün task'lar 'hazir' ise order.status 'hazir', ready_at = now(); değilse order 'hazirlaniyor' kalır.
g) reassign_item(p_item, p_new_branch, p_actor)
   → item.assigned_branch_id değişir, status 'bekliyor'; yeni şube için task yoksa oluştur; movement reason 'yeniden_atama' (stok değişmeden, bilgi amaçlı satır).

RLS
- Bütün tablolarda RLS AÇIK.
- anon için SADECE şu SELECT politikaları: products (is_active = true), stock, branches, wholesalers (sadece name, slug, whatsapp_phone okunacak; kolonları görünüm üzerinden sınırlamak istersen public_wholesalers görünümü yap).
- staff, orders, order_items, order_branch_tasks, stock_movements: anon/authenticated için HİÇBİR politika yok (service_role RLS'i zaten aşar).

REALTIME
- alter publication supabase_realtime add table stock;  (sadece stock)

İNDEKSLER
stock(branch_id), order_items(order_id), order_items(assigned_branch_id), stock_movements(product_id, created_at desc), orders(wholesaler_id, created_at desc).

En sona, anon rolüyle orders tablosunun okunamadığını gösteren kısa bir test sorgusu yorum satırı olarak ekle.
~~~

### Prompt 2.2 — Örnek veri

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: scripts/seed.ts ve scripts/reset-demo.ts (tsx ile, service role key ile, SADECE yerelde çalışır).

seed.ts
1. Toptancı "Demo Bijuteri", slug "demo-bijuteri", whatsapp_phone "905550000000" (sahte), iban "TR00 0000 0000 0000 0000 0000 00" (açıkça sahte), iban_holder "Demo Bijuteri Tic. (örnek)".
2. Şubeler: "Eminönü Merkez" (varsayılan, short "Merkez"), "Mahmutpaşa" (short "Mahmutpaşa").
3. Çalışanlar: Ayşe (Merkez), Mehmet (Merkez), Zeynep (Mahmutpaşa).
4. Ürünler: seed-images/ klasöründen (alt klasör = kategori, dosya adı "BK-001 Pembe inci küpe.jpg"). Fotoğrafları public "products" bucket'ına yükle. source = 'seed'. Fiyat: kategoriye göre 180–900 TL, 10'un katı.
   (Faz 3'teki Drive içe aktarma da aynı sonucu üretecek; seed demo yedeğidir.)
5. Stok dağılımı (demo hikâyesi için bilerek böyle):
   - ~%55 iki şubede 'var'
   - ~%15 sadece Mahmutpaşa'da 'var', Merkez'de 'yok'
   - ~%15 bir şubede 'az'
   - ~%10 iki şubede 'yok'
   - ~%5 'var' ama updated_at 4 gün önce (bayat → "Teyit gerekiyor" görünsün)
   - BK-001: iki şubede 'var', Merkez'de raf A-01-1, güncelleme 10 dk önce (demoda Merkez'de "tükendi" yapılacak ürün)
   - Ürünlerin ~%70'inde raf adresi olsun (A küpe, B kolye, C bileklik, D diğer; sıra 01–06, kanca 1–5), ~%30'unda olmasın (isteğe bağlı olduğunu göstermek için).
   - Ürünlerin ~%20'sinde quantity_dozen dolu olsun.
   - updated_at değerleri 5 dk ile 30 saat arasında dağılsın; updated_by_name çalışan adlarından.
6. 2 geçmiş sipariş: biri 'hazir', biri 'teslim'. Müşteri adları kurgusal ("Butik Lale", "Mina Aksesuar"), telefonlar 90555000xxxx.
7. Her stok satırı için 'ice_aktarma' nedenli bir stock_movements kaydı.

reset-demo.ts
- Siparişleri siler, stoğu seed'deki başlangıç durumuna döndürür (BK-001 dahil), needs_check'leri sıfırlar, updated_at'leri yeniden "şimdi"ye göre dağıtır.
- package.json: "seed", "reset-demo" script'leri.
~~~

**Kontrol listesi**
- [ ] Anon anahtarla `orders` tablosu okunamıyor (test edin)
- [ ] `npm run seed` ve `npm run reset-demo` çalışıyor

---

## FAZ 3 — Katalog oluşturma: Drive'dan içe aktarma ve toplu fotoğraf yükleme

**Amaç:** "Toptancı yeni bir şey öğrenmiyor. Drive klasörünün linkini yapıştırıyor, katalog oluşuyor."

### Prompt 3.1 — Drive'dan içe aktarma (herkese açık link)

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: Herkese açık bir Google Drive klasöründen ürün içe aktarma.

ARAYÜZ (/panel → "Katalog" sekmesi)
- "Drive klasörünü bağla" kartı: link alanı + "İçe aktar" butonu.
- Kart üstünde kısa bilgi: "Klasör 'Bağlantıya sahip herkes görüntüleyebilir' olmalı. Fotoğraflar müşteri kataloğunda görünecek."
- Onay kutusu (zorunlu): "Bu fotoğrafların müşteri kataloğunda gösterilmesini onaylıyorum."
- İlerleme çubuğu: "24 / 38 ürün aktarıldı". Bitince özet: "31 yeni, 5 güncellendi, 2 atlandı" + "Kataloğu aç".
- Bağlanan klasör ID'si wholesalers tablosuna kaydedilsin (drive_folder_id kolonu ekle); sonra "Yeniden tara" butonu çıksın.

SUNUCU: POST /api/drive/import (owner çerezi gerekli)
1. Linkten klasör ID'sini çıkar (folders/<id>, ?id=<id> biçimleri).
2. Drive API v3 files.list, API key ile:
   - q: "'<id>' in parents and trashed = false"
   - fields: nextPageToken, files(id, name, mimeType, md5Checksum, modifiedTime)
   - pageSize 1000, supportsAllDrives=true, includeItemsFromAllDrives=true
   - nextPageToken bitene kadar sayfala.
3. Alt klasörleri (mimeType application/vnd.google-apps.folder) 1 seviye tara; alt klasör adı = kategori. Kök klasördeki görsellerin kategorisi "Diğer".
4. Sadece image/jpeg, image/png, image/webp; 10 MB üstünü atla.
5. Dosya adından kod ve ad: "BK-001 Pembe inci küpe.jpg" → code "BK-001", name "Pembe inci küpe". Kod yoksa "IMP-001" gibi otomatik kod.
6. drive_file_id ile eşleştir:
   - Yeni dosya → indir (files/<id>?alt=media&key=...), Storage'a yükle, ürün oluştur, bütün şubelerde stok 'var' (raf boş), movement 'ice_aktarma'.
   - Var olan ve md5 değişmiş → fotoğrafı yenile.
   - Var olan ve md5 aynı → atla.
   - Klasörden silinmiş → is_active = false (silme yok).
7. İşlemi 5'erli gruplar halinde paralel yap; Vercel zaman aşımına takılmamak için gerekirse istemci "devam" çağrısı yapsın (cursor ile parça parça içe aktarma).
8. Türkçe ve anlaşılır hatalar:
   - 403/404 → "Klasör herkese açık değil. Drive'da Paylaş → 'Bağlantıya sahip herkes' seçin."
   - İndirme engelliyse → "Klasörde 'indirmeyi engelle' açık. Bu ayarı kapatın."
   - API kotası → "Google şu an yanıt vermiyor, birkaç dakika sonra tekrar deneyin."

DEMO YEDEĞİ: Aynı sekmede "Örnek kataloğu yükle" butonu (seed verisini yükleyen sunucu route'u, owner çerezi gerekli).
~~~

### Prompt 3.2 — Toplu fotoğraf yükleme (Drive kullanmayanlar için yedek)

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: /panel → "Katalog" sekmesine "Fotoğraf yükle" seçeneği ekle.

- Çoklu dosya seçimi (telefonda galeriden de seçilebilsin), sürükle-bırak.
- Kategori seçimi (tek seferde bütün yüklenenlere).
- Dosya adından kod/ad çıkarma (Drive'daki ile aynı yardımcı fonksiyon: src/lib/parseFileName.ts).
- Yükleme imzalı URL ile doğrudan Storage'a: sunucu route'u (owner çerezi) createSignedUploadUrl üretir, istemci yükler, sonra sunucuya ürün kaydı için bildirir.
- Yüklenenlerin önizleme ızgarası, her birinde ad ve fiyatı yerinde düzenleyebilme (inline input). Hepsi isteğe bağlı.

⭐ BONUS: CSV içe aktarma (kod, ad, kategori, fiyat, merkez_durum, mahmutpasa_durum, raf). Sadece vakit kalırsa.
~~~

**Kontrol listesi**
- [ ] Demo Drive klasörünün linki yapıştırılınca katalog oluşuyor
- [ ] "Yeniden tara" yeni eklenen fotoğrafı buluyor, değişmeyenleri atlıyor
- [ ] Drive çalışmazsa "Örnek kataloğu yükle" butonu kurtarıyor

---

## FAZ 4 — Müşteri kataloğu ve sipariş talebi

### Prompt 4.1 — Katalog

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: /katalog/[slug] — müşteri (butik) sayfası. Giriş yok, WhatsApp'tan gelen linkle açılır.

VERİ
- public_catalog görünümünden anon istemciyle oku. overall_status = 'yok' olan ürünleri GÖSTERME.

ÜST KISIM
- Toptancı adı; altında "Stok bilgisi mağazadan canlı güncellenir" ve yeşil nokta.
- Kategori çipleri (yatay kaydırma) + arama (kod/ad).

ÜRÜN KARTI (mobilde 2 sütun, tablette 3, masaüstünde 4)
- Kare fotoğraf (dokununca büyük görünüm), kod (küçük, gri), ad, "₺X / düzine".
- Stok satırı:
  - 'az' ise turuncu "Son düzineler"
  - Tazelik etiketi (src/lib/freshness.ts → getFreshness(updatedAt, wholesaler eşikleri)):
    - ≤ fresh_hours  → yeşil "Güncel · 12 dk önce"
    - ≤ warn_hours   → gri "5 saat önce güncellendi"
    - ≤ stale_hours  → turuncu "Dün güncellendi · kontrol önerilir"
    - > stale_hours  → kırmızı çerçeveli "Stok teyidi gerekir"
  - Ürünün olduğu şubeler küçük çip olarak: "Merkez · Mahmutpaşa"
- "+" butonu → sipariş listesine 1 düzine; sonra − 1 + sayacı.

SİPARİŞ LİSTESİ (uygulamada satın alma ve ödeme YOK)
- Altta sabit çubuk: "Listem: 5 ürün · 8 düzine · tahmini ₺X" + "WhatsApp'tan gönder".
- Liste localStorage'da (try/catch).
- "WhatsApp'tan gönder" → sheet: ad, telefon (zorunlu), not (isteğe bağlı). Ad/telefon sonraki sefer için hatırlanır.
- Sheet'te açık bilgi cümlesi: "Listeniz toptancıya WhatsApp'tan gider. Toptancı stoğu teyit edip size WhatsApp'tan toplam tutarı ve ödeme bilgisini (IBAN) yazacaktır. Uygulama üzerinden ödeme alınmaz."
- Hiçbir yerde "Satın al", "Öde", "Ödeme yap" butonu ya da kart/ödeme formu OLMAYACAK.

GÖNDERME (tek dokunuşta iki iş)
1. POST /api/orders (herkese açık route) → sunucuda doğrula (zod: ad 2–60 karakter, telefon 10–13 rakam, 1–100 kalem, düzine 1–500), create_order_request RPC'sini service role ile çağır → public_code döner.
2. Hemen ardından WhatsApp açılır: wa.me/<whatsapp_phone>?text=
   "Merhaba, CanlıRaf kataloğunuzdan sipariş listem (No: K7M2QA):
   - BK-001 Pembe inci küpe × 2 düzine
   - ...
   Toplam: 8 düzine, tahmini ₺X
   Stok teyidi ve ödeme bilgisini bekliyorum."
   (Mobilde aynı sekmede window.location ile aç; popup engeline takılmamak için kayıt isteği bitince açılsın. Kayıt başarısız olursa WhatsApp yine de açılsın, mesajda no yerine "No: —" yazsın.)
3. Uygulamada kalan ekran: "Listeniz gönderildi · No: K7M2QA. Toptancı stoğu teyit edince WhatsApp'tan toplam tutarı ve IBAN'ı iletecek." + "WhatsApp'ı tekrar aç" butonu.
- Basit kötüye kullanım koruması: aynı IP'den dakikada en fazla 5 talep (bellek içi sayaç, demo).
- Listeyi temizle.

YÜKLEME / HATA
- Skeleton kartlar; hata olursa sade Türkçe mesaj ve "Tekrar dene".
~~~

### Prompt 4.2 — Katalogda canlı stok

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: Katalog sayfasına Supabase Realtime ile canlı stok güncellemesi ekle.

- anon istemciyle stock tablosundaki UPDATE olaylarına abone ol; sadece ekrandaki ürünlerin değişikliklerini işle.
- Değişen ürünün şube durumlarını yerelde güncelle ve overall_status'u yeniden hesapla (src/lib/stock.ts → getOverallStatus — public_catalog'daki mantıkla birebir aynı).
- overall_status 'yok' olursa: kart 1 sn solarak kaybolsun; sipariş listesindeyse çıkar ve toast göster: "BK-001 Pembe inci küpe az önce tükendi, listenizden çıkarıldı."
- 'az' olursa rozet anında değişsin; tazelik etiketi "Güncel · az önce" olsun.
- Tekrar 'var' olursa ürün geri gelsin.
- Bağlantı koparsa üstte ince bir "Bağlantı yeniden kuruluyor…" çubuğu; ayrıca yedek olarak 15 sn'de bir sessiz yenileme.
~~~

**Kontrol listesi**
- [ ] Tükenen ürün görünmüyor, bayat ürün "Stok teyidi gerekir" diyor
- [ ] Talep veritabanına düşüyor, her kalemde suggested_branch_id dolu
- [ ] "WhatsApp'tan gönder" WhatsApp'ı kodlu listeyle açıyor; uygulamada hiçbir ödeme adımı yok
- [ ] Supabase panelinden stok elle değiştirilince katalog anında güncelleniyor

---

## FAZ 5 — Toptancı paneli ve talep onayı

### Prompt 5.1 — Panel

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: /panel — toptancı ekranı (owner çerezi). Telefonda da masaüstünde de iyi görünsün; sunumda projektörde açık olacak.

Sekmeler (?sekme=): Talepler · Siparişler · Stok · Katalog · Paylaş
Siparişlerle ilgili veriler SADECE sunucu route'larından gelir (GET /api/panel/..., owner çerezi). 3 sn'de bir yoklama (polling) yap; sekme görünür değilse durdur.

UYGULAMA İÇİ ROZET (zorunlu)
- "Talepler" sekme başlığında bekleyen talep sayısı rozeti; yeni talep gelince toast ve kısa titreşim.

1. TALEPLER (status = 'talep')
   - Kart: no, müşteri, "5 ürün · 8 düzine · tahmini ₺X", "3 dk önce".
   - Detay ekranı — her kalem bir satır:
     - Fotoğraf, kod, ad, istenen düzine
     - Önerilen şube ve nedeni: "Merkez'de var · 12 dk önce (Ayşe)" / "Sadece Mahmutpaşa'da var" / "Teyit gerekiyor · 4 gün önce" / "Hiçbir şubede görünmüyor"
     - Şube seçici (select) — öneri varsayılan seçili; "Temin edilemez" seçeneği de var.
     - Miktar biliniyorsa "Merkez'de 6 düzine" bilgisi; istenen miktardan azsa turuncu uyarı.
   - Altta: "Onayla" → POST /api/panel/orders/[id]/confirm → confirm_order RPC.
   - Onaydan sonra büyük "Müşteriye WhatsApp'tan yaz" butonu: wa.me/<müşteri telefonu>?text= aşağıdaki mesaj (IBAN sunucudan gelir, owner çerezi gerekli):
     "Merhaba Butik Lale, siparişiniz (No: K7M2QA) onaylandı.
     Hazırlanacaklar:
     - BK-001 Pembe inci küpe × 2 düzine — ₺X
     - ...
     Temin edilemeyen: BK-014 Altın halka küpe
     Toplam: ₺Y
     Ödeme için IBAN: TR.. — Alıcı: ..
     Lütfen açıklamaya sipariş no yazınız: K7M2QA"
     Önce mesaj önizlemesi gösterilsin, toptancı isterse metni düzenleyebilsin, sonra WhatsApp açılsın.
     (Demoda telefonlar ve IBAN sahte; buton mesajı gösterir.)
   - Uygulama ödemeyi almaz ve takip etmez. Ödeme WhatsApp'ta konuşulur, IBAN'a havaleyle yapılır.

2. SİPARİŞLER (onaylandi / hazirlaniyor / hazir / teslim)
   - Durum rozeti + şube görevleri: "Merkez ✓ hazır · Mahmutpaşa ⏳ hazırlanıyor".
   - Sipariş ancak bütün şube görevleri hazır olunca "Hazır" görünür (veritabanı mantığı Faz 2'de).
   - "Teslim edildi" butonu.
   - Toplama sırasında "tükendi" bildirilen kalemler için kırmızı uyarı kartı:
     "BK-001 Merkez'de tükendi. Mahmutpaşa'da var." → [Mahmutpaşa'dan karşıla] (reassign_item) · [Temin edilemez]

3. STOK
   - Tablo: satır = ürün (küçük fotoğraf, kod, ad); sütun = şube. Hücre: durum noktası, varsa miktar ve raf, tazelik ("12 dk").
   - Hücreye tıklayınca küçük sheet: Var / Az / Yok + isteğe bağlı miktar + isteğe bağlı raf → POST /api/stock (set_stock_status, actor "Patron", reason 'manuel').
   - Filtreler: Tümü · Az · Tükenen · Kontrol bekleyen (needs_check) · Bayat · Şubeler arası fark.
   - "Kontrol bekleyenler" kutusu: rafta bulunamayan ürünler → [Buldum, var] / [Tükendi] butonları.
   - Realtime (stock tablosu, anon istemci) ile hücreler anında güncellensin, değişen hücre 1 sn sarı yanıp sönsün.
   - Ürün satırına tıklayınca son 10 stok hareketi (GET /api/panel/movements?product=...): "Ayşe · Merkez · var → yok · tükendi bildirimi · 2 dk önce".

4. KATALOG — Faz 3'teki içe aktarma ekranı.

5. PAYLAŞ
   - Katalog linki, "Kopyala", "WhatsApp'ta paylaş" (wa.me/?text=Güncel kataloğumuz: <link>), QR kod (qrcode.react).
   - ⭐ "Web sitenize ekleyin" gömme kodu (Faz 7'de).

ÖZET ŞERİDİ (en üstte, her sekmede): Bekleyen talep · Hazırlanan sipariş · Kontrol bekleyen ürün · Tükenen ürün.
~~~

**Kontrol listesi**
- [ ] Talep panelde 3 saniye içinde görünüyor ve öneriler mantıklı
- [ ] Onay sonrası WhatsApp mesajında doğru kalemler, toplam, IBAN ve sipariş no var
- [ ] Şube değiştirip onaylayınca doğru şube görevleri oluşuyor
- [ ] Stok tablosu canlı güncelleniyor, stok hareket geçmişi görünüyor

---

## FAZ 6 — Çalışan ekranı

### Prompt 6.1 — Toplama ve stok güncelleme

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: /calisan — telefonda, tek elle, kalabalık mağazada kullanılacak. Butonlar en az 56px, yüksek kontrast, minimum metin.

İLK AÇILIŞ (tek seferlik)
- "Siz kimsiniz?" → çalışan listesi (isim butonları, şube adıyla). Seçim localStorage'da tutulsun. Üstte küçük "Değiştir".

SEKMELER: Siparişler · Stok

1. SİPARİŞLER
   - GET /api/staff/tasks?branch=... (staff çerezi): bu şubenin 'bekliyor' veya 'hazirlaniyor' durumundaki görevleri. 3 sn yoklama.
   - Sekme başlığında bekleyen görev rozeti; yeni görev gelince titreşim.
   - Kart: no, müşteri adı, "Bu şubeden 4 ürün · 7 düzine", "Onaylandı · 5 dk önce".

2. TOPLAMA EKRANI
   - Açılınca task 'hazirlaniyor'.
   - Sadece bu şubeye atanmış kalemler. Sıralama: önce raf adresi olanlar (A-01-1 → D-06-5), sonra raf adresi olmayanlar (kategoriye göre).
   - Kalem kartı:
     - Büyük fotoğraf (en az 96px) — çalışan ürünü gözüyle eşleştirir
     - Varsa raf adresi ÇOK BÜYÜK ve kalın; yoksa küçük gri "Raf adresi yok"
     - Kod, ad, "2 düzine"
     - [✓ Aldım] (yeşil, büyük) ve [Bulamadım] (kırmızı çerçeveli)
   - Aldım → POST /api/staff/items/[id]/picked → item 'toplandi'; kart soluklaşıp alta iner.
   - Üstte ilerleme: "3 / 4 toplandı".

3. "BULAMADIM" AKIŞI — İKİ AYRI İŞLEM
   Bulamadım'a basınca alttan sheet, iki büyük seçenek:
   a) "Rafta yok, kontrol edilsin" (sarı)
      → report_not_on_shelf. Stok DEĞİŞMEZ, ürün katalogda kalır, panelde "Kontrol bekleyen" olur.
      → Kalem 'bekliyor' kalır, kartta "kontrol istendi" etiketi.
   b) "Şubede tamamen tükendi" (kırmızı) — altında küçük açıklama: "Başka yerlere de baktım, bu şubede kalmadı."
      → Onay: "BK-001 Merkez'de 'tükendi' olarak işaretlenecek. Emin misiniz?" [Evet, tükendi] [Vazgeç]
      → set_stock_status(..., 'yok', reason 'tukendi_bildirimi', order id)
      → Diğer şubelerdeki durumu göster: "Mahmutpaşa'da var · 2 saat önce. Toptancıya bildirildi."
      → Kalem, panelde yeniden atama uyarısına düşer (Faz 5).

4. ŞUBE GÖREVİNİ BİTİRME
   - Bütün kalemler 'toplandi' (ya da toptancı tarafından yeniden atanmış / temin edilemez) olunca "Bu şubenin kısmı hazır" butonu → complete_branch_task.
   - Sipariş başka şubede de hazırlanıyorsa: "Sipariş, Mahmutpaşa'nın kısmı bekleniyor." mesajı.

5. STOK SEKMESİ (/calisan?mod=stok)
   - Arama + bu şubedeki ürünlerin fotoğraf ızgarası; kontrol bekleyenler en üstte sarı çerçeveyle.
   - Ürüne dokununca: 🟢 Var / 🟡 Az / 🔴 Tükendi (tek dokunuş kaydeder) + isteğe bağlı "Miktar" ve "Raf adresi" alanları (katlanmış).
   - Kontrol bekleyen üründe: [Buldum, var] / [Tükendi].
   - Her kayıt → POST /api/stock (staff çerezi, actor = seçilen çalışan adı).
~~~

**Kontrol listesi**
- [ ] İki telefonla uçtan uca test: talep → onay → çalışanın ekranı
- [ ] "Rafta yok, kontrol edilsin" ürünü katalogdan kaldırmıyor
- [ ] "Şubede tükendi" ürünü Merkez'de "yok" yapıyor, katalog ve panel anında güncelleniyor
- [ ] İki şubeli siparişte, iki şube de hazır olmadan sipariş "Hazır" olmuyor

---

## FAZ 7 — Canlı güncelleme ve sahne ekranı

### Prompt 7.1

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: Sunum için sahne ekranı ve gömülebilir katalog.

A) /sahne (owner çerezi) — projektörde açık kalacak
- Ekran ikiye bölünür: solda /panel?sekme=stok (ya da siparisler, üstte küçük geçiş), sağda /katalog/demo-bijuteri (iframe'ler).
- Altta ince bir "Son hareketler" şeridi: stock_movements'tan son 5 kayıt (sunucu route'u, 3 sn yoklama) — "Ayşe · Merkez · BK-001 → Tükendi · az önce".

B) ⭐ /embed/[slug] — gömülebilir katalog
- Katalogun sade sürümü: başlık ve sipariş listesi yok, ürün ızgarası + durum + tazelik, Realtime aynı şekilde.
- Kartta "Listeye ekle" → /katalog/[slug]?ekle=<product_id> (yeni sekmede, ürün sipariş listesine eklenmiş).
- Panel → Paylaş'ta gömme kodu:
  <iframe src="https://<alan-adi>/embed/demo-bijuteri" style="width:100%;border:0;min-height:800px" loading="lazy"></iframe>

C) ⭐ /ornek-site — gömme kodunu gösteren örnek sayfa
- Kurgusal bir toptancı sitesi görünümü (gerçek marka, logo ya da isim YOK; farklı font ve renk).
- En üstte belirgin şerit: "Demo amaçlı örnek sayfa — CanlıRaf gömme kodu ile eklendi. Gerçek bir e-ticaret entegrasyonu değildir."
- Ortada /embed iframe'i.
- Vakit varsa /sahne'nin sağ tarafı için katalog ↔ örnek site geçişi.
~~~

**Kontrol listesi**
- [ ] Telefonda "Şubede tükendi" seçilince `/sahne` ekranında panel ve katalog 1–2 saniye içinde güncelleniyor
- [ ] Hareket şeridi değişikliği gösteriyor

---

## FAZ 8 ⭐ — Bonuslar (sadece her şey çalışıyorsa)

Öncelik sırasıyla:

~~~text
[Ana Bağlam Promptu yukarıda]

GÖREV: Bonus PWA özellikleri — hepsi destek yoksa SESSİZCE atlanacak, hiçbir akış bunlara bağlı olmayacak.

1. Uygulama ikonu rozeti: bekleyen talep (panel) / bekleyen görev (çalışan) sayısını
   if ('setAppBadge' in navigator) navigator.setAppBadge(n).catch(() => {}) ile yaz; 0'da clearAppBadge.
   Not: Her tarayıcı/cihazda çalışmaz (iOS'ta ana ekrana ekli uygulama ve bildirim izni gerekir); demo bu özelliğe dayanmayacak.
2. Manifest kısayollarının (Faz 1.2'de eklendi) Android'de doğru sayfayı açtığını kontrol et.
3. Genel cila: boş durum ekranları (emoji + kısa Türkçe metin), buton basma geri bildirimi, sade geçiş animasyonları, İngilizce metin kalmadığının kontrolü, Lighthouse'ta bariz PWA/erişilebilirlik sorunlarının düzeltilmesi.
~~~

---

## FAZ 9 — Kod dondurma, prova, yedek plan

**15:00'te kod dondurulur.** Bu saatten sonra sadece demoyu bozan hatalar düzeltilir.

### Cihaz düzeni

| Cihaz | Açık olan | Kim |
|---|---|---|
| Laptop (projektör) | `/sahne` | Sunucu |
| Telefon 1 | Katalog linki (WhatsApp'tan açılmış gibi) | "Butik sahibi" |
| Telefon 2 | Ana ekrandaki CanlıRaf, çalışan modu (**Android tercih edin**) | "Çalışan" |

Telefon ekranları projektöre yansıtılamıyorsa telefonları kameraya tutun.

### Demo senaryosu (3 dakika)

| Süre | Ne olur | Ne söylenir |
|---|---|---|
| 0:00–0:30 | **Problem** | Gerçek alıntı + "X toptancıyla görüştük". *"Müşteri eski bir Drive fotoğrafına bakıp sipariş veriyor, ürün rafta yok."* |
| 0:30–0:50 | Panel → Katalog: Drive linki → katalog oluşmuş (önceden içe aktarılmış, "Yeniden tara" gösterilir) | "Toptancı yeni bir şey öğrenmiyor. Drive klasörü zaten var." |
| 0:50–1:15 | **Telefon 1:** WhatsApp'tan gelen link, BK-001 dahil 3 ürün listeye eklenir, tazelik etiketleri gösterilir, "WhatsApp'tan gönder" → WhatsApp'ta kodlu liste açılır | "Uygulama yok, fotoğraf atmak yok. Liste yine WhatsApp'tan gidiyor, ama artık kodlu ve stokta olan ürünlerden oluşuyor." |
| 1:15–1:40 | **Projektör:** talep düşer; sistem her kalem için şube önerir; toptancı onaylar → "Müşteriye WhatsApp'tan yaz" mesaj önizlemesi: toplam tutar + IBAN + sipariş no | "Sistem öneriyor, karar toptancıda. Ödeme bugünkü gibi WhatsApp'ta konuşulup IBAN'a yapılıyor. Para uygulamadan geçmiyor, komisyon yok." |
| 1:40–2:10 | **Telefon 2:** görev düşer; fotoğraf ve raf adresiyle toplar; BK-001'de "Bulamadım" → iki seçenek gösterilir → "Şubede tamamen tükendi" | "Rafta bulamamak ile tükenmek aynı şey değil. Yanlış alarm katalogu bozmuyor." |
| 2:10–2:30 | **VAY ANI:** projektörde BK-001 Merkez'de kırmızıya döner, katalogdan kaybolur, hareket şeridine düşer; panelde "Mahmutpaşa'da var → Mahmutpaşa'dan karşıla" | "Tek dokunuş: panel ve katalog aynı anda güncellendi." |
| 2:30–3:00 | **Kapanış** | Jüri mesajı (aşağıda) + 100 işletme planı + gelir modeli + yol haritası |

**Jüriye verilecek mesaj:**
> "Müşteri artık eski bir Drive fotoğrafına güvenerek sipariş vermiyor. Çalışan ürün aramakla vakit kaybetmiyor. Toptancı da şubelerindeki ürün durumunu tek yerden görüyor."

### Prova kontrol listesi
- [ ] Senaryo baştan sona en az 5 kez prova edildi; her provadan önce `npm run reset-demo` çalıştırıldı
- [ ] Demo, Vercel'deki yayın adresinden yapılıyor
- [ ] Telefon hotspot'u hazır (etkinlik Wi-Fi'ına güvenmeyin)
- [ ] Telefonlarda ekran kilidi süresi uzun, bildirimler sessiz, parlaklık tam
- [ ] Uygulama iki telefonda da önceden ana ekrana eklenmiş ve PIN'le giriş yapılmış
- [ ] **Yedek video** çekildi (canlı demo çökerse videoya geçilecek)

---

## 10. Case'in 5 sorusu: sunumda verilecek cevaplar

### 1. Hangi işletme türü, hangi engel?
Eminönü'ndeki **çok şubeli bijuteri toptancıları**. Engel: **bilgi kopukluğu ve alışkanlık.** Stok bilgisi raftaki gerçekle, Drive'daki katalogla ve web sitesiyle bağlantılı değil. Esnaf Drive ve WhatsApp'tan vazgeçmek istemiyor.
→ Görüşmelerden alıntılar ve kaç işletmeyle görüştüğünüz burada.

### 2. Çözüm nedir, işletme sahibi nasıl kullanır?
- **Kurulum:** Drive klasör linki yapıştırılır, katalog oluşur.
- **Günlük kullanım:** Müşteriye tek link gönderilir. Müşterinin listesi WhatsApp'tan gelir ve aynı anda panele düşer. Toptancı onaylar, tek dokunuşla müşteriye tutar ve IBAN'ı yazar. Ödeme her zamanki gibi havaleyle yapılır. Çalışan telefonundan toplar ve stok durumunu tek dokunuşla günceller.
- Esnafın **ekstra veri girişi yapması gerekmez.** Stok bilgisi, normal işin (sipariş toplamanın) yan ürünü olarak güncellenir.

### 3. Neden kullanmaya devam etsin?
- Siparişler artık bu kanaldan **düzenli ve kodlu** geliyor. Geri dönüp fotoğraf eşleştirmek istemeyecek.
- Müşterisi (butik) linke alışıyor ve linki kendisi istemeye başlıyor.
- Tazelik etiketi, stoğun güncel tutulması için doğal bir hatırlatma işlevi görüyor.
- Panel, hangi ürünün tükendiğini, hangisinin hareketsiz kaldığını ve şubeler arası farkları gösteriyor.

### 4. 100 işletmeye nasıl ulaşılır? (hedef senaryo, doğrulanmış tahmin değildir)
1. **İlk 10 toptancı:** Eminönü, Tahtakale ve Mahmutpaşa'da pilot. Ücretsiz kurulum ve ilk katalog aktarımı yerinde, ekip tarafından yapılır.
2. **30 toptancı:** Pilot kullanıcıların referansları. Aynı han ve sokaktaki komşu toptancılar ("yan dükkân kullanıyor" etkisi).
3. **100 toptancı:** Han yönetimleri, esnaf dernekleri, ticaret odaları ve sektör toplulukları.
- **Ağ etkisi:** Butikler genellikle birden fazla toptancıyla çalışır. Bir toptancının linkine alışan butik, diğer toptancısından da aynı linki ister. Bu yüzden **butik tarafı her zaman ücretsiz.**

### 5. Maliyeti kim karşılar, çözüm nasıl sürdürülür?
- **Toptancı öder:** düşük, sabit, şube başına aylık abonelik. **Satıştan komisyon alınmaz.**
- **Butikler (alıcılar) ücretsiz.**
- Fiyatı görüşmelerdeki **ödeme isteği sorularına** göre belirleyin. Sunumda, bulgularınıza dayanan bir aralık verin.
- Altyapı maliyeti düşük: yönetilen servislerin (Supabase, Vercel) ücretsiz ve düşük ücretli katmanları. Fotoğraflar sıkıştırılarak saklanır.

### Pilotta ölçülecek metrikler
> **Gerçek veri yoksa sonuç uydurmayın.** "Pilotta şunları ölçmeyi hedefliyoruz" deyin. Görüşmelerde topladığınız mevcut durum tahminlerini ("sipariş hazırlamak yaklaşık X dakika sürüyor") başlangıç değeri olarak verebilirsiniz.

| Metrik | Nasıl ölçülür? |
|---|---|
| Ürün arama süresi | Sipariş hazırlamada önce / sonra |
| Sipariş hazırlama süresi | Onaydan "hazır"a kadar geçen süre (sistemde kayıtlı) |
| Stok uyuşmazlığı | "Tükendi" bildirimi alan onaylı kalem sayısı |
| Fotoğraf gönderme ihtiyacı | WhatsApp'tan gelen manuel fotoğraf talebi sayısı (toptancının beyanı) |
| Eksik / iptal kalem | "Temin edilemez" ve iptal edilen kalemler |

---

## 11. Jüri soruları için hazır cevaplar

- **"Stok neden adetle değil?"** → Görüşmelerde esnafın kesin sayı tutamadığını gördük. Var/az/yok sinyali, tazelik ve toptancı onayıyla birleşince yeterli. Adet bilen işletme isterse girebiliyor.
- **"Stok bilgisi yanlışsa ne olur?"** → Sipariş önce talep. Toptancı onaylamadan kesinleşmiyor. Tazelik etiketi bilginin yaşını açıkça gösteriyor. Rafta bulamamak ile tükenmek ayrı işlemler.
- **"ikas ya da Theo'dan farkınız ne?"** → Onlar son tüketiciye satış ve web sitesi çözümleri. Biz toptancı ile işletme arasında çalışıyoruz: çok şubeli stok, sipariş onayı ve mağaza içinde sipariş toplama.
- **"Drive klasörünün herkese açık olması sorun değil mi?"** → Fotoğraflar zaten müşteriye gönderilen katalog fotoğrafları. Toptancı içe aktarırken bunu açıkça onaylıyor. İleride gizli klasörler için Google hesabıyla bağlantı seçeneği gelecek.
- **"Yapay zekâ var mı?"** → İlk sürümde temel süreci kusursuz çalıştırmayı seçtik. Yol haritasındaki ilk yapay zekâ özelliği **fotoğraftan ürün bulma:** butik, gördüğü bir takının fotoğrafını yükler, sistem katalogdaki benzer ürünleri stok durumlarıyla birlikte gösterir.
- **"Ödeme neden uygulamada yok?"** → Esnaf bugün zaten WhatsApp'ta anlaşıp IBAN'a havaleyle çalışıyor. Bu alışkanlığı bozmuyoruz. Para uygulamadan geçmediği için komisyon yok, güven sorunu yok, ödeme altyapısı ve lisans maliyeti yok.
- **"Veri güvenliği?"** → Müşteri bilgileri tarayıcıya açılmıyor. Bütün yazmalar sunucu üzerinden yapılıyor. Çalışan ve patron ekranları PIN'li. Gerçek üründe işletme hesapları ve tablo bazlı erişim kuralları gelecek.

---

## 12. Riskler ve B planları

| Risk | B planı |
|---|---|
| Realtime gecikiyor ya da kopuyor | Katalogda 15 sn, panelde 3 sn yedek yenileme |
| Drive içe aktarma sahnede çalışmıyor | Katalog önceden içe aktarılmış olacak; ayrıca "Örnek kataloğu yükle" butonu var |
| İkon rozeti ya da kısayol çalışmıyor | Demo bunlara dayanmıyor, uygulama içi rozet var |
| iPhone'da PWA farklı davranıyor | Çalışan telefonu olarak Android kullanın |
| İnternet yok | Hotspot ve yedek video |
| Vakit yetmiyor | Plan B'ye geçin. **Faz 4, 5, 6 ve stok Realtime'ı demonun çekirdeği.** |

---

## 13. Yapay zekâ kodlama aracıyla çalışırken ipuçları
- Her faz ayrı bir sohbette yapılmalı. Önce Ana Bağlam Promptu yapıştırılır.
- Prompttan sonra şunu ekleyin: **"Önce planını madde madde yaz, onaylarsam kodla."**
- Her fazdan sonra commit atın: `git commit -m "Faz 5: talep onayı"`
- Hata alınca hata mesajının **tamamını** ve ilgili dosyayı yapıştırın.
- Şema değişirse `schema.sql` dosyasını da güncelletin ve ekiple paylaşın.
- Kod üretildikten sonra, özellikle güvenlik için şunu ayrıca sorun: **"Service role anahtarı istemci koduna sızıyor mu, anon rol hangi tabloları okuyabiliyor? Kontrol et."**
