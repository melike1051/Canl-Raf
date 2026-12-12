// npm run yerel  →  uygulamayı gerçek Supabase hesabı olmadan, sahte Supabase ile bu bilgisayarda çalıştırır.
// Aynı Wi-Fi'daki telefonlardan da açılır.
//
//   npm run yerel                         yerel ağ adresini kendisi bulur
//   npm run yerel -- --sadece-bu-bilgisayar   sadece localhost (telefonlardan açılmaz)
//   YEREL_IP=192.168.1.20 npm run yerel   adresi elle ver
//   YEREL_PORT=3005 npm run yerel         uygulama portu (varsayılan: 3001'den başlayarak ilk boş port)
//
// Ctrl-C ikisini birden kapatır. Veriler bellekte: her başlatmada demo verisi baştan kurulur.
// .env.local'daki Supabase ayarlarına dokunmaz; PIN'ler ve SESSION_SECRET oradan okunur.

import { spawn, spawnSync, type ChildProcess } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { networkInterfaces } from "node:os";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const SUPABASE_PORT = 54321;
const MARKER = `${ROOT}.next/canliraf-yerel.json`;

function lanIp(): string | null {
  const nets = networkInterfaces();
  const order = ["en0", "en1", "eth0", "wlan0", ...Object.keys(nets)];
  for (const name of order) {
    const hit = nets[name]?.find((n) => n.family === "IPv4" && !n.internal);
    if (hit) return hit.address;
  }
  return null;
}

function portFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const s = createServer()
      .once("error", () => resolve(false))
      .once("listening", () => s.close(() => resolve(true)))
      .listen(port);
  });
}

async function firstFreePort(start: number): Promise<number> {
  for (let p = start; p < start + 50; p++) if (await portFree(p)) return p;
  throw new Error(`${start}–${start + 49} arasında boş port yok`);
}

const children: ChildProcess[] = [];
function stopAll(code = 0) {
  for (const c of children) if (!c.killed) c.kill("SIGTERM");
  process.exit(code);
}
process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

async function main() {
  const onlyLocal = process.argv.includes("--sadece-bu-bilgisayar");
  const host = onlyLocal ? "localhost" : (process.env.YEREL_IP ?? lanIp() ?? "localhost");
  if (!onlyLocal && host === "localhost") console.log("⚠ Yerel ağ adresi bulunamadı; sadece bu bilgisayardan açılacak.");

  if (!(await portFree(SUPABASE_PORT))) {
    console.error(`✗ ${SUPABASE_PORT} portu kullanımda. Başka bir sahte Supabase (ya da 'npm run yerel') açık mı? Önce onu kapatın.`);
    process.exit(1);
  }
  const appPort = process.env.YEREL_PORT ? Number(process.env.YEREL_PORT) : await firstFreePort(3001);
  if (!(await portFree(appPort))) {
    console.error(`✗ ${appPort} portu kullanımda.`);
    process.exit(1);
  }

  const supabaseUrl = `http://${host}:${SUPABASE_PORT}`;
  const env = {
    ...process.env,
    NEXT_PUBLIC_SUPABASE_URL: supabaseUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-key",
    SUPABASE_SERVICE_ROLE_KEY: "service-key",
  };

  // 1) Derleme: Supabase adresi tarayıcı koduna gömülür; adres ya da derleme değiştiyse yeniden derle.
  const buildId = existsSync(`${ROOT}.next/BUILD_ID`) ? readFileSync(`${ROOT}.next/BUILD_ID`, "utf8").trim() : null;
  let marker: { url?: string; buildId?: string } = {};
  try {
    marker = JSON.parse(readFileSync(MARKER, "utf8"));
  } catch {
    // ilk çalıştırma
  }
  if (!buildId || marker.url !== supabaseUrl || marker.buildId !== buildId) {
    console.log(`→ Derleniyor (Supabase adresi: ${supabaseUrl}). Bu bir dakika sürebilir…`);
    const r = spawnSync("npx", ["next", "build"], { cwd: ROOT, env, stdio: "inherit" });
    if (r.status !== 0) {
      console.error("✗ Derleme başarısız.");
      process.exit(1);
    }
    const newId = readFileSync(`${ROOT}.next/BUILD_ID`, "utf8").trim();
    writeFileSync(MARKER, JSON.stringify({ url: supabaseUrl, buildId: newId }));
  } else {
    console.log("→ Önceki derleme bu adres için güncel, tekrar derlenmiyor.");
  }

  // 2) Sahte Supabase
  const supa = spawn("npx", ["tsx", "scripts/local-supabase/server.mts"], {
    cwd: ROOT,
    env: { ...process.env, SAHTE_SUPABASE_PORT: String(SUPABASE_PORT), SAHTE_SUPABASE_URL: supabaseUrl },
    stdio: ["ignore", "pipe", "inherit"],
  });
  children.push(supa);
  await new Promise<void>((resolve, reject) => {
    supa.stdout!.on("data", (chunk: Buffer) => {
      const text = chunk.toString();
      process.stdout.write(text);
      if (text.includes("(hazır)")) resolve();
    });
    supa.once("exit", (code) => reject(new Error(`sahte Supabase kapandı (kod ${code})`)));
  });

  // 3) Uygulama
  const app = spawn("npx", ["next", "start", "-p", String(appPort), "-H", "0.0.0.0"], { cwd: ROOT, env, stdio: "inherit" });
  children.push(app);
  app.once("exit", (code) => {
    console.error(`uygulama kapandı (kod ${code})`);
    stopAll(code ?? 1);
  });
  supa.once("exit", (code) => {
    console.error(`sahte Supabase kapandı (kod ${code})`);
    stopAll(code ?? 1);
  });

  const base = `http://${host}:${appPort}`;
  setTimeout(() => {
    console.log(`
────────────────────────────────────────────────────────
 CanlıRaf yerelde çalışıyor (sahte Supabase, gerçek veri yok)

   Bu bilgisayar     http://localhost:${appPort}
   Telefon (aynı ağ) ${base}

   Müşteri kataloğu  ${base}/katalog/demo-bijuteri
   Toptancı paneli   ${base}/panel      (PIN: .env.local → OWNER_PIN)
   Çalışan ekranı    ${base}/calisan    (PIN: .env.local → STAFF_PIN)
   Sahne ekranı      http://localhost:${appPort}/sahne

 Kapatmak için Ctrl-C. Yeniden başlatmak demo verisini sıfırlar.
────────────────────────────────────────────────────────
`);
  }, 1500);
}

main().catch((err) => {
  console.error("✗", err instanceof Error ? err.message : err);
  stopAll(1);
});
