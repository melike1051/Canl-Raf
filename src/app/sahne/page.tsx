import type { Metadata } from "next";
import { Suspense } from "react";

import { StageScreen } from "@/components/stage/stage-screen";

export const metadata: Metadata = { title: "Sahne · CanlıRaf", robots: { index: false } };

export default function SahnePage() {
  return (
    <Suspense>
      <StageScreen />
    </Suspense>
  );
}
