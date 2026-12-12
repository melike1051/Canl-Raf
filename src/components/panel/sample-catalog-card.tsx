"use client";

import { LifeBuoy, Loader2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { fetchJson } from "@/lib/fetch-json";

/** Demo yedeği: Drive sahnede çalışmazsa 36 örnek ürün. */
export function SampleCatalogCard({ onChanged }: { onChanged: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    setBusy(true);
    try {
      const res = await fetchJson<{ created: number; reactivated: number }>("/api/catalog/sample", {
        method: "POST",
      });
      toast.success(
        res.created
          ? `${res.created} örnek ürün eklendi.`
          : "Örnek ürünler zaten katalogda.",
      );
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Örnek katalog yüklenemedi.");
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  }

  return (
    <section className="rounded-2xl border border-dashed bg-card/60 p-5">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <LifeBuoy className="size-5 text-muted-foreground" />
        Örnek katalog
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Drive&apos;a ulaşılamazsa 36 örnek ürünü kataloğa ekler. Mevcut ürünlere ve siparişlere dokunmaz.
      </p>
      {confirming ? (
        <div className="mt-3 flex gap-2">
          <Button className="h-12 flex-1 text-base" onClick={load} disabled={busy}>
            {busy ? <Loader2 className="size-5 animate-spin" /> : null}
            Evet, yükle
          </Button>
          <Button variant="ghost" className="h-12 px-4 text-base" onClick={() => setConfirming(false)} disabled={busy}>
            Vazgeç
          </Button>
        </div>
      ) : (
        <Button variant="outline" className="mt-3 h-12 px-5 text-base" onClick={() => setConfirming(true)}>
          Örnek kataloğu yükle
        </Button>
      )}
    </section>
  );
}
