import { Suspense } from "react";

import { RetailerWholesalerPage } from "@/components/retailer/wholesaler-page";
import { listedWholesalers } from "@/lib/marketplace-demo";

export function generateStaticParams() {
  return listedWholesalers().map((w) => ({ id: w.id }));
}

async function WholesalerRoute({ params }: { params: PageProps<"/isletme/toptanci/[id]">["params"] }) {
  const { id } = await params;
  return <RetailerWholesalerPage id={id} />;
}

export default function RetailerWholesalerRoutePage({ params }: PageProps<"/isletme/toptanci/[id]">) {
  return (
    <Suspense>
      <WholesalerRoute params={params} />
    </Suspense>
  );
}
