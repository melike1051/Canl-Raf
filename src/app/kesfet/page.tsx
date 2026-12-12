import type { Metadata } from "next";

import { AppHeader } from "@/components/app-header";
import { DiscoverDemo } from "@/components/discover/discover-demo";

// Sunum için yeni fikirlerin demo ekranı. Hiçbir şey kaydedilmez; veriler örnek/sabittir.
export const metadata: Metadata = {
  title: "Keşfet (demo) · CanlıRaf",
  robots: { index: false, follow: false },
};

export default function KesfetPage() {
  return (
    <>
      <AppHeader title="Keşfet · Demo" />
      <DiscoverDemo />
    </>
  );
}
