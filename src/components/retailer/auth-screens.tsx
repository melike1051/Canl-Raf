"use client";

import { ArrowRight, Building2, Store, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";

import { MARKET_CATEGORIES } from "@/lib/marketplace-demo";
import { normalizePhone } from "@/lib/phone";
import {
  DEMO_RETAILER,
  SALES_CHANNELS,
  retailer,
  useHydrated,
  useRetailer,
  type RetailerProfile,
} from "@/lib/retailer-store";
import { cn } from "@/lib/utils";

function safeNext(next: string | null): string {
  return next && next.startsWith("/isletme") && !next.startsWith("/isletme/giris") ? next : "/isletme";
}

/** ?sonra= parametresi: yalnızca /isletme altına yönlendirir. useSearchParams → <Suspense> içinde kullanın. */
function useNext(): string {
  return safeNext(useSearchParams().get("sonra"));
}

export function RetailerLogin() {
  const router = useRouter();
  const next = useNext();
  const hydrated = useHydrated();
  const { profile } = useRetailer();

  const go = (p?: RetailerProfile) => {
    retailer.signIn(p);
    router.replace(next);
  };

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-8">
      <div>
        <span className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
          <Store className="size-7" aria-hidden />
        </span>
        <h1 className="mt-3 text-2xl font-bold text-primary">Küçük işletme girişi</h1>
        <p className="mt-1 text-muted-foreground">
          Takı satan butik, mağaza ve online satıcılar için: toptancıları keşfedin, takip edin, tek sepetle sipariş verin.
        </p>
      </div>

      <div className="flex flex-col gap-3">
        {hydrated && profile ? (
          <button
            type="button"
            onClick={() => go()}
            className="flex h-14 items-center justify-between rounded-xl bg-primary px-4 text-left font-semibold text-primary-foreground transition active:scale-[0.99]"
          >
            <span>
              {profile.name} olarak devam et
              <span className="block text-xs font-normal text-white/75">
                {profile.district}, {profile.city}
              </span>
            </span>
            <ArrowRight className="size-5" />
          </button>
        ) : null}

        {!(hydrated && profile) ? (
          <button
            type="button"
            onClick={() => go(DEMO_RETAILER)}
            className="flex h-14 items-center justify-between rounded-xl bg-primary px-4 text-left font-semibold text-primary-foreground transition active:scale-[0.99]"
          >
            <span>
              Demo işletmeyle gir
              <span className="block text-xs font-normal text-white/75">
                {DEMO_RETAILER.name} · {DEMO_RETAILER.district}
              </span>
            </span>
            <ArrowRight className="size-5" />
          </button>
        ) : null}

        <Link
          href={`/isletme/kayit${next !== "/isletme" ? `?sonra=${encodeURIComponent(next)}` : ""}`}
          className="flex h-14 items-center gap-2 rounded-xl border-2 border-primary px-4 font-semibold text-primary"
        >
          <UserPlus className="size-5" /> {hydrated && profile ? "Başka bir işletme kaydet" : "İşletmemi kaydet (ücretsiz)"}
        </Link>
      </div>

      <p className="rounded-xl border border-dashed border-primary/30 bg-primary/[0.03] px-3 py-2 text-xs text-muted-foreground">
        <strong className="text-primary">Demo modu:</strong> e-posta + şifre ile giriş pazar yeri planının P1 aşamasında gelecek.
        Şimdilik işletme profili bu tarayıcıda tutulur; şifre istenmez.
      </p>

      <div className="flex items-center gap-3 rounded-2xl border bg-card p-4">
        <Building2 className="size-6 shrink-0 text-primary" aria-hidden />
        <p className="min-w-0 flex-1 text-sm">
          <strong>Toptancı mısınız?</strong>
          <span className="block text-muted-foreground">Toptancı ve çalışan girişi ayrıdır.</span>
        </p>
        <Link href="/giris?rol=owner" className="shrink-0 text-sm font-semibold text-primary">
          Toptancı girişi →
        </Link>
      </div>
    </main>
  );
}

type FormErrors = Partial<Record<keyof RetailerProfile, string>>;

export function RetailerProfileForm({ mode }: { mode: "kayit" | "profil" }) {
  const router = useRouter();
  const next = useNext();
  const { profile } = useRetailer();
  const initial = mode === "profil" && profile ? profile : null;

  const [name, setName] = useState(initial?.name ?? "");
  const [city, setCity] = useState(initial?.city ?? "İstanbul");
  const [district, setDistrict] = useState(initial?.district ?? "");
  const [phone, setPhone] = useState(initial?.phone ? `+${initial.phone}` : "");
  const [channel, setChannel] = useState(initial?.channel ?? SALES_CHANNELS[0]);
  const [categories, setCategories] = useState<string[]>(initial?.categories ?? []);
  const [errors, setErrors] = useState<FormErrors>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const errs: FormErrors = {};
    const normalized = normalizePhone(phone);
    if (name.trim().length < 2) errs.name = "İşletme adını yazın (en az 2 harf).";
    if (name.trim().length > 60) errs.name = "İşletme adı en fazla 60 karakter olabilir.";
    if (city.trim().length < 2) errs.city = "İl yazın.";
    if (district.trim().length < 2) errs.district = "İlçe yazın.";
    if (!normalized) errs.phone = "WhatsApp numarasını kontrol edin (örn. 0555 000 00 00).";
    if (!categories.length) errs.categories = "En az bir kategori seçin.";
    setErrors(errs);
    if (Object.keys(errs).length) return;

    retailer.saveProfile({
      name: name.trim(),
      city: city.trim(),
      district: district.trim(),
      phone: normalized!,
      channel,
      categories,
    });
    toast(mode === "kayit" ? "İşletmeniz kaydedildi" : "Profil güncellendi", {
      description: mode === "kayit" ? "Size uygun toptancılar listeleniyor." : undefined,
    });
    router.replace(mode === "kayit" ? next : "/isletme");
  };

  const field = "h-12 w-full rounded-xl border bg-background px-3 text-base outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20";

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <Field label="İşletme adı" error={errors.name} htmlFor="r-name">
        <input id="r-name" className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="ör. Butik Ayşe" autoComplete="organization" />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="İl" error={errors.city} htmlFor="r-city">
          <input id="r-city" className={field} value={city} onChange={(e) => setCity(e.target.value)} autoComplete="address-level1" />
        </Field>
        <Field label="İlçe" error={errors.district} htmlFor="r-district">
          <input id="r-district" className={field} value={district} onChange={(e) => setDistrict(e.target.value)} placeholder="ör. Kadıköy" autoComplete="address-level2" />
        </Field>
      </div>
      <Field label="WhatsApp numarası" error={errors.phone} htmlFor="r-phone" hint="Toptancı sipariş teyidi için bu numaraya yazar.">
        <input id="r-phone" className={field} value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="0555 000 00 00" autoComplete="tel" />
      </Field>
      <Field label="Satış kanalı" htmlFor="r-channel">
        <select id="r-channel" className={field} value={channel} onChange={(e) => setChannel(e.target.value)}>
          {SALES_CHANNELS.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </Field>
      <fieldset>
        <legend className="mb-1.5 text-sm font-medium">İlgilendiğiniz kategoriler</legend>
        <div className="flex flex-wrap gap-2">
          {MARKET_CATEGORIES.map((c) => {
            const on = categories.includes(c);
            return (
              <button
                key={c}
                type="button"
                aria-pressed={on}
                onClick={() => setCategories((cur) => (on ? cur.filter((x) => x !== c) : [...cur, c]))}
                className={cn(
                  "h-10 rounded-full border px-4 text-sm font-medium transition",
                  on ? "border-primary bg-primary text-primary-foreground" : "bg-card",
                )}
              >
                {c}
              </button>
            );
          })}
        </div>
        {errors.categories ? <p className="mt-1 text-sm text-destructive">{errors.categories}</p> : null}
        <p className="mt-1 text-xs text-muted-foreground">Keşfet&apos;teki &quot;Size uygun&quot; sıralaması bu seçime göre yapılır.</p>
      </fieldset>

      <button
        type="submit"
        className="h-12 rounded-xl bg-primary font-semibold text-primary-foreground transition active:scale-[0.99]"
      >
        {mode === "kayit" ? "Kaydet ve toptancıları gör" : "Profili kaydet"}
      </button>
    </form>
  );
}

function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={htmlFor} className="text-sm font-medium">
        {label}
      </label>
      {children}
      {error ? <p className="text-sm text-destructive">{error}</p> : hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
