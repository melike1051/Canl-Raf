"use client";

import { useRouter } from "next/navigation";
import { Suspense } from "react";
import { toast } from "sonner";

import { retailer } from "@/lib/retailer-store";

import { RetailerProfileForm } from "./auth-screens";
import { PageTitle } from "./retailer-shell";

export function RetailerProfilePage() {
  const router = useRouter();
  return (
    <>
      <PageTitle title="İşletme profili">Toptancılar siparişinizde bu bilgileri görür.</PageTitle>
      <Suspense>
        <RetailerProfileForm mode="profil" />
      </Suspense>
      <button
        type="button"
        onClick={() => {
          if (!window.confirm("Bu tarayıcıdaki işletme profili, takipler, sepet, siparişler ve bildirimler silinsin mi?")) return;
          retailer.reset();
          toast("Demo verisi silindi");
          router.replace("/isletme/giris");
        }}
        className="self-start text-sm font-medium text-destructive"
      >
        Demo verisini sıfırla
      </button>
    </>
  );
}
