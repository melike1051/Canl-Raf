"use client";

import { BellRing, Building2, FlaskConical, Handshake, PackagePlus, Route, TrendingDown } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { DEMO_WHOLESALERS, ROADMAP } from "@/lib/discover-demo";
import { cn } from "@/lib/utils";

import { DemoTag, useCatalogByCode } from "./demo-bits";
import { VisualSearch } from "./visual-search";
import { WholesalerSection, type FollowPrefs } from "./wholesalers";

type DemoNotice = { id: number; kind: "new" | "low"; title: string; body: string; time: string };

const SECTIONS = [
  { href: "#gorsel-arama", label: "Görselden bul" },
  { href: "#toptancilar", label: "Toptancılar" },
  { href: "#bildirimler", label: "Bildirimler" },
  { href: "#yol-haritasi", label: "Yol haritası" },
];

const clock = new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit" });

export function DiscoverDemo() {
  const catalog = useCatalogByCode();
  const [follows, setFollows] = useState<Record<string, FollowPrefs | undefined>>({});
  const [myRatings, setMyRatings] = useState<Record<string, number | undefined>>({});
  const [notices, setNotices] = useState<DemoNotice[]>([]);
  const nextId = useRef(1);

  const followedCount = Object.values(follows).filter(Boolean).length;

  const trigger = (kind: DemoNotice["kind"]) => {
    const targets = DEMO_WHOLESALERS.filter((w) => {
      const p = follows[w.id];
      return p && (kind === "new" ? p.newProduct : p.lowStock);
    });
    if (!targets.length) {
      toast("Bildirim gelmedi", {
        description:
          followedCount === 0
            ? "Önce yukarıdan bir toptancıyı takip edin."
            : `Takip ettiğiniz toptancılarda "${kind === "new" ? "Yeni ürün eklendiğinde bildir" : "Stok azalınca bildir"}" kapalı.`,
      });
      return;
    }
    const time = clock.format(new Date());
    const fresh: DemoNotice[] = targets.map((w) =>
      kind === "new"
        ? {
            id: nextId.current++,
            kind,
            title: `${w.name} yeni ürün ekledi`,
            body: `${w.newProduct} kataloğa eklendi. Fiyat ve stok için kataloğa bakabilirsiniz.`,
            time,
          }
        : {
            id: nextId.current++,
            kind,
            title: `Stok azalıyor: ${w.lowStock.product}`,
            body: `${w.name} · ${w.lowStock.branch} şubesinde son düzineler görünüyor. Stok mağazada değişebilir; siparişte toptancı teyit eder.`,
            time,
          },
    );
    setNotices((prev) => [...fresh.reverse(), ...prev]);
    for (const n of fresh) {
      toast(n.title, {
        description: `${n.body} · Demo bildirimi`,
        icon: n.kind === "new" ? <PackagePlus className="size-5 text-primary" /> : <TrendingDown className="size-5 text-status-az" />,
        duration: 6_000,
      });
    }
  };

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-2xl font-bold text-primary">Yeni fikirler</h1>
          <DemoTag>Demo ekranı</DemoTag>
        </div>
        <p className="mt-1 text-muted-foreground">
          Butik sahibinin gözünden sıradaki CanlıRaf özellikleri. Bu ekrandaki veriler örnektir; hiçbir seçim kaydedilmez,
          sayfa yenilenince sıfırlanır.
        </p>
        <nav aria-label="Demo bölümleri" className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {SECTIONS.map((s) => (
            <a
              key={s.href}
              href={s.href}
              className="shrink-0 rounded-full border bg-card px-3.5 py-2 text-sm font-medium text-primary shadow-sm"
            >
              {s.label}
            </a>
          ))}
        </nav>
      </div>

      <VisualSearch catalog={catalog} />

      <WholesalerSection
        follows={follows}
        onFollow={(id, follow) =>
          setFollows((f) => ({ ...f, [id]: follow ? { newProduct: true, lowStock: true } : undefined }))
        }
        onPrefs={(id, prefs) => setFollows((f) => ({ ...f, [id]: prefs }))}
        myRatings={myRatings}
        onRate={(id, stars) => setMyRatings((r) => ({ ...r, [id]: stars }))}
      />

      {/* Örnek uyarılar */}
      <section id="bildirimler" className="scroll-mt-20 rounded-2xl border bg-card p-4 shadow-sm sm:p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="flex items-center gap-2 text-xl font-bold text-primary">
            <BellRing className="size-6" aria-hidden /> Örnek uyarılar
          </h2>
          <DemoTag />
        </div>
        <p className="mt-1 text-sm text-muted-foreground">
          Takip ettiğiniz toptancıda bir olay olmuş gibi yapın; tercihiniz açıksa uygulama içi bildirim gelir. Gerçek push,
          e-posta ya da SMS gönderilmez.
        </p>
        <p className="mt-2 text-sm">
          Takip edilen toptancı: <strong>{followedCount}</strong>
        </p>

        <div className="mt-3 rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] p-3">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-primary uppercase">
            <FlaskConical className="size-3.5" aria-hidden /> Sunum kontrolleri · olayı tetikle
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => trigger("new")}
              className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground transition active:scale-[0.98]"
            >
              <PackagePlus className="size-5" /> Yeni ürün eklendi
            </button>
            <button
              type="button"
              onClick={() => trigger("low")}
              className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-status-az font-semibold text-status-az transition active:scale-[0.98]"
            >
              <TrendingDown className="size-5" /> Stok azaldı
            </button>
          </div>
        </div>

        <div className="mt-4">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="font-semibold">Bildirimler {notices.length ? `(${notices.length})` : ""}</h3>
            {notices.length ? (
              <button type="button" onClick={() => setNotices([])} className="text-sm font-medium text-muted-foreground">
                Temizle
              </button>
            ) : null}
          </div>
          {notices.length ? (
            <ul className="flex flex-col gap-2" aria-live="polite">
              {notices.map((n) => (
                <li
                  key={n.id}
                  className={cn(
                    "flex gap-3 rounded-xl border bg-background p-3",
                    n.kind === "low" && "border-status-az/50 bg-status-az/5",
                  )}
                >
                  {n.kind === "new" ? (
                    <PackagePlus className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                  ) : (
                    <TrendingDown className="mt-0.5 size-5 shrink-0 text-status-az" aria-hidden />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold leading-snug">{n.title}</p>
                    <p className="text-sm text-muted-foreground">{n.body}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{n.time} · Demo bildirimi</p>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed px-3 py-4 text-center text-sm text-muted-foreground">
              Henüz bildirim yok. Bir toptancıyı takip edip yukarıdaki olaylardan birini tetikleyin.
            </p>
          )}
        </div>
      </section>

      {/* Yol haritası: çalışan özellik değil */}
      <section id="yol-haritasi" className="scroll-mt-20">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="flex items-center gap-2 text-xl font-bold text-primary">
            <Route className="size-6" aria-hidden /> Sonraki aşama
          </h2>
          <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted-foreground uppercase">
            Yol haritası · henüz yok
          </span>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {ROADMAP.map((r, i) => {
            const Icon = i === 0 ? Building2 : Handshake;
            return (
              <li key={r.title} className="rounded-2xl border border-dashed bg-card/60 p-4">
                <Icon className="size-7 text-primary/70" aria-hidden />
                <h3 className="mt-2 font-semibold">{r.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{r.text}</p>
                <p className="mt-2 text-xs font-semibold text-muted-foreground">Planlanıyor — bu demoda çalışmaz</p>
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
