"use client";

import { Check, Code2, Copy, Download, ExternalLink, MessageCircle } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const noop = () => () => {};

export function ShareTab({ slug, name }: { slug: string | null; name: string | null }) {
  // Sitenin adresi tarayıcıda belli olur (sunucuda boş).
  const origin = useSyncExternalStore(noop, () => window.location.origin, () => "");
  const [copied, setCopied] = useState(false);
  const [codeCopied, setCodeCopied] = useState(false);
  const qrRef = useRef<HTMLCanvasElement>(null);

  if (!slug || !origin) {
    return <Skeleton className="h-64 w-full rounded-2xl" />;
  }

  const url = `${origin}/katalog/${slug}`;
  const shareText = `Güncel kataloğumuz: ${url}`;
  const embedCode = `<iframe src="${origin}/embed/${slug}" style="width:100%;border:0;min-height:800px" loading="lazy" title="${(name ?? "Katalog").replace(/"/g, "")} canlı katalog"></iframe>`;

  async function copyText(text: string, done: (v: boolean) => void) {
    try {
      await navigator.clipboard.writeText(text);
      done(true);
      setTimeout(() => done(false), 2000);
    } catch {
      toast.error("Kopyalanamadı. Metni elle seçip kopyalayın.");
    }
  }
  const copy = () => copyText(url, setCopied);

  function downloadQr() {
    const canvas = qrRef.current;
    if (!canvas) return;
    const a = document.createElement("a");
    a.href = canvas.toDataURL("image/png");
    a.download = `${slug}-katalog-qr.png`;
    a.click();
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <section className="space-y-4 rounded-2xl border bg-card p-5">
        <div>
          <h2 className="text-lg font-semibold">Katalog linkiniz</h2>
          <p className="text-sm text-muted-foreground">
            Müşterileriniz bu linkten giriş yapmadan kataloğu açar, stok durumunu canlı görür ve listesini WhatsApp&apos;tan
            gönderir.
          </p>
        </div>
        <p className="rounded-xl border bg-background p-3 font-mono text-sm break-all">{url}</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" className="h-12 text-base" onClick={() => void copy()}>
            {copied ? <Check className="size-5 text-status-var" /> : <Copy className="size-5" />}
            {copied ? "Kopyalandı" : "Kopyala"}
          </Button>
          <a
            href={`https://wa.me/?text=${encodeURIComponent(shareText)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-12 items-center justify-center gap-2 rounded-lg bg-[#1f8f4e] text-base font-semibold text-white hover:bg-[#1a7a43]"
          >
            <MessageCircle className="size-5" />
            WhatsApp&apos;ta paylaş
          </a>
        </div>
        <p className="text-xs text-muted-foreground">
          İpucu: WhatsApp durumunuza ve müşteri gruplarınıza ekleyin. Stok her değiştiğinde link aynı kalır.
        </p>
      </section>

      <section className="flex flex-col items-center gap-3 rounded-2xl border bg-card p-5 text-center">
        <h2 className="text-lg font-semibold">QR kod</h2>
        <p className="text-sm text-muted-foreground">Dükkân camına, kartvizite ya da paketlere yapıştırın.</p>
        <div className="rounded-2xl border bg-white p-4">
          <QRCodeCanvas
            ref={qrRef}
            value={url}
            size={200}
            level="M"
            marginSize={1}
            fgColor="#3b0f1f"
            title={`${name ?? "Katalog"} QR kodu`}
          />
        </div>
        <p className="font-semibold">{name}</p>
        <Button variant="outline" className="h-12" onClick={downloadQr}>
          <Download className="size-5" />
          QR kodu indir (PNG)
        </Button>
      </section>

      <section className="space-y-4 rounded-2xl border bg-card p-5 md:col-span-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Code2 className="size-5 text-primary" />
            Web sitenize ekleyin
          </h2>
          <p className="text-sm text-muted-foreground">
            Bu kodu sitenizde ürünlerin görüneceği yere yapıştırın. Katalog sitenizin içinde canlı stokla görünür; müşteri
            &quot;Listeye ekle&quot;ye basınca CanlıRaf kataloğu yeni sekmede, ürün listesine eklenmiş olarak açılır.
          </p>
        </div>
        <pre className="overflow-x-auto rounded-xl border bg-background p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap break-all">
          {embedCode}
        </pre>
        <div className="grid gap-2 sm:grid-cols-2">
          <Button variant="outline" className="h-12 text-base" onClick={() => void copyText(embedCode, setCodeCopied)}>
            {codeCopied ? <Check className="size-5 text-status-var" /> : <Copy className="size-5" />}
            {codeCopied ? "Kod kopyalandı" : "Kodu kopyala"}
          </Button>
          <a
            href="/ornek-site"
            target="_blank"
            rel="noopener"
            className="flex h-12 items-center justify-center gap-2 rounded-lg border text-base font-semibold hover:bg-muted"
          >
            <ExternalLink className="size-5" />
            Örnek sitede gör
          </a>
        </div>
      </section>
    </div>
  );
}
