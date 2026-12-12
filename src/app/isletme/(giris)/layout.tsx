import type { Metadata } from "next";

import { AppHeader } from "@/components/app-header";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function RetailerAuthLayout({ children }: LayoutProps<"/isletme">) {
  return (
    <>
      <AppHeader title="Küçük işletme" />
      {children}
    </>
  );
}
