import { Suspense } from "react";

import { AppHeader } from "@/components/app-header";
import { DemoOwnerLogin } from "@/components/demo-owner-login";
import { PinPad } from "@/components/pin-pad";

export default async function GirisPage({ searchParams }: PageProps<"/giris">) {
  // Çalışan ekranı korunduğunda PIN pad gösterilir; toptancı için demo girişi yeterli.
  const { rol } = await searchParams;
  const staffOnly = rol === "staff";

  return (
    <>
      <AppHeader title="Giriş" />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 py-8">
        <Suspense>
          {staffOnly ? null : <DemoOwnerLogin />}
          <details open={staffOnly} className="rounded-2xl border bg-card p-4">
            <summary className="cursor-pointer text-sm font-semibold text-muted-foreground">
              PIN ile giriş (toptancı / çalışan)
            </summary>
            <div className="mt-4">
              <PinPad />
            </div>
          </details>
        </Suspense>
      </main>
    </>
  );
}
