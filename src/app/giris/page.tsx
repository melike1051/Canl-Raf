import { Suspense } from "react";

import { AppHeader } from "@/components/app-header";
import { LoginScreen } from "@/components/demo-owner-login";

export default function GirisPage() {
  return (
    <>
      <AppHeader title="Giriş" />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">
        <Suspense>
          <LoginScreen />
        </Suspense>
      </main>
    </>
  );
}
