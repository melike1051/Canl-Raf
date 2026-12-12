# CanlıRaf — Demo kılavuzu

3 dakikalık sahne demosu için adım adım kılavuz. Plan: `hackathon-demo-plan.md` → Faz 9.

> **Kod dondurma:** demo günü 15:00'ten sonra yalnızca demoyu bozan hatalar düzeltilir. Her düzeltmeden sonra `npm run demo-kontrol -- <site>`.

---

## 1. Bir gün önce (bir kez)

1. **Supabase:** README → "Veritabanı" adımları (şema, `npm run seed`). Realtime'ın `stock` tablosu için açık olduğunu kontrol edin (Database → Publications → `supabase_realtime`).
2. **Toptancı bilgileri:** `wholesalers` satırında WhatsApp numarası, IBAN ve hesap sahibi **kurgusal** değerlerle dolu olsun (onay mesajında görünür).
3. **Vercel:** repoyu bağlayın, *Environment Variables*'a `.env.local`'daki değişkenlerin hepsini girin:
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `OWNER_PIN`, `STAFF_PIN`, `SESSION_SECRET`, `GOOGLE_API_KEY`, `WHOLESALER_SLUG`.
   `SUPABASE_SERVICE_ROLE_KEY`'e **asla** `NEXT_PUBLIC_` öneki vermeyin.
4. **Kontrol:** `npm run demo-kontrol -- https://<site-adresi>` → "✓ Demo hazır" görülmeli.
5. **Yedek video:** aşağıdaki senaryonun tamamını ekran + telefon kaydıyla çekin.

## 2. Demo sabahı / her provadan önce

```bash
npm run reset-demo
```

```bash
npm run demo-kontrol -- https://<site-adresi>
```

- `reset-demo` bütün siparişleri ve stok hareketlerini siler, stoğu başlangıca döndürür (BK-001 iki şubede **var**, Merkez rafı **A-01-1**).
- `demo-kontrol` hiçbir şeyi değiştirmez. Kırmızı (✗) satır varsa düzeltmeden sahneye çıkmayın; satırın altındaki "→" ne yapılacağını söyler.
- **PIN girişlerini demo sabahı yapın:** oturum 12 saat geçerli. Bir gece önce açılan oturum demo sırasında düşebilir.

## 3. Cihaz düzeni

| Cihaz | Açık olan | Hazırlık |
|---|---|---|
| Laptop (projektör) | `https://<site>/sahne` | Toptancı PIN'i ile giriş. Tarayıcı tam ekran (F11). Sağ üstte "Müşteri kataloğu" seçili. |
| Telefon 1 — "Butik sahibi" | `https://<site>/katalog/demo-bijuteri` | Linki kendinize WhatsApp'tan gönderip oradan açın (sahnede "WhatsApp'tan geldi" görüntüsü). Sipariş listesi boş olsun. |
| Telefon 2 — "Çalışan" (Android) | Ana ekrandaki CanlıRaf → Çalışan | Çalışan PIN'i, "Siz kimsiniz?" → **Ayşe · Merkez**. Siparişler sekmesi açık. |

- Hepsi **aynı hotspot'ta**. Etkinlik Wi-Fi'ına güvenmeyin.
- Telefonlar: ekran kilidi süresi uzun, rahatsız etme açık (WhatsApp bildirimleri hariç), parlaklık tam.
- Aynı internet bağlantısındaki cihazlar aynı IP'den görünür. Sipariş gönderme sınırı IP başına **dakikada 5**, yanlış PIN sınırı **dakikada 5**. Provalar arasında bir dakika bekleyin.

## 4. Senaryo (3 dakika)

| Süre | Kim / nerede | Tam olarak ne yapılır | Ekranda ne görülür |
|---|---|---|---|
| 0:00–0:30 | Sunucu | Problem anlatılır. | — |
| 0:30–0:50 | Projektör | Sol paneldeki (panelin kendi sekmelerinden) **Katalog**'a dokunun, "Yeniden tara"yı gösterin. Sonra sahnenin sol üst düğmesinden **Talepler**'e geçin. | İçe aktarılmış 36 ürün. |
| 0:50–1:15 | Telefon 1 | BK-001 ve 2 ürün daha "Listeye ekle". Tazelik etiketlerini gösterin. "WhatsApp'tan gönder" → ad + telefon (kurgusal) → Gönder. | WhatsApp'ta kodlu liste ve talep numarası. |
| 1:15–1:40 | Projektör | Talepler'de yeni talep (3 sn içinde, bildirimle). Şube önerilerini gösterin → **Onayla** → mesaj önizlemesi. | Toplam tutar (tahmini), IBAN, sipariş no. |
| 1:40–2:10 | Telefon 2 | Görev düşer (titreşim). Göreve dokunun. Diğer ürünlerde **Aldım**. BK-001'de **Bulamadım** → iki seçenek gösterilir → **Şubede tamamen tükendi** → **Evet, tükendi**. | "Mahmutpaşa'da var · … Toptancıya bildirildi." |
| 2:10–2:30 | Projektör — **VAY ANI** | Sol üstten **Stok**'a geçin (ya da Siparişler'de kırmızı kartı gösterin). | Stok tablosunda BK-001 Merkez hücresi **Yok**'a döner ve sarı yanıp söner. Katalogda BK-001 kartı yanıp söner, **Merkez etiketi kalkar**. Alttaki şeritte "Ayşe · Merkez · BK-001 → Tükendi · az önce". Siparişler'de kırmızı kart: **Mahmutpaşa'dan karşıla**. |
| 2:30–3:00 | Sunucu | Kapanış: jüri mesajı, 100 işletme planı, gelir modeli, yol haritası. | — |

**VAY ANI için doğru cümle:** BK-001 Mahmutpaşa'da hâlâ var olduğu için katalogdan **kaybolmaz**; sadece Merkez etiketi kalkar. Bu bir hata değil, ürünün özü budur: *"Tek dokunuş: panel, katalog ve hareket kaydı aynı anda güncellendi. Ürün Mahmutpaşa'da var, müşteri yine alabiliyor; sistem toptancıya oradan karşılamayı öneriyor."*
Planın ilk taslağındaki "katalogdan kaybolur" ifadesini kullanmayın.

**Gömülü katalog sorulursa:** sağ üstten "Örnek site (gömülü)". *"Mevcut bir siteye tek satır kodla eklenebiliyor."* Gerçek bir e-ticaret entegrasyonuymuş gibi sunmayın.

## 4b. Yeni fikirler — `/kesfet` (isteğe bağlı, kapanışta ~1 dk)

Ana sayfadaki **Keşfet (demo)** kartından ya da katalog başlığındaki **Yeni: görselden ürün bul (demo)** bağlantısından açılır. Her şey yerel state'tedir; sayfa yenilenince sıfırlanır, veritabanına hiçbir şey yazılmaz.

1. **Görselden bul:** "Fotoğraf seç" (ya da örnek: **İnci küpe**) → **Benzerlerini bul**. Ücretsiz planda ilk sonuç açık, diğerleri kilitli + Pro tanıtımı; hak sayacı 3/3'ten düşer. Sonra **Pro görünümünü dene (demo)** anahtarını açın → bütün sonuçlar, benzerlik %, kod, fiyat, şube stoğu.
2. **Toptancılar:** "Sponsorlu" etiketli kartları gösterin, bir karta yıldız verin. **Demo Bijuteri → Takip et** (iki tercih açık gelir).
3. **Örnek uyarılar:** **Yeni ürün eklendi** ve **Stok azaldı** → üstte bildirim + listede kayıt. Bir tercihi kapatıp tekrar basın: "Bildirim gelmedi".
4. **Sonraki aşama** kartları: çok işletmeli pazar yeri, teklif toplama — sadece yol haritası.

**Doğru cümle:** *"Bu ekran fikirlerin tıklanabilir taslağı; görsel arama sonuçları örnek, ödeme ve gerçek bildirim yok."* Görsel aramayı gerçek yapay zekâ analizi gibi sunmayın.

## 5. Bir şey ters giderse

| Belirti | Ne yapılır |
|---|---|
| Talep panele düşmüyor | 3 sn yoklama var; 5 sn bekleyin. Hâlâ yoksa Talepler sekmesine yeniden dokunun. |
| Katalog güncellenmiyor | Realtime koptuysa üstte "Bağlantı yeniden kuruluyor…" görünür; 15 sn'de bir yedek yenileme var. |
| Telefon 2'de görev görünmüyor | "Değiştir" → doğru çalışanı (Merkez) seçtiğinizi kontrol edin. Görevler 3 sn'de bir yenilenir. |
| PIN ekranına atıldı | Oturum süresi doldu. PIN'i girin; aynı sayfaya geri döner. |
| "Çok fazla deneme" | 1 dakika bekleyin (aynı hotspot'taki herkes aynı IP). |
| İnternet yok / site açılmıyor | **Yedek videoya geçin.** Sahnede hata ayıklamayın. |
| Drive "Yeniden tara" çalışmıyor | Katalog zaten içe aktarılmış; göstermeden geçin. |

## 6. Prova kontrol listesi

- [ ] Senaryo baştan sona en az 5 kez prova edildi; her provadan önce `npm run reset-demo`
- [ ] `npm run demo-kontrol -- https://<site>` → "✓ Demo hazır"
- [ ] Demo Vercel'deki HTTPS adresinden yapılıyor
- [ ] Hotspot hazır; üç cihaz aynı ağda
- [ ] Telefonlarda ekran kilidi uzun, bildirimler sessiz, parlaklık tam
- [ ] Uygulama iki telefonda ana ekrana eklenmiş; PIN girişleri demo sabahı yapılmış
- [ ] Yedek video çekildi ve laptopta çevrimdışı açılabiliyor
