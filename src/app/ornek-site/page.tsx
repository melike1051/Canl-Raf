import type { Metadata } from "next";

// Gömme kodunu göstermek için KURGUSAL bir toptancı sitesi. Gerçek marka, logo ya da isim kullanılmaz.
export const metadata: Metadata = {
  title: "Örnek toptancı sitesi (demo)",
  robots: { index: false, follow: false },
};

const SLUG = "demo-bijuteri";
const NAV = ["Ana sayfa", "Ürünler", "Hakkımızda", "İletişim"];

export default function OrnekSitePage() {
  return (
    <div className="flex flex-1 flex-col bg-[#f4f1ea] font-serif text-[#1d2b2a]">
      <div className="bg-[#14524c] px-4 py-2.5 text-center font-sans text-sm font-semibold text-white" role="note">
        Demo amaçlı örnek sayfa — CanlıRaf gömme kodu ile eklendi. Gerçek bir e-ticaret entegrasyonu değildir.
      </div>

      <header className="border-b border-[#1d2b2a]/15 bg-[#fbfaf6]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-5">
          <p className="text-2xl tracking-wide">
            <span className="font-bold">Örnek</span> Toptan Takı
            <span className="ml-2 align-middle font-sans text-[11px] tracking-[0.2em] text-[#14524c] uppercase">
              kurgusal
            </span>
          </p>
          <nav aria-label="Örnek site menüsü (çalışmaz)" className="flex gap-5 font-sans text-sm text-[#1d2b2a]/70">
            {NAV.map((n) => (
              <span key={n} className={n === "Ürünler" ? "font-semibold text-[#14524c] underline underline-offset-8" : ""}>
                {n}
              </span>
            ))}
          </nav>
        </div>
      </header>

      <section className="mx-auto w-full max-w-6xl px-5 pt-10 pb-6">
        <p className="font-sans text-xs tracking-[0.25em] text-[#14524c] uppercase">Toptan bijuteri · düzine ile</p>
        <h1 className="mt-2 max-w-2xl text-4xl leading-tight">Rafta ne varsa, burada o var.</h1>
        <p className="mt-3 max-w-2xl font-sans text-[#1d2b2a]/75">
          Aşağıdaki ürün listesi mağazamızın şubelerindeki stoktan canlı gelir. Beğendiğiniz ürünü listenize ekleyip
          WhatsApp&apos;tan gönderebilirsiniz.
        </p>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-12">
        <div className="overflow-hidden rounded-sm border border-[#1d2b2a]/15 bg-white shadow-sm">
          {/* Toptancının sitesine yapıştırdığı kodun aynısı (Panel → Paylaş → Web sitenize ekleyin). */}
          <iframe
            src={`/embed/${SLUG}`}
            style={{ width: "100%", border: 0, minHeight: 800 }}
            loading="lazy"
            title="Canlı katalog"
          />
        </div>
      </main>

      <footer className="border-t border-[#1d2b2a]/15 bg-[#fbfaf6] px-5 py-6 text-center font-sans text-xs text-[#1d2b2a]/60">
        Bu site kurgusaldır; isim, adres ve ürünler örnektir. Ürün listesi CanlıRaf ile eklenmiştir.
      </footer>
    </div>
  );
}
