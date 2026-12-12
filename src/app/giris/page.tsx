import { Suspense } from "react";

import { AppHeader } from "@/components/app-header";
import { PinPad } from "@/components/pin-pad";

export default function GirisPage() {
  return (
    <>
      <AppHeader title="Giriş" />
      <main className="mx-auto flex w-full max-w-sm flex-1 flex-col px-4 py-6">
        <Suspense>
          <PinPad />
        </Suspense>
      </main>
    </>
  );
}
