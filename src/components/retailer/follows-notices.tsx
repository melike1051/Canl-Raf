"use client";

import { BellRing, ClipboardList, FlaskConical, PackagePlus, TrendingDown } from "lucide-react";
import Link from "next/link";
import { useEffect } from "react";
import { toast } from "sonner";

import { LOW_STOCK_DISCLAIMER, getWholesaler } from "@/lib/marketplace-demo";
import { retailer, useRetailer, type RetailerNotice } from "@/lib/retailer-store";
import { cn } from "@/lib/utils";

import { EmptyBox, FollowPrefsPanel, Initial, RatingLine } from "./bits";
import { useRatingOf } from "./market-hooks";
import { DemoModeNote, PageTitle } from "./retailer-shell";

const dateFmt = new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function RetailerFollows() {
  const { follows } = useRetailer();
  const ratingOf = useRatingOf();
  const ids = Object.keys(follows).filter((id) => getWholesaler(id));

  return (
    <>
      <PageTitle title="Takip ettiklerim">
        Takip ettiğiniz toptancı yeni ürün eklediğinde ya da stok azaldığında bildirim alırsınız.
      </PageTitle>
      {ids.length ? (
        <ul className="flex flex-col gap-3">
          {ids.map((id) => {
            const w = getWholesaler(id)!;
            return (
              <li key={id} className="flex flex-col gap-3 rounded-2xl border bg-card p-4 shadow-sm">
                <Link href={`/isletme/toptanci/${id}`} className="flex items-center gap-3">
                  <Initial name={w.name} />
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{w.name}</p>
                    <p className="text-xs text-muted-foreground">{w.district}</p>
                    <RatingLine r={ratingOf(w)} />
                  </div>
                </Link>
                <FollowPrefsPanel wholesalerId={id} prefs={follows[id]} />
                <button
                  type="button"
                  onClick={() => retailer.unfollow(id)}
                  className="self-start text-sm font-medium text-muted-foreground"
                >
                  Takibi bırak
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyBox
          action={
            <Link href="/isletme" className="font-semibold text-primary">
              Toptancıları keşfet
            </Link>
          }
        >
          Henüz kimseyi takip etmiyorsunuz.
        </EmptyBox>
      )}
    </>
  );
}

const ICON: Record<RetailerNotice["kind"], typeof PackagePlus> = {
  new: PackagePlus,
  low: TrendingDown,
  order: ClipboardList,
};

export function RetailerNotices() {
  const { notices, follows, cart } = useRetailer();
  const unread = notices.filter((n) => !n.read).length;
  const followedIds = Object.keys(follows).filter((id) => getWholesaler(id));

  // Sayfa açık kaldıkça bildirimler okunmuş sayılır (zil sayacı sıfırlanır).
  useEffect(() => {
    if (unread) {
      const t = setTimeout(() => retailer.markAllRead(), 1500);
      return () => clearTimeout(t);
    }
  }, [unread]);

  /** Sunum kontrolü: takip edilen toptancıda olay olmuş gibi yapar (plan §7 tetikleyicilerinin yerine). */
  const trigger = (kind: "new" | "low") => {
    const items: Omit<RetailerNotice, "id" | "at" | "read">[] = [];
    for (const id of followedIds) {
      const w = getWholesaler(id)!;
      const p = follows[id];
      if (kind === "new" && p.newProduct) {
        items.push({
          kind,
          title: `${w.name} yeni ürün ekledi`,
          body: `${w.sampleNewProduct} kataloğa eklendi.`,
          href: `/isletme/toptanci/${id}`,
        });
      }
      if (kind === "low" && p.lowStock) {
        items.push({
          kind,
          title: `Stok azalıyor: ${w.sampleLowStock.product}`,
          body: `${w.name} · ${w.sampleLowStock.branch} şubesinde son düzineler görünüyor. ${LOW_STOCK_DISCLAIMER}`,
          href: `/isletme/toptanci/${id}`,
        });
      }
    }
    // Sepetteki "az" ürünler de düşük stok bildirimi alır (plan §4.2).
    if (kind === "low") {
      for (const l of cart.filter((x) => x.status === "az")) {
        const w = getWholesaler(l.wholesalerId);
        if (!w || (follows[w.id] && !follows[w.id].lowStock)) continue;
        items.push({
          kind,
          title: `Sepetinizdeki ürün azalıyor: ${l.code}`,
          body: `${w.name} · ${l.name}: son düzineler görünüyor. ${LOW_STOCK_DISCLAIMER}`,
          href: "/isletme/sepet",
        });
      }
    }
    if (!items.length) {
      toast("Bildirim gelmedi", {
        description: followedIds.length
          ? `Takip ettiğiniz toptancılarda "${kind === "new" ? "Yeni ürün" : "Stok azalınca"}" bildirimi kapalı.`
          : "Önce bir toptancıyı takip edin.",
      });
      return;
    }
    retailer.pushNotices(items);
  };

  return (
    <>
      <div className="flex items-end justify-between gap-2">
        <PageTitle title="Bildirimler" />
        {notices.length ? (
          <button type="button" onClick={() => retailer.clearNotices()} className="text-sm font-medium text-muted-foreground">
            Temizle
          </button>
        ) : null}
      </div>

      {notices.length ? (
        <ul className="flex flex-col gap-2" aria-live="polite">
          {notices.map((n) => {
            const Icon = ICON[n.kind];
            const body = (
              <>
                <Icon
                  className={cn("mt-0.5 size-5 shrink-0", n.kind === "low" ? "text-status-az" : "text-primary")}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <p className="font-semibold leading-snug">
                    {n.title}
                    {!n.read ? <span className="ml-1.5 inline-block size-2 rounded-full bg-status-yok align-middle" aria-label="okunmadı" /> : null}
                  </p>
                  <p className="text-sm text-muted-foreground">{n.body}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{dateFmt.format(new Date(n.at))}</p>
                </div>
              </>
            );
            const cls = cn(
              "flex gap-3 rounded-xl border bg-card p-3",
              n.kind === "low" && "border-status-az/50 bg-status-az/5",
            );
            return (
              <li key={n.id}>
                {n.href ? (
                  <Link href={n.href} className={cls}>
                    {body}
                  </Link>
                ) : (
                  <div className={cls}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <EmptyBox>
          <BellRing className="size-8 text-primary/50" aria-hidden />
          Henüz bildirim yok. Takip ettiğiniz toptancılar yeni ürün eklediğinde ya da stok azaldığında burada görünür.
        </EmptyBox>
      )}

      <section className="rounded-2xl border border-dashed border-primary/30 bg-primary/[0.03] p-3">
        <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold tracking-wide text-primary uppercase">
          <FlaskConical className="size-3.5" aria-hidden /> Sunum kontrolleri · olayı tetikle
        </p>
        <p className="mb-2 text-xs text-muted-foreground">
          Takip edilen toptancı: <strong>{followedIds.length}</strong>. Gerçekte bu bildirimleri veritabanı tetikleyicisi üretir;
          push, e-posta ya da SMS gönderilmez.
        </p>
        <div className="grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => trigger("new")}
            className="flex h-12 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground"
          >
            <PackagePlus className="size-5" /> Yeni ürün eklendi
          </button>
          <button
            type="button"
            onClick={() => trigger("low")}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border-2 border-status-az font-semibold text-status-az"
          >
            <TrendingDown className="size-5" /> Stok azaldı
          </button>
        </div>
      </section>

      <DemoModeNote />
    </>
  );
}
