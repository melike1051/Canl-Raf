"use client";

import { AlertTriangle, ExternalLink, RefreshCw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

import { DriveImportCard } from "@/components/panel/drive-import-card";
import { PhotoUploadCard } from "@/components/panel/photo-upload-card";
import { SampleCatalogCard } from "@/components/panel/sample-catalog-card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchJson } from "@/lib/fetch-json";

export type CatalogSummary = {
  slug: string;
  name: string;
  activeCount: number;
  inactiveCount: number;
  bySource: { drive: number; upload: number; seed: number };
  driveFolderId: string | null;
  driveFolderUrl: string | null;
};

export function CatalogTab() {
  const [summary, setSummary] = useState<CatalogSummary | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setSummary(await fetchJson<CatalogSummary>("/api/panel/catalog"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Katalog bilgisi alınamadı.");
    }
  }, []);

  useEffect(() => {
    // İlk yükleme: veri dışarıdan (API) geliyor.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  if (error) {
    return (
      <div className="rounded-2xl border border-destructive/30 bg-card p-6 text-center">
        <AlertTriangle className="mx-auto size-8 text-destructive" />
        <p className="mt-3 font-medium">{error}</p>
        <Button className="mt-4 h-12 px-5 text-base" variant="outline" onClick={load}>
          <RefreshCw className="size-4" />
          Tekrar dene
        </Button>
      </div>
    );
  }

  if (!summary) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-20 rounded-2xl" />
        <Skeleton className="h-64 rounded-2xl" />
        <Skeleton className="h-48 rounded-2xl" />
      </div>
    );
  }

  const catalogUrl = `/katalog/${summary.slug}`;

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-card p-5">
        <div>
          <h1 className="text-xl font-bold text-primary">Katalog</h1>
          <p className="text-muted-foreground">
            <strong className="text-foreground">{summary.activeCount}</strong> ürün müşteri kataloğunda
            {summary.inactiveCount > 0 ? ` · ${summary.inactiveCount} pasif` : ""}
          </p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Drive: {summary.bySource.drive} · Yüklenen: {summary.bySource.upload} · Örnek: {summary.bySource.seed}
          </p>
        </div>
        <a
          href={catalogUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex h-12 items-center gap-2 rounded-xl border bg-background px-4 font-semibold text-primary hover:bg-muted"
        >
          Kataloğu aç
          <ExternalLink className="size-4" />
        </a>
      </section>

      <DriveImportCard summary={summary} catalogUrl={catalogUrl} onChanged={load} />
      <PhotoUploadCard onChanged={load} />
      <SampleCatalogCard onChanged={load} />
    </div>
  );
}
