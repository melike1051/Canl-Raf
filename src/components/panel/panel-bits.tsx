"use client";

import { AlertTriangle, Copy, MessageCircle, RefreshCw } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { waLink } from "@/lib/order-message";
import { ORDER_STATUS_LABEL } from "@/lib/panel-logic";
import type { PanelOrder } from "@/lib/panel-types";
import { cn } from "@/lib/utils";

import type { usePanelOverview } from "./use-panel-overview";

export type Overview = ReturnType<typeof usePanelOverview>;

/** Yükleniyor / hata durumları. Veri hazırsa null döner. */
export function OverviewGate({ overview }: { overview: Overview }) {
  if (overview.data) return null;
  if (overview.error) {
    return (
      <div className="flex flex-col items-center gap-3 rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center">
        <AlertTriangle className="size-8 text-destructive" />
        <p className="font-medium">{overview.error}</p>
        <Button variant="outline" className="h-12" onClick={() => void overview.reload()}>
          <RefreshCw className="size-4" />
          Tekrar dene
        </Button>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      {Array.from({ length: 3 }).map((_, i) => (
        <Skeleton key={i} className="h-24 w-full rounded-2xl" />
      ))}
    </div>
  );
}

export function Thumb({ src, className }: { src: string | null; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- Supabase Storage görseli
    <img src={src ?? ""} alt="" loading="lazy" className={cn("size-14 shrink-0 rounded-lg bg-muted object-cover", className)} />
  );
}

const STATUS_STYLE: Record<PanelOrder["status"], string> = {
  talep: "bg-gold/20 text-[#7a5d00]",
  onaylandi: "bg-sky-100 text-sky-800",
  hazirlaniyor: "bg-status-az/15 text-[#9a5a00]",
  hazir: "bg-status-var/15 text-status-var",
  teslim: "bg-muted text-muted-foreground",
  iptal: "bg-destructive/10 text-destructive",
};

export function OrderStatusBadge({ status }: { status: PanelOrder["status"] }) {
  return (
    <span className={cn("rounded-full px-2.5 py-0.5 text-xs font-bold", STATUS_STYLE[status])}>
      {ORDER_STATUS_LABEL[status]}
    </span>
  );
}

/** Müşteriye gidecek mesajın önizlemesi: düzenlenebilir, sonra WhatsApp'ta açılır. */
export function MessageComposer({ phone, initial }: { phone: string; initial: string }) {
  const [text, setText] = useState(initial);
  return (
    <div className="space-y-3">
      <label htmlFor="cr-msg" className="text-sm font-medium">
        Mesaj önizlemesi <span className="font-normal text-muted-foreground">(göndermeden önce düzenleyebilirsiniz)</span>
      </label>
      <textarea
        id="cr-msg"
        value={text}
        onChange={(e) => setText(e.target.value)}
        rows={Math.min(16, text.split("\n").length + 1)}
        className="w-full rounded-xl border bg-background p-3 font-mono text-sm leading-relaxed outline-none focus-visible:ring-3 focus-visible:ring-ring/40"
      />
      <a
        href={waLink(phone, text)}
        target="_blank"
        rel="noopener noreferrer"
        className="flex h-14 w-full items-center justify-center gap-2 rounded-xl bg-[#1f8f4e] text-lg font-semibold text-white transition hover:bg-[#1a7a43]"
      >
        <MessageCircle className="size-5" />
        Müşteriye WhatsApp&apos;tan yaz
      </a>
      <button
        type="button"
        className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground underline underline-offset-4"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            toast.success("Mesaj kopyalandı.");
          } catch {
            toast.error("Kopyalanamadı. Metni elle seçip kopyalayın.");
          }
        }}
      >
        <Copy className="size-3.5" />
        Metni kopyala
      </button>
      <p className="text-xs text-muted-foreground">
        Uygulama ödeme almaz ve takip etmez. Ödeme WhatsApp&apos;ta konuşulur, IBAN&apos;a havaleyle yapılır.
      </p>
    </div>
  );
}

/** "0555 000 00 09" biçiminde gösterim. */
export function formatPhone(digits: string) {
  const d = digits.startsWith("90") ? `0${digits.slice(2)}` : digits;
  return d.length === 11 ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}` : digits;
}
