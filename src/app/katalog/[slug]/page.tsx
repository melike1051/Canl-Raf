import { Suspense } from "react";

import { CatalogLoader } from "@/components/catalog/catalog-loader";
import { CatalogSkeleton } from "@/components/catalog/catalog-skeleton";

export default function KatalogPage({ params }: PageProps<"/katalog/[slug]">) {
  return (
    <Suspense fallback={<CatalogSkeleton />}>
      <CatalogLoader params={params} />
    </Suspense>
  );
}
