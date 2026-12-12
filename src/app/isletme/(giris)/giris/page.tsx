import type { Metadata } from "next";
import { Suspense } from "react";

import { RetailerLogin } from "@/components/retailer/auth-screens";

export const metadata: Metadata = { title: "Küçük işletme girişi · CanlıRaf" };

export default function RetailerLoginPage() {
  return (
    <Suspense>
      <RetailerLogin />
    </Suspense>
  );
}
