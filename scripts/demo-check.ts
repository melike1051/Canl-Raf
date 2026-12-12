// Demodan önce: npm run demo-kontrol            (sadece veritabanı ve ayarlar)
//               npm run demo-kontrol -- <site>  (ör. https://canliraf.vercel.app; yayındaki siteyi de dener)
//
// HİÇBİR ŞEYİ DEĞİŞTİRMEZ: sadece okur. Sorun varsa çıkış kodu 1'dir.

import { createClient } from "@supabase/supabase-js";

import { DEMO_SLUG, HERO_CODE } from "../src/lib/demo-data";

let failures = 0;
let warnings = 0;
const ok = (msg: string) => console.log(`  ✓ ${msg}`);
const fail = (msg: string, fix?: string) => {
  failures++;
  console.log(`  ✗ ${msg}${fix ? `\n      → ${fix}` : ""}`);
};
const warn = (msg: string, fix?: string) => {
  warnings++;
  console.log(`  ⚠ ${msg}${fix ? `\n      → ${fix}` : ""}`);
};
const section = (title: string) => console.log(`\n${title}`);

async function main() {
  const env = process.env;
  const site = process.argv[2]?.replace(/\/+$/, "");

  // -------------------------------------------------------------------
  section("Ayarlar (.env.local)");
  const url = env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY;
  if (url && anonKey && serviceKey) ok("Supabase adresi ve anahtarları tanımlı");
  else fail("Supabase adresi ya da anahtarlarından biri boş", ".env.local dosyasını .env.example'a göre doldurun");
  if (anonKey && serviceKey && anonKey === serviceKey) fail("Anon ve service role anahtarı aynı", "Supabase → Project Settings → API'den ikisini ayrı ayrı kopyalayın");
  const pinOk = (p?: string) => !!p && /^\d{4}$/.test(p);
  if (pinOk(env.OWNER_PIN) && pinOk(env.STAFF_PIN) && env.OWNER_PIN !== env.STAFF_PIN) ok("PIN'ler 4 haneli ve birbirinden farklı");
  else fail("OWNER_PIN / STAFF_PIN 4 haneli ve farklı olmalı");
  if ((env.SESSION_SECRET ?? "").length >= 32) ok("SESSION_SECRET yeterince uzun");
  else fail("SESSION_SECRET en az 32 karakter olmalı", "openssl rand -base64 48");
  if (env.GOOGLE_API_KEY) ok("GOOGLE_API_KEY tanımlı (Drive 'Yeniden tara' çalışır)");
  else warn("GOOGLE_API_KEY boş: sahnede Drive 'Yeniden tara' çalışmaz", "Katalog önceden içe aktarılmışsa sorun değil; 'Örnek kataloğu yükle' yedeği var");

  if (url && anonKey && serviceKey) await checkDatabase(url, anonKey, serviceKey);
  if (site) await checkSite(site, serviceKey ?? "");
  else console.log("\n(Yayındaki siteyi de denemek için: npm run demo-kontrol -- https://<site-adresi>)");
}

async function checkDatabase(url: string, anonKey: string, serviceKey: string) {
  const opts = { auth: { persistSession: false, autoRefreshToken: false } };
  const admin = createClient(url, serviceKey, opts);
  const anon = createClient(url, anonKey, opts);

  // -------------------------------------------------------------------
  section("Demo verisi");
  const { data: w, error: wErr } = await admin
    .from("wholesalers")
    .select("id, name, iban, iban_holder, whatsapp_phone")
    .eq("slug", DEMO_SLUG)
    .maybeSingle();
  if (wErr) return fail(`Supabase'e bağlanılamadı: ${wErr.message}`, "Adres ve anahtarları, internet bağlantısını kontrol edin");
  if (!w) return fail(`"${DEMO_SLUG}" toptancısı yok`, "npm run seed");
  ok(`Toptancı: ${w.name}`);
  if (w.iban && w.iban_holder) ok("IBAN ve hesap sahibi dolu (onay mesajında görünecek)");
  else warn("IBAN ya da hesap sahibi boş: onay mesajında IBAN satırı eksik kalır");
  if (!w.whatsapp_phone) warn("Toptancının WhatsApp numarası boş: 'WhatsApp'tan gönder' doğru kişiye gitmez");

  const { data: branches } = await admin.from("branches").select("id, short_name").eq("wholesaler_id", w.id);
  const merkez = branches?.find((b) => b.short_name === "Merkez");
  const mp = branches?.find((b) => b.short_name === "Mahmutpaşa");
  if (merkez && mp) ok("Şubeler: Merkez, Mahmutpaşa");
  else return fail("Merkez ve Mahmutpaşa şubeleri bulunamadı", "npm run seed");

  const { data: staff } = await admin.from("staff").select("display_name, branch_id").eq("wholesaler_id", w.id);
  const inMerkez = (staff ?? []).filter((s) => s.branch_id === merkez.id).map((s) => s.display_name);
  if (inMerkez.length) ok(`Merkez çalışanları: ${inMerkez.join(", ")}`);
  else fail("Merkez'de çalışan yok: telefon 2'de seçilecek kimse olmaz", "npm run seed");

  const { data: products } = await admin
    .from("products")
    .select("id, code, image_url")
    .eq("wholesaler_id", w.id)
    .eq("is_active", true);
  const withPhoto = (products ?? []).filter((p) => p.image_url).length;
  if ((products ?? []).length >= 10) ok(`${products!.length} aktif ürün, ${withPhoto} tanesi fotoğraflı`);
  else fail(`Sadece ${(products ?? []).length} aktif ürün var`, "npm run seed ya da Panel → Katalog");
  if (products && withPhoto < products.length) warn(`${products.length - withPhoto} üründe fotoğraf yok`);

  const hero = products?.find((p) => p.code === HERO_CODE);
  if (!hero) {
    fail(`${HERO_CODE} katalogda yok (demonun kahraman ürünü)`, "npm run reset-demo");
  } else {
    const { data: cells } = await admin
      .from("stock")
      .select("branch_id, status, location_code, needs_check")
      .eq("product_id", hero.id);
    const m = cells?.find((c) => c.branch_id === merkez.id);
    const k = cells?.find((c) => c.branch_id === mp.id);
    if (m?.status === "var" && k?.status === "var") ok(`${HERO_CODE} iki şubede de var (Merkez rafı ${m.location_code ?? "yok"})`);
    else fail(`${HERO_CODE} başlangıç durumunda değil (Merkez: ${m?.status ?? "—"}, Mahmutpaşa: ${k?.status ?? "—"})`, "npm run reset-demo");
    if (m && !m.location_code) warn(`${HERO_CODE} için Merkez raf adresi boş: toplama ekranında büyük raf adresi görünmez`);
  }

  const { data: open } = await admin
    .from("orders")
    .select("public_code, status")
    .eq("wholesaler_id", w.id)
    .in("status", ["talep", "onaylandi", "hazirlaniyor"]);
  if ((open ?? []).length === 0) ok("Açık talep ya da sipariş yok (temiz başlangıç)");
  else warn(`${open!.length} açık talep/sipariş var: ${open!.map((o) => `${o.public_code} (${o.status})`).join(", ")}`, "Provadan önce: npm run reset-demo");

  const { data: checks } = await admin
    .from("stock")
    .select("product_id")
    .in("branch_id", [merkez.id, mp.id])
    .eq("needs_check", true);
  if ((checks ?? []).length) warn(`${checks!.length} ürün 'kontrol bekliyor' durumunda`, "npm run reset-demo");

  // -------------------------------------------------------------------
  section("Güvenlik (anon anahtarla, tarayıcının gördüğü)");
  const { data: cat, error: catErr } = await anon.from("public_catalog").select("id").eq("wholesaler_slug", DEMO_SLUG);
  if (!catErr && (cat ?? []).length > 0) ok(`Katalog herkese açık okunuyor (${cat!.length} ürün stokta)`);
  else fail(`Katalog anon anahtarla okunamıyor${catErr ? `: ${catErr.message}` : ""}`, "supabase/schema.sql'i yeniden çalıştırın");

  for (const table of ["orders", "order_items", "order_branch_tasks", "stock_movements", "staff"]) {
    const { data, error } = await anon.from(table).select("*").limit(1);
    if (error || (data ?? []).length === 0) ok(`anon '${table}' tablosunu okuyamıyor`);
    else fail(`anon '${table}' tablosunu OKUYABİLİYOR`, "schema.sql'deki RLS ve grant satırlarını kontrol edin");
  }
  {
    const { data, error } = await anon.from("wholesalers").select("iban").limit(1);
    if (error || (data ?? []).every((r) => !r.iban)) ok("anon IBAN'ı okuyamıyor");
    else fail("anon IBAN'ı OKUYABİLİYOR", "schema.sql'deki sütun grant'ını kontrol edin");
  }
  {
    const { error } = await anon.from("stock").update({ needs_check: false }).eq("product_id", "00000000-0000-0000-0000-000000000000");
    if (error) ok("anon stok yazamıyor");
    else warn("anon'un stok güncellemesi hata vermedi (satır olmadığı için zararsız olabilir)", "RLS'nin anon yazmalarını reddettiğini Supabase panelinden kontrol edin");
  }

}

async function checkSite(site: string, serviceKey: string) {
  section(`Site: ${site}`);
  const get = async (path: string) => {
    try {
      return await fetch(site + path, { redirect: "manual", signal: AbortSignal.timeout(15_000) });
    } catch (err) {
      return err instanceof Error ? err : new Error(String(err));
    }
  };
  const expect = async (path: string, status: number[], label: string, fix?: string) => {
    const r = await get(path);
    if (r instanceof Error) return fail(`${label}: ulaşılamadı (${r.message})`, fix), null;
    if (status.includes(r.status)) ok(`${label} (${r.status})`);
    else fail(`${label}: beklenen ${status.join("/")}, gelen ${r.status}`, fix);
    return r;
  };

  await expect("/", [200], "Ana sayfa açılıyor", "Vercel'de son dağıtımın başarılı olduğunu kontrol edin");
  const katalog = await expect(`/katalog/${DEMO_SLUG}`, [200], "Müşteri kataloğu açılıyor");
  await expect("/panel", [307, 308], "Panel PIN istiyor");
  await expect("/sahne", [307, 308], "Sahne ekranı PIN istiyor");
  await expect("/api/panel/overview", [401], "Panel API'si çerezsiz kapalı");
  await expect("/manifest.webmanifest", [200], "Manifest var (ana ekrana ekleme)");
  await expect("/sw.js", [200], "Service worker dosyası var");
  const embed = await expect(`/embed/${DEMO_SLUG}`, [200], "Gömülü katalog açılıyor");
  if (embed && !(embed.headers.get("content-security-policy") ?? "").includes("frame-ancestors *")) {
    fail("Gömülü katalog başka sitelerde çerçevelenemez (frame-ancestors başlığı yok)");
  }
  if (site.startsWith("http://") && !/localhost|127\.0\.0\.1/.test(site)) {
    warn("Site HTTPS değil: telefonda ana ekrana ekleme ve service worker çalışmaz");
  }

  // İstemciye giden JavaScript'te service role anahtarı olmamalı.
  if (serviceKey && katalog && !(katalog instanceof Error) && katalog.status === 200) {
    const html = await katalog.text();
    const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map((m) => m[1]);
    const needle = serviceKey.slice(-24);
    let leaked = false;
    for (const src of scripts) {
      const r = await get(src.startsWith("http") ? new URL(src).pathname : src);
      if (!(r instanceof Error) && (await r.text()).includes(needle)) leaked = true;
    }
    if (leaked) fail("SERVICE ROLE ANAHTARI istemci JavaScript'inde!", "Anahtarı Supabase'de hemen yenileyin, NEXT_PUBLIC_ önekini kontrol edin");
    else ok(`Service role anahtarı istemci kodunda yok (${scripts.length} dosya tarandı)`);
  }
}

main()
  .catch((err) => fail(`Beklenmeyen hata: ${err instanceof Error ? err.message : err}`))
  .finally(() => {
    console.log(
      failures
        ? `\n✗ ${failures} sorun${warnings ? `, ${warnings} uyarı` : ""}. Demodan önce düzeltin.`
        : `\n✓ Demo hazır${warnings ? ` (${warnings} uyarı)` : ""}.`,
    );
    process.exit(failures ? 1 : 0);
  });
