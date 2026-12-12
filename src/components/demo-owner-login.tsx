"use client";

import { ArrowRight, Building2, Loader2, ShoppingBag } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";

import { PinPad } from "@/components/pin-pad";

/** Giriş ekranı: toptancı için şifresiz demo girişi; çalışan ekranı için PIN açık gelir. useSearchParams → <Suspense> içinde. */
export function LoginScreen() {
  const staffOnly = useSearchParams().get("rol") === "staff";
  return (
    <>
      {staffOnly ? null : <DemoOwnerLogin />}
      <details open={staffOnly} className="rounded-2xl border bg-card p-4">
        <summary className="cursor-pointer text-sm font-semibold text-muted-foreground">
          PIN ile giriş (toptancı / çalışan)
        </summary>
        <div className="mt-4">
          <PinPad />
        </div>
      </details>
    </>
  );
}

/** Toptancı demo girişi: şifre istemeden toptancı paneline girer. */
export function DemoOwnerLogin() {
  const router = useRouter();
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sonra = params.get("sonra");
  const next = sonra && sonra.startsWith("/") && !sonra.startsWith("//") && !sonra.startsWith("/\\") ? sonra : "/panel";

  const go = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/auth/demo", { method: "POST" });
      if (res.ok) {
        router.replace(next);
        router.refresh();
        return;
      }
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      setError(data.error ?? "Giriş yapılamadı.");
    } catch {
      setError("Bağlantı hatası. Tekrar deneyin.");
    }
    setBusy(false);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Building2 className="size-7" aria-hidden />
        </span>
        <h1 className="mt-3 text-2xl font-bold text-primary">Toptancı girişi</h1>
        <p className="mt-1 text-muted-foreground">
          Talepler, siparişler, şube stokları, katalog ve çalışan ekranı.
        </p>
      </div>

      <button
        type="button"
        onClick={go}
        disabled={busy}
        className="flex h-14 items-center justify-between rounded-xl bg-primary px-4 text-left font-semibold text-primary-foreground transition active:scale-[0.99] disabled:opacity-70"
      >
        <span>
          Demo toptancıyla gir
          <span className="block text-xs font-normal text-white/75">Demo Bijuteri · şifre gerekmez</span>
        </span>
        {busy ? <Loader2 className="size-5 animate-spin" /> : <ArrowRight className="size-5" />}
      </button>
      {error ? (
        <p className="text-sm font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex items-center gap-3 rounded-2xl border bg-card p-4">
        <ShoppingBag className="size-6 shrink-0 text-primary" aria-hidden />
        <p className="min-w-0 flex-1 text-sm">
          <strong>Küçük işletme misiniz?</strong>
          <span className="block text-muted-foreground">Butik ve mağazaların girişi ayrıdır.</span>
        </p>
        <Link href="/isletme/giris" className="shrink-0 text-sm font-semibold text-primary">
          İşletme girişi →
        </Link>
      </div>
    </div>
  );
}
