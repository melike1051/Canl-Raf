"use client";

import { Activity, ExternalLink } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { fetchJson } from "@/lib/fetch-json";
import { timeAgo } from "@/lib/freshness";
import type { RecentMovement } from "@/lib/panel-types";
import { cn } from "@/lib/utils";

const POLL_MS = 3_000;
const SLUG = "demo-bijuteri";

const LEFT = [
  { key: "stok", label: "Stok" },
  { key: "siparisler", label: "Siparişler" },
  { key: "talepler", label: "Talepler" },
] as const;
const RIGHT = [
  { key: "katalog", label: "Müşteri kataloğu", src: `/katalog/${SLUG}` },
  { key: "ornek", label: "Örnek site (gömülü)", src: "/ornek-site" },
] as const;

type LeftKey = (typeof LEFT)[number]["key"];
type RightKey = (typeof RIGHT)[number]["key"];

/** Projektörde açık kalan ekran: solda panel, sağda katalog, altta son stok hareketleri. */
export function StageScreen() {
  const params = useSearchParams();
  const initialLeft = LEFT.find((l) => l.key === params.get("sol"))?.key ?? "stok";
  const initialRight = RIGHT.find((r) => r.key === params.get("sag"))?.key ?? "katalog";
  const [left, setLeft] = useState<LeftKey>(initialLeft);
  const [right, setRight] = useState<RightKey>(initialRight);

  const rightSrc = RIGHT.find((r) => r.key === right)!.src;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[#2a0c17]">
      <div className="flex h-11 shrink-0 items-center gap-3 px-3 text-sm text-white">
        <span className="font-bold tracking-tight">
          <span className="mr-1.5 inline-block size-2 rounded-full bg-gold" />
          CanlıRaf · Sahne
        </span>
        <Toggle items={LEFT} value={left} onChange={setLeft} label="Panel görünümü" />
        <div className="ml-auto" />
        <Toggle items={RIGHT} value={right} onChange={setRight} label="Sağ ekran" />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-[3fr_2fr] gap-2 px-2">
        <Frame title="Toptancı paneli" src={`/panel?sekme=${left}`} />
        <Frame title={right === "katalog" ? "Müşteri kataloğu" : "Örnek toptancı sitesi"} src={rightSrc} />
      </div>

      <MovementStrip />
    </div>
  );
}

function Toggle<K extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: readonly { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
  label: string;
}) {
  return (
    <div className="flex rounded-lg bg-white/10 p-0.5" role="group" aria-label={label}>
      {items.map((i) => (
        <button
          key={i.key}
          type="button"
          aria-pressed={value === i.key}
          onClick={() => onChange(i.key)}
          className={cn(
            "h-8 rounded-md px-3 text-xs font-semibold transition",
            value === i.key ? "bg-white text-primary" : "text-white/75 hover:text-white",
          )}
        >
          {i.label}
        </button>
      ))}
    </div>
  );
}

function Frame({ title, src }: { title: string; src: string }) {
  return (
    <section className="relative min-h-0 overflow-hidden rounded-xl bg-background shadow-2xl">
      <iframe key={src} src={src} title={title} className="size-full border-0" />
      <a
        href={src}
        target="_blank"
        rel="noopener"
        className="absolute right-2 bottom-2 flex size-8 items-center justify-center rounded-full bg-black/50 text-white opacity-40 transition hover:opacity-100"
        aria-label={`${title} yeni sekmede aç`}
      >
        <ExternalLink className="size-4" />
      </a>
    </section>
  );
}

const STATUS_WORD = { var: "Var", az: "Az", yok: "Tükendi" } as const;

export function movementText(m: RecentMovement): string {
  const who = [m.actor_name ?? "Sistem", m.branch, m.code].join(" · ");
  if (m.reason === "rafta_bulunamadi") return `${who} → Rafta bulunamadı, kontrol istendi`;
  if (m.reason === "kontrol_tamam" && m.prev_status === m.new_status) return `${who} → Kontrol edildi, ${STATUS_WORD[m.new_status ?? "var"].toLowerCase()}`;
  if (m.reason === "toplama") return `${who} → Siparişe toplandı`;
  return `${who} → ${m.new_status ? STATUS_WORD[m.new_status] : "—"}`;
}

function MovementStrip() {
  const [rows, setRows] = useState<RecentMovement[] | null>(null);
  const [fresh, setFresh] = useState<Set<number>>(() => new Set());
  const [now, setNow] = useState(() => Date.now());
  const seen = useRef<Set<number> | null>(null);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const { movements } = await fetchJson<{ movements: RecentMovement[] }>("/api/panel/movements/recent", {
          cache: "no-store",
        });
        if (!alive) return;
        if (seen.current) {
          const added = movements.filter((m) => !seen.current!.has(m.id)).map((m) => m.id);
          if (added.length) {
            setFresh(new Set(added));
            setTimeout(() => alive && setFresh(new Set()), 4_000);
          }
        }
        seen.current = new Set(movements.map((m) => m.id));
        setRows(movements);
        setNow(Date.now());
      } catch {
        // Şerit sessizce bir sonraki turu bekler.
      }
    }
    void load();
    const t = setInterval(() => void load(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  return (
    <div className="flex h-12 shrink-0 items-center gap-3 overflow-hidden px-3 text-sm text-white" aria-live="polite">
      <span className="flex shrink-0 items-center gap-1.5 font-semibold text-gold">
        <Activity className="size-4" />
        Son hareketler
      </span>
      <ol className="flex min-w-0 items-center gap-2 overflow-hidden">
        {rows === null ? <li className="text-white/50">Yükleniyor…</li> : null}
        {rows?.length === 0 ? <li className="text-white/50">Henüz hareket yok.</li> : null}
        {rows?.map((m) => (
          <li
            key={m.id}
            className={cn(
              "shrink-0 rounded-full px-3 py-1 whitespace-nowrap transition-colors duration-700",
              fresh.has(m.id) ? "bg-gold font-semibold text-[#2a0c17]" : "bg-white/10",
              !fresh.has(m.id) && m.new_status === "yok" && m.reason !== "rafta_bulunamadi" && "text-[#ffb3b3]",
            )}
          >
            {movementText(m)} <span className="opacity-70">· {timeAgo(m.created_at, now)}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
