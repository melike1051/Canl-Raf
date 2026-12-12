import type { Metadata } from "next";
import { Suspense } from "react";

import { CatalogLoader } from "@/components/catalog/catalog-loader";
import { CatalogSkeleton } from "@/components/catalog/catalog-skeleton";

// Toptancının kendi web sitesine iframe ile gömülen sade katalog.
// Başka sitelerde çerçevelenmesine next.config.ts'deki frame-ancestors başlığı izin verir.
export const metadata: Metadata = { title: "Canlı katalog · CanlıRaf", robots: { index: false } };

export default function EmbedPage({ params }: PageProps<"/embed/[slug]">) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CatalogLoader params={params} embed />
    </Suspense>
  );
}
