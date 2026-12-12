import { ChevronRight, Package, ShoppingBag, Sparkles, Store, Users } from "lucide-react";
import Link from "next/link";

import { AppHeader } from "@/components/app-header";
import { InstallCard } from "@/components/install-card";

const ENTRIES = [
  {
    href: "/panel",
    title: "Toptancı paneli",
    description: "Talepler, siparişler, şube stokları",
    icon: Store,
  },
  {
    href: "/isletme/giris",
    title: "Küçük işletme girişi",
    description: "Butik ve mağazalar: toptancı keşfet, takip et, sipariş ver",
    icon: ShoppingBag,
  },
  {
    href: "/calisan",
    title: "Çalışan",
    description: "Sipariş toplama ve stok güncelleme",
    icon: Users,
  },
  {
    href: "/katalog/demo-bijuteri",
    title: "Müşteri kataloğu (demo)",
    description: "Butiğin WhatsApp'tan açtığı link",
    icon: Package,
  },
  {
    href: "/kesfet",
    title: "Keşfet (demo)",
    description: "Görselden ürün bulma, öne çıkan toptancılar, uyarılar",
    icon: Sparkles,
  },
];

export default function Home() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-4 px-4 py-6">
        <div className="mb-2">
          <h1 className="text-2xl font-bold text-primary">Hoş geldiniz</h1>
          <p className="text-muted-foreground">Mağaza, katalog ve sipariş tek yerde, canlı.</p>
        </div>

        <nav className="flex flex-col gap-3">
          {ENTRIES.map(({ href, title, description, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="group flex min-h-24 items-center gap-4 rounded-2xl border bg-card p-5 shadow-sm transition active:scale-[0.99] hover:border-primary/40"
            >
              <span className="flex size-14 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Icon className="size-7" />
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-lg font-semibold">{title}</span>
                <span className="text-sm text-muted-foreground">{description}</span>
              </span>
              <ChevronRight className="size-6 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
            </Link>
          ))}
        </nav>

        <InstallCard />
      </main>
    </>
  );
}
