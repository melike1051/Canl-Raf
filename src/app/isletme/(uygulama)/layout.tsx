import type { Metadata } from "next";

import { RetailerShell } from "@/components/retailer/retailer-shell";

export const metadata: Metadata = {
  title: "Küçük işletme · CanlıRaf",
  robots: { index: false, follow: false },
};

export default function RetailerAppLayout({ children }: LayoutProps<"/isletme">) {
  return <RetailerShell>{children}</RetailerShell>;
}
