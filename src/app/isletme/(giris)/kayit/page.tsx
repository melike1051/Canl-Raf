import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { RetailerProfileForm } from "@/components/retailer/auth-screens";

export const metadata: Metadata = { title: "İşletmemi kaydet · CanlıRaf" };

export default function RetailerSignupPage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold text-primary">İşletmemi kaydet</h1>
        <p className="mt-1 text-muted-foreground">Ücretsiz. Kayıttan sonra size uygun toptancılar listelenir.</p>
      </div>
      <Suspense>
        <RetailerProfileForm mode="kayit" />
      </Suspense>
      <p className="text-center text-sm text-muted-foreground">
        Zaten kayıtlı mısınız?{" "}
        <Link href="/isletme/giris" className="font-semibold text-primary">
          Giriş yapın
        </Link>
      </p>
    </main>
  );
}
