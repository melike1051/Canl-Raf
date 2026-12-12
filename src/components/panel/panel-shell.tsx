"use client";

import { ClipboardList, Eye, Monitor, Package, Share2, Store, Users, Warehouse } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";

import { CatalogTab } from "@/components/panel/catalog-tab";
import { OrdersTab } from "@/components/panel/orders-tab";
import { RequestsTab } from "@/components/panel/requests-tab";
import { ShareTab } from "@/components/panel/share-tab";
import { StockTab } from "@/components/panel/stock-tab";
import { usePanelOverview } from "@/components/panel/use-panel-overview";
import type { PanelSummary } from "@/lib/panel-types";
import { DEMO_SLUG } from "@/lib/demo-data";
import { useAppBadge } from "@/lib/use-app-badge";
import { cn } from "@/lib/utils";

const TABS = [
  { key: "talepler", label: "Talepler", icon: ClipboardList },
  { key: "siparisler", label: "Siparişler", icon: Package },
  { key: "stok", label: "Stok", icon: Warehouse },
  { key: "katalog", label: "Katalog", icon: Store },
  { key: "paylas", label: "Paylaş", icon: Share2 },
] as const;
type TabKey = (typeof TABS)[number]["key"];

export function PanelShell() {
  const params = useSearchParams();
  const requested = params.get("sekme");
  const active: TabKey = TABS.some((t) => t.key === requested) ? (requested as TabKey) : "talepler";
  const activeRef = useRef<HTMLAnchorElement>(null);
  const overview = usePanelOverview();
  const pending = overview.data?.summary.pendingRequests ?? 0;
  useAppBadge(overview.data ? pending : null);

  // Dar ekranda aktif sekme görünür kalsın.
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [active]);

  return (
    <div className="flex flex-1 flex-col">
      <SummaryStrip summary={overview.data?.summary ?? null} />
      <QuickLinks slug={overview.data?.wholesaler.slug ?? null} />

      <nav
        className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 border-b bg-background/95 backdrop-blur"
        aria-label="Panel sekmeleri"
      >
        <div className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 [scrollbar-width:none]">
          {TABS.map(({ key, label, icon: Icon }) => (
            <Link
              key={key}
              ref={active === key ? activeRef : undefined}
              href={`/panel?sekme=${key}`}
              replace
              scroll={false}
              aria-current={active === key ? "page" : undefined}
              className={cn(
                "flex h-12 shrink-0 items-center gap-2 border-b-2 px-3 text-sm font-semibold transition",
                active === key
                  ? "border-primary text-primary"
                  : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
              {key === "talepler" && pending > 0 ? (
                <span
                  className="flex h-5 min-w-5 items-center justify-center rounded-full bg-status-yok px-1.5 text-xs font-bold text-white"
                  aria-label={`${pending} bekleyen talep`}
                >
                  {pending}
                </span>
              ) : null}
            </Link>
          ))}
        </div>
      </nav>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-5">
        {active === "talepler" ? <RequestsTab overview={overview} /> : null}
        {active === "siparisler" ? <OrdersTab overview={overview} /> : null}
        {active === "stok" ? <StockTab /> : null}
        {active === "katalog" ? <CatalogTab /> : null}
        {active === "paylas" ? <ShareTab slug={overview.data?.wholesaler.slug ?? null} name={overview.data?.wholesaler.name ?? null} /> : null}
      </main>
    </div>
  );
}

function SummaryStrip({ summary }: { summary: PanelSummary | null }) {
  const items = [
    { label: "Bekleyen talep", value: summary?.pendingRequests, href: "talepler", alert: (summary?.pendingRequests ?? 0) > 0 },
    { label: "Hazırlanan sipariş", value: summary?.preparing, href: "siparisler", alert: false },
    { label: "Kontrol bekleyen ürün", value: summary?.needsCheck, href: "stok&filtre=kontrol", alert: (summary?.needsCheck ?? 0) > 0 },
    { label: "Tükenen ürün", value: summary?.soldOut, href: "stok&filtre=tukenen", alert: false },
  ];
  return (
    <div className="border-b bg-card">
      <div className="mx-auto grid max-w-6xl grid-cols-4 divide-x">
        {items.map((i) => (
          <Link
            key={i.label}
            href={`/panel?sekme=${i.href}`}
            replace
            scroll={false}
            className="flex flex-col items-center justify-center px-1 py-2 text-center sm:flex-row sm:gap-2 sm:py-3"
          >
            <span className={cn("text-xl font-bold tabular-nums sm:text-2xl", i.alert ? "text-status-yok" : "text-primary")}>
              {i.value ?? "–"}
            </span>
            <span className="text-[11px] leading-tight text-muted-foreground sm:text-sm">{i.label}</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function QuickLinks({ slug }: { slug: string | null }) {
  const links = [
    { href: `/katalog/${slug ?? DEMO_SLUG}`, label: "Müşteri kataloğu", icon: Eye },
    { href: "/calisan", label: "Çalışan ekranı", icon: Users },
    { href: "/sahne", label: "Sahne", icon: Monitor },
  ];
  return (
    <div className="border-b bg-background">
      <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 py-2 [scrollbar-width:none]">
        {links.map(({ href, label, icon: Icon }) =>
          href ? (
            <Link
              key={label}
              href={href}
              className="flex h-9 shrink-0 items-center gap-1.5 rounded-full border bg-card px-3 text-sm font-medium text-primary hover:border-primary/40"
            >
              <Icon className="size-4" /> {label}
            </Link>
          ) : null,
        )}
      </div>
    </div>
  );
}
