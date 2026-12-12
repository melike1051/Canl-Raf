# CanlıRaf Pazar Yeri — Plan

> **Hedef:** CanlıRaf'ı tek toptancının canlı kataloğundan, **bijuteri toptancıları ile takı satan küçük işletmeleri (butik, parakende) buluşturan bir B2B pazar yeri**ne dönüştürmek.
> Toptancı satar, küçük işletme toptancıları keşfeder, takip eder ve sipariş verir. Toptancı isterse ücretli tanıtımla öne çıkar; küçük işletme bunu **"Sponsorlu"** etiketiyle görür.
> **İki ayrı giriş vardır:** **Toptancı girişi** (toptancı sahibi ve çalışanları) ve **Küçük işletme (parakende) girişi**. Her biri kendi kaydı, kendi ekranları ve kendi yetkileriyle.

İlgili belgeler: [hackathon-demo-plan.md](hackathon-demo-plan.md) (mevcut demo), [DEMO.md](DEMO.md), `/kesfet` demo ekranı (bu planın tıklanabilir taslağı).

---

## 1. Roller

| Rol | Kim | Ne yapar | Bugün |
|---|---|---|---|
| **Küçük işletme** (parakende) | Takı satan butik, mağaza, Instagram satıcısı | Toptancıları keşfeder, takip eder, puan verir, birden çok toptancıdan sipariş verir, siparişlerini izler | Hesabı yok; katalog linkini anonim açar, her siparişte ad + telefon yazar |
| **Toptancı sahibi** | Bijuteri toptancısı | Kataloğu, stoğu, şubeleri, siparişleri yönetir; öne çıkarma satın alır | Tek toptancı, `.env`'deki `OWNER_PIN` ile girer |
| **Toptancı çalışanı** | Mağaza çalışanı | Sipariş toplar, stok günceller | Tek toptancı, `STAFF_PIN` ile girer |
| **Platform yöneticisi** | CanlıRaf ekibi | Toptancı başvurularını onaylar, öne çıkarmaları yayınlar, şikâyetleri ele alır | Yok |

## 2. Mevcut durum: ne hazır, ne tek toptancıya bağlı

**Hazır olanlar (tekrar kullanılır):**
- Veri modeli zaten çok toptancılı: `branches`, `staff`, `products`, `orders` tablolarının hepsinde `wholesaler_id` var; ürün kodu toptancı içinde benzersiz.
- Katalog sayfası slug ile çalışıyor: `/katalog/[slug]`, `/embed/[slug]`.
- Canlı stok, tazelik etiketi, şube önerisi, sipariş onayı, çalışan toplama akışı toptancı bazında doğru çalışıyor.
- İş kuralları veritabanı fonksiyonlarında; tarayıcı yalnızca okur.

**Tek toptancıya bağlı olanlar (değişmeli):**
- Giriş: PIN'ler ortam değişkeninde, oturumda sadece `role` var, **hangi toptancı** bilgisi yok (`src/lib/session-token.ts`).
- `WHOLESALER_SLUG` ortam değişkeni (Drive içe aktarma vb.) tek toptancıyı varsayıyor.
- Panel ve çalışan API'leri toptancıyı oturumdan değil sabit ayardan buluyor.
- Siparişte müşteri sadece `customer_name` + `customer_phone`; küçük işletme kaydı yok.

## 3. Giriş: iki ayrı kapı

**Bugün:** yalnızca toptancı tarafında giriş var ve o da tek toptancı için: `/giris?rol=owner` (toptancı sahibi) ve `/giris?rol=staff` (çalışan), PIN'ler `.env.local`'da. **Küçük işletme için giriş yok**; katalog linkini anonim açıyor.
**Hedef:** ana sayfada iki ayrı giriş, her biri kendi kaydı ve ekranlarıyla.

```
                        CanlıRaf ana sayfa
          ┌──────────────────────┴──────────────────────┐
   [ Toptancı girişi ]                     [ Küçük işletme girişi ]
   /toptanci/giris                          /isletme/giris
     ├─ Giriş yap → /panel                    ├─ Giriş yap → /kesfet
     ├─ Toptancı olarak başvur                └─ İşletmemi kaydet (ücretsiz)
     │    → yönetici onayı → /panel                → profil → /kesfet
     └─ Çalışan girişi (PIN) → /calisan
```

| | **Toptancı girişi** | **Küçük işletme (parakende) girişi** |
|---|---|---|
| Kim | Toptancı sahibi; çalışanları onun altında | Takı satan butik, mağaza, online satıcı |
| Adres | `/toptanci/giris`, kayıt: `/toptanci/basvuru` | `/isletme/giris`, kayıt: `/isletme/kayit` |
| Kimlik | E-posta + şifre (ya da sihirli bağlantı) | E-posta + şifre (ya da sihirli bağlantı); telefon/SMS sonraki aşama |
| Kayıtta istenen | Firma adı, semt, şube(ler), WhatsApp, vergi no, kategori | İşletme adı, il/ilçe, WhatsApp, satış kanalı, ilgilendiği kategoriler |
| Onay | **Yönetici onayı gerekir** (onaylanmadan pazar yerinde listelenmez, paneli kullanabilir) | Hemen kullanır; doğrulama seviyesi açık soru (§11) |
| Girişten sonra | `/panel` (kendi toptancısının verisi) | `/kesfet` (toptancılar), `/isletme/siparislerim` |
| Çalışanlar | Toptancı panelden çalışan ekler; çalışan ortak telefonda **toptancıya özel PIN** ile `/calisan`'a girer | Tek hesap; birden çok kullanıcı sonraki aşama |
| Göremediği | Başka toptancının siparişleri, müşterileri, stok ve fiyat yönetimi | Başka işletmenin siparişleri, toptancı panelleri, stok hareketleri ve toptancının iç verisi |

**Kurallar:**
- Bir e-posta hesabı **ya toptancıya ya işletmeye** bağlıdır (ilk sürümde ikisi birden değil). Yanlış kapıdan girene doğru kapı önerilir: *"Bu hesap bir toptancı hesabı. Toptancı girişine geçin."*
- Üst menüde giriş yapan tarafın adı ve rolü görünür (ör. "Butik Ayşe · Küçük işletme"), çıkış her ekranda.
- Girişsiz katalog linki (`/katalog/[slug]`) çalışmaya devam eder; işletme isterse siparişi göndermeden önce giriş yapar, ad/telefon otomatik dolar.
- Bugünkü PIN girişi **demo modu** olarak kalır (`npm run yerel` ve sahne demosu bozulmaz).

## 4. Küçük işletmenin göreceği deneyim

Girişten sonra alt menü: **Keşfet** · **Takip ettiklerim** · **Sepet** · **Siparişlerim** · **Bildirimler**.

### 4.1 Keşfet: toptancı listesi (`/kesfet`, girişli)
- Toptancı kartları: ad, semt, şube sayısı, kategoriler, ürün sayısı, puan (yıldız + değerlendirme sayısı), "Bugün güncellendi" gibi canlılık göstergesi.
- **Arama ve filtre:** kategori, semt, "son 24 saatte stok güncelledi", minimum puan.
- **Sıralama:** varsayılan "Size uygun" (kategori eşleşmesi + puan + canlılık). Diğerleri: puan, en yeni ürün, en çok ürün.
- **Öne çıkarılanlar (Sponsorlu):** bkz. §6. Listenin başında en fazla 2 kart, her zaman **"Sponsorlu"** etiketli.
- Toptancıya dokununca: toptancı sayfası (bilgi + kataloğu + Takip et + puan).

### 4.2 Takip ve bildirim
- **Takip et** → tercihler: "Yeni ürün eklendiğinde bildir", "Takip ettiğim/listemdeki ürünün stoğu azalınca bildir".
- Önce **uygulama içi bildirim kutusu** (zil + sayaç). Sonra PWA web push (izin isteyerek). E-posta özet isteğe bağlı.
- Düşük stok metni aciliyet verir ama garanti vermez: *"Merkez şubesinde son düzineler görünüyor. Stok değişebilir; toptancı siparişte teyit eder."*

### 4.3 Sepet ve sipariş
- **Çoklu toptancı sepeti:** işletme birden çok toptancıdan ürün ekler; gönderirken sepet **toptancı başına ayrı talebe** bölünür (her toptancı kendi siparişini bugünkü akışla onaylar).
- **Siparişlerim:** durum (talep → onaylandı → hazırlanıyor → hazır → teslim), toptancının WhatsApp'ı, "aynısını tekrar sipariş et".
- Ödeme bu aşamada da **uygulama dışında** (toptancı IBAN'ı onay mesajında). Pazar yeri para tutmaz; bu hukuki ve vergisel yükü düşük tutar.

### 4.4 Değerlendirme
- Yalnızca **teslim edilmiş siparişi olan** işletme o toptancıya puan verebilir (1–5 yıldız + isteğe bağlı kısa yorum). Sipariş başına bir değerlendirme.
- Toptancı yoruma tek seferlik yanıt yazabilir. Şikâyet/bildir düğmesi yöneticiye düşer.
- Puan ortalaması en az 3 değerlendirmeden sonra gösterilir ("Yeni toptancı" etiketi).

### 4.5 Görselden ürün bulma (Pro, sonraki aşama)
- `/kesfet`'teki demo gerçeğe dönüşür: fotoğraf → takip edilen/tüm toptancıların kataloğunda benzer ürünler.
- Teknik seçenek: ürün görsellerinin gömme vektörleri (pgvector) + benzerlik araması. Ücretsiz planda günlük sınırlı arama, Pro'da sınırsız.

## 5. Toptancının göreceği deneyim

Bugünkü panel (Talepler, Siparişler, Stok, Katalog, Paylaş) kalır; pazar yeri için eklenenler:
- **Vitrin:** pazar yerinde görünen bilgiler (logo, tanıtım, semt, kategoriler), "Pazar yerinde listelen" açık/kapalı.
- **İşletmeler:** sipariş veren ve takip eden küçük işletmelerin listesi (yalnızca kendisiyle ilişkili olanlar), sipariş geçmişi.
- **Değerlendirmeler:** gelen puanlar ve yorumlar, tek seferlik yanıt.
- **Öne çık:** öne çıkarma talebi, aktif paketler, gösterim/tıklama raporu (§6).
- **Ekip:** çalışan ekleme/çıkarma, çalışan PIN'lerini yenileme.
- Siparişler artık anonim telefon yerine çoğunlukla kayıtlı işletmeden gelir: kartta işletme adı, ili ve önceki sipariş sayısı görünür.

## 6. Öne çıkarma (Sponsorlu) kuralları

Küçük işletmenin güvenini korumak için:
1. Ücretli her yerleşim **açıkça "Sponsorlu"** etiketi taşır; etiket kaldırılamaz.
2. Sayfa başına **en fazla 2 sponsorlu kart**, organik listeden görsel olarak ayrılır.
3. Sponsorluk **puanı ve organik sıralamayı değiştirmez**.
4. Alaka şartı: sponsorlu toptancı, işletmenin filtrelediği kategoride ürünü olan toptancılar arasından seçilir.
5. Yalnızca onaylı, son 7 günde stok güncellemiş ve puanı belli bir eşiğin altında olmayan toptancı öne çıkabilir.
6. Gösterim ve tıklama sayıları toptancı panelinde raporlanır (kişisel veri olmadan).

**Satış modeli (aşamalı):**
- **Başta:** öne çıkarma yönetici panelinden elle açılır (haftalık paket, fatura dışarıda). Uygulamada ödeme altyapısı yok.
- **Sonra:** toptancı panelinde "Öne çık" → paket seçimi → ödeme sağlayıcı (iyzico/PayTR gibi) ile kartla ödeme.

## 7. Veri modeli değişiklikleri (taslak)

| Tablo | Amaç | Önemli alanlar |
|---|---|---|
| `retailers` | Küçük işletme profili | `id`, `name`, `city`, `district`, `phone`, `channel`, `categories[]`, `created_at` |
| `memberships` | Kullanıcı ↔ işletme/toptancı bağı | `user_id` (auth.users), `retailer_id` **ya da** `wholesaler_id`, `role` (`retailer_owner`, `wholesaler_owner`, `wholesaler_staff`, `admin`) |
| `wholesalers` (+alanlar) | Pazar yeri vitrini | `status` (`basvuru`/`onayli`/`askida`), `district`, `about`, `logo_url`, `is_listed` |
| `orders` (+alan) | Siparişi işletmeye bağlamak | `retailer_id` (boş olabilir: anonim WhatsApp siparişi sürer) |
| `follows` | Takip ve bildirim tercihleri | `retailer_id`, `wholesaler_id`, `notify_new_product`, `notify_low_stock` |
| `notifications` | Uygulama içi bildirim kutusu | `retailer_id`, `type`, `payload`, `read_at` |
| `reviews` | Değerlendirme | `order_id` (unique), `retailer_id`, `wholesaler_id`, `stars`, `comment`, `reply`, `status` |
| `promotions` | Öne çıkarma | `wholesaler_id`, `placement` (`kesfet_ust`, `kategori`), `starts_at`, `ends_at`, `created_by` |
| `promotion_stats` | Gösterim/tıklama | `promotion_id`, `day`, `impressions`, `clicks` |

**RLS (satır düzeyinde güvenlik):**
- İşletme yalnızca kendi `retailers`, `orders`, `follows`, `notifications` satırlarını görür.
- Toptancı yalnızca kendi `wholesaler_id`'li verisini görür; başka toptancının siparişini ve müşterisini **asla** görmez.
- Anonim ziyaretçi bugünkü gibi yalnızca onaylı toptancıların `public_catalog` / `public_wholesalers` görünümlerini okur. IBAN yine hiçbir zaman açılmaz.
- Değerlendirme yazma bir veritabanı fonksiyonuyla: siparişin o işletmeye ait ve `teslim` durumunda olduğu kontrol edilir.

**Bildirim tetikleme:** `products` ekleme ve `stock` durumunun `az`'a geçişi veritabanı tetikleyicisiyle `notifications`'a satır yazar (takip tercihi açık olan işletmelere). Push, bu tablodan bir sunucu işiyle gönderilir.

## 8. Kimlik doğrulama: teknik geçiş

1. **Supabase Auth** eklenir (e-posta). Oturumda `user_id` → `memberships` ile rol ve işletme/toptancı bulunur.
2. Toptancı sahibi Supabase Auth ile girer; PIN'ler kalkar ya da **toptancı başına** çalışan PIN'i olarak kalır (ortak telefonda hızlı giriş için `staff` tablosunda hash'li PIN).
3. `requireRole()` → `requireMember({ role, wholesalerId })`; bütün panel/çalışan API'leri toptancıyı oturumdan alır, `WHOLESALER_SLUG` kalkar.
4. `src/proxy.ts`: `/isletme/*` ve `/kesfet` (küçük işletme), `/panel/*` ve `/calisan/*` (toptancı), `/yonetim/*` (yönetici) korunur; `/toptanci/giris`, `/isletme/giris`, kayıt sayfaları ve `/katalog/*` açıktır.
5. Oturumda `side` (`toptanci` | `isletme` | `yonetici`) tutulur; her route yalnızca kendi tarafını kabul eder.
6. Geçiş süresince demo PIN yolu ve sahte Supabase (`npm run yerel`) çalışmaya devam eder.

## 9. Fazlar

Her faz kendi başına yayınlanabilir; mevcut sipariş/panel/çalışan akışları her fazdan sonra çalışır durumda kalır.

| Faz | İçerik | Bitti sayılması için |
|---|---|---|
| **P0 — Hazırlık** | Bu plan onaylanır; isimlendirme ("küçük işletme" / "butik"), KVKK aydınlatma metni taslağı | Açık sorular (§11) yanıtlandı |
| **P1 — İki taraflı giriş + çok toptancılı altyapı** | Supabase Auth, `memberships`, ana sayfada **Toptancı girişi / Küçük işletme girişi**, `/toptanci/giris` + başvuru + yönetici onayı (`/yonetim`), `/isletme/giris` + kayıt, toptancıya özel çalışan PIN'i, toptancıyı oturumdan bulma, `WHOLESALER_SLUG` kaldırma | Bir toptancı ve bir küçük işletme ayrı kapılardan girer, yalnızca kendi ekranlarını görür; iki toptancı birbirinin verisini göremez (RLS testleri); demo PIN modu çalışır |
| **P2 — Küçük işletme hesabı** | Profil düzenleme, siparişte otomatik doldurma, `orders.retailer_id`, **Siparişlerim** | İşletme girip sipariş verir, durumunu izler; anonim WhatsApp siparişi hâlâ çalışır |
| **P3 — Pazar yeri keşfi** | Gerçek `/kesfet`: toptancı listesi, arama, filtre, toptancı sayfası, çoklu toptancı sepeti | İşletme 2 toptancıdan tek sepetle sipariş verir; 2 ayrı talep oluşur |
| **P4 — Takip ve bildirim** | `follows`, `notifications`, tetikleyiciler, bildirim kutusu; sonra web push | Takip edilen toptancı ürün ekleyince işletmenin kutusuna bildirim düşer |
| **P5 — Değerlendirme** | `reviews`, teslim sonrası puan isteği, toptancı yanıtı, şikâyet | Yalnızca teslim almış işletme puan verebilir |
| **P6 — Öne çıkarma** | `promotions`, yönetici panelinden elle açma, "Sponsorlu" yerleşimleri, gösterim/tıklama raporu | Kurallar (§6) testlerle doğrulanır |
| **P7 — Pro: görselden bul** | Görsel vektörleri, benzerlik araması, günlük hak | Gerçek fotoğrafla makul sonuç; ücretsiz/Pro sınırı çalışır |
| **P8 — Teklif toplama** | İşletme büyük adetli liste paylaşır, toptancılar teklif verir | Yol haritası; P3 sonrası değerlendirilir |
| **P9 — Ödemeli öne çıkarma / Pro** | Ödeme sağlayıcı entegrasyonu | Hukuki/vergisel değerlendirme sonrası |

## 10. Gelir modeli

| Kaynak | Kim öder | Ne zaman |
|---|---|---|
| Öne çıkarma (Sponsorlu) | Toptancı | P6 (önce elle faturalı) |
| Pro (görselden bul, gelişmiş bildirim) | Küçük işletme | P7 |
| Toptancı aboneliği (çok şube, çalışan sayısı, gömülü katalog) | Toptancı | İsteğe bağlı, P3 sonrası |

Sipariş başına komisyon **ilk aşamada yok**: ödeme uygulama dışında olduğu için takip edilemez ve toptancıyı platform dışına iter.

## 11. Riskler ve açık sorular

- **KVKK:** işletme ve sipariş verisi kişisel veri içerir. Aydınlatma metni, açık rıza (bildirimler için), veri silme talebi akışı gerekir.
- **Sahte değerlendirme:** yalnızca teslim edilmiş siparişe bağlı puan; toptancı kendi işletmesine puan veremez.
- **Fiyat gizliliği:** toptan fiyatları herkese mi, yalnızca onaylı işletmelere mi açık olacak? (Toptancı başına ayar önerilir.)
- **İşletme doğrulaması:** vergi levhası istenecek mi, yoksa telefon doğrulaması yeterli mi?
- **Toptancı arz tarafı:** pazar yeri ilk günden en az 5–10 aktif toptancı ister; ilk toptancılar ücretsiz + destekli katılım.
- **Demo:** hackathon demosu (`/sahne`, `/katalog/demo-bijuteri`, `npm run yerel`) her fazda çalışır kalmalı.

## 12. Bugünkü `/kesfet` demosundan gerçeğe

| Demo'da (örnek / yerel state) | Gerçekte olacak faz |
|---|---|
| Örnek toptancı kartları, "Sponsorlu" etiketi | P3 + P6 |
| Örnek puanlar, yerel yıldız seçimi | P5 |
| Takip + tercih anahtarları, toast bildirimleri | P4 |
| Görselden bul (sabit sonuçlar, demo Pro anahtarı) | P7 |
| "Sonraki aşama" kartları (pazar yeri, teklif) | P3, P8 |

## 13. Uygulanan: küçük işletme ekranları (demo modu)

`/isletme` altında §3–§4'ün perakende tarafı tıklanabilir ve çalışır durumda:

| Ekran | Durum |
|---|---|
| `/isletme/giris`, `/isletme/kayit`, `/isletme/profil` | Demo modu: şifresiz, profil tarayıcıda (`src/lib/retailer-store.ts`). Supabase Auth P1'de. Yanlış kapı için "Toptancı girişi" bağlantısı. |
| Keşfet (`/isletme`) | Arama (toptancı, semt, ürün), kategori, semt, "son 24 saatte güncelledi", en düşük puan, 4 sıralama. Sponsorlu kurallar §6: en çok 2 kart, etiketli, organik sırayı değiştirmez, filtreye göre alakalı, 7 gün + puan eşiği (`src/lib/marketplace-demo.ts`). |
| Toptancı sayfası | Bilgi, takip + tercihler, katalog, sepete ekleme. Demo Bijuteri Supabase açıksa canlı katalogdan okunur. |
| Sepet | Çoklu toptancı; gönderince toptancı başına ayrı talep. Demo Bijuteri (canlı katalog) talebi gerçek `/api/orders`'a gider ve panele düşer; örnek toptancılar yerelde kalır. |
| Siparişlerim | Durum çizgisi, WhatsApp, "aynısını tekrar sipariş et"; örnek toptancıda sunum için "sonraki aşama". |
| Değerlendirme | Yalnızca teslim edilmiş siparişe, sipariş başına bir puan; ortalama 3 değerlendirmeden sonra. |
| Bildirimler | Uygulama içi kutu + alt menüde sayaç; sunum kontrolleriyle yeni ürün / düşük stok (takip + sepetteki ürün) olayı. |

Henüz yok: veritabanı tabloları (`retailers`, `follows`, `notifications`, `reviews`), canlı siparişin durum takibi (P2), web push.
