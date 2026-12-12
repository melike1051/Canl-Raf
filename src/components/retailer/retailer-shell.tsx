"use client";

import { Bell, Camera, ClipboardList, Compass, Heart, LogOut, ShoppingBag, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";

import { retailer, useHydrated, useRetailer } from "@/lib/retailer-store";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/isletme", label: "Keşfet", icon: Compass },
  { href: "/isletme/gorsel", label: "Görsel", icon: Camera },
  { href: "/isletme/takip", label: "Takip", icon: Heart },
  { href: "/isletme/sepet", label: "Sepet", icon: ShoppingBag },
  { href: "/isletme/siparislerim", label: "Siparişler", icon: ClipboardList },
  { href: "/isletme/bildirimler", label: "Bildirimler", icon: Bell },
] as const;

function isActive(pathname: string, href: string) {
  if (href === "/isletme") return pathname === "/isletme" || pathname.startsWith("/isletme/toptanci");
  return pathname === href || pathname.startsWith(`${href}/`);
}

/** Küçük işletme ekranlarının çerçevesi: giriş kontrolü, üst bilgi ve alt menü. */
export function RetailerShell({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const state = useRetailer();
  const router = useRouter();
  const pathname = usePathname();
  const allowed = state.signedIn && state.profile;

  useEffect(() => {
    if (hydrated && !allowed) {
      router.replace(`/isletme/giris?sonra=${encodeURIComponent(pathname)}`);
    }
  }, [hydrated, allowed, router, pathname]);

  const cartCount = state.cart.length;
  const unread = state.notices.filter((n) => !n.read).length;

  return (
    <>
      <header className="sticky top-0 z-30 bg-primary text-primary-foreground pt-[env(safe-area-inset-top)]">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
              <span aria-hidden className="inline-block size-2.5 rounded-full bg-gold" />
              CanlıRaf
            </Link>
            {state.profile ? (
              <Link
                href="/isletme/profil"
                className="flex min-w-0 items-center gap-1.5 truncate border-l border-white/25 pl-3 text-sm font-medium text-white/90"
              >
                <UserRound className="size-4 shrink-0" aria-hidden />
                <span className="truncate">
                  {state.profile.name} <span className="text-white/60">· Küçük işletme</span>
                </span>
              </Link>
            ) : null}
          </div>
          {allowed ? (
            <button
              type="button"
              onClick={() => {
                retailer.signOut();
                router.replace("/");
              }}
              className="flex h-11 shrink-0 items-center gap-1.5 rounded-lg px-2 text-sm font-medium hover:bg-white/10"
            >
              <LogOut className="size-5" /> Çıkış
            </button>
          ) : null}
        </div>
      </header>

      {/* children her zaman render edilir (anlık gezinme doğrulaması); girişe kadar gizli kalır. */}
      <main hidden={!allowed} className="mx-auto w-full max-w-3xl flex-1 flex-col gap-5 px-4 pt-5 pb-28 [&:not([hidden])]:flex">
        {children}
      </main>
      {!allowed ? (
        <p className="mx-auto flex flex-1 items-center justify-center px-4 py-16 text-muted-foreground">Yükleniyor…</p>
      ) : null}

      {allowed ? (
        <nav
          aria-label="İşletme menüsü"
          className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur"
        >
          <ul className="mx-auto grid max-w-3xl grid-cols-6">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = isActive(pathname, href);
              const badge = href === "/isletme/sepet" ? cartCount : href === "/isletme/bildirimler" ? unread : 0;
              return (
                <li key={href}>
                  <Link
                    href={href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "relative flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] font-medium",
                      active ? "text-primary" : "text-muted-foreground",
                    )}
                  >
                    <span className="relative">
                      <Icon className={cn("size-6", active && "fill-primary/10")} aria-hidden />
                      {badge ? (
                        <span className="absolute -top-1.5 -right-2.5 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-status-yok px-1 text-[10px] font-bold text-white">
                          {badge > 99 ? "99+" : badge}
                        </span>
                      ) : null}
                    </span>
                    {label}
                    {badge ? <span className="sr-only">({badge})</span> : null}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      ) : null}
    </>
  );
}

export function PageTitle({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div>
      <h1 className="text-2xl font-bold text-primary">{title}</h1>
      {children ? <p className="mt-1 text-sm text-muted-foreground">{children}</p> : null}
    </div>
  );
}

/** Demo modu açıklaması: veriler bu tarayıcıda tutulur. */
export function DemoModeNote({ className }: { className?: string }) {
  return (
    <p className={cn("rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] px-3 py-2 text-xs text-muted-foreground", className)}>
      <strong className="text-primary">Demo modu:</strong> hesap, takip, sepet ve bildirimler bu tarayıcıda tutulur. Demo
      Bijuteri&apos;ye gönderilen sipariş gerçek toptancı paneline düşer; diğer toptancılar örnektir.
    </p>
  );
}
