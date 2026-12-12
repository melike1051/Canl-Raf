"use client";

import { CheckCircle2, ExternalLink, FolderOpen, Info, Loader2, RefreshCw } from "lucide-react";
import { useState } from "react";

import type { CatalogSummary } from "@/components/panel/catalog-tab";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { fetchJson } from "@/lib/fetch-json";

type Counts = { created: number; updated: number; unchanged: number; skipped: number; deactivated: number };
type BatchResponse = {
  total: number;
  nextCursor: number;
  done: boolean;
  counts: Counts;
  issues: { name: string; reason: string }[];
  folderName: string;
};

const EMPTY: Counts = { created: 0, updated: 0, unchanged: 0, skipped: 0, deactivated: 0 };

export function DriveImportCard({
  summary,
  catalogUrl,
  onChanged,
}: {
  summary: CatalogSummary;
  catalogUrl: string;
  onChanged: () => void;
}) {
  const connected = Boolean(summary.driveFolderId);
  const [editing, setEditing] = useState(!connected);
  const [link, setLink] = useState("");
  const [consent, setConsent] = useState(false);

  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [result, setResult] = useState<{ counts: Counts; issues: BatchResponse["issues"]; folderName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function run(useLink: boolean) {
    setRunning(true);
    setError(null);
    setResult(null);
    setProgress(null);

    const counts = { ...EMPTY };
    const issues: BatchResponse["issues"] = [];
    let cursor = 0;
    let folderName = "";
    try {
      // Sunucu her çağrıda ~10 fotoğraf işler; bitene kadar "devam" çağrısı yapılır.
      for (let guard = 0; guard < 500; guard++) {
        const res = await fetchJson<BatchResponse>("/api/drive/import", {
          method: "POST",
          json: useLink && cursor === 0 ? { link, consent, cursor } : { cursor },
        });
        (Object.keys(counts) as (keyof Counts)[]).forEach((k) => (counts[k] += res.counts[k]));
        issues.push(...res.issues);
        folderName = res.folderName;
        cursor = res.nextCursor;
        setProgress({ done: res.nextCursor, total: res.total });
        if (res.done) break;
      }
      setResult({ counts, issues, folderName });
      setEditing(false);
      setLink("");
      onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "İçe aktarma başarısız.");
      if (counts.created || counts.updated) onChanged();
    } finally {
      setRunning(false);
    }
  }

  const pct = progress && progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <section className="rounded-2xl border bg-card p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <FolderOpen className="size-5 text-primary" />
        Drive klasörünü bağla
      </h2>
      <p className="mt-1 flex gap-2 text-sm text-muted-foreground">
        <Info className="mt-0.5 size-4 shrink-0" />
        <span>
          Klasör &quot;Bağlantıya sahip herkes görüntüleyebilir&quot; olmalı. Fotoğraflar müşteri kataloğunda
          görünecek. Alt klasör adı kategori olur; dosya adı{" "}
          <code className="rounded bg-muted px-1 whitespace-nowrap">BK-001 Pembe inci küpe 240TL.jpg</code> gibi olabilir
          (fiyat isteğe bağlı).
        </span>
      </p>

      {connected && !editing ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <a
            href={summary.driveFolderUrl!}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-w-0 items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
          >
            <span className="truncate">Bağlı klasör{result?.folderName ? `: ${result.folderName}` : ""}</span>
            <ExternalLink className="size-3.5 shrink-0" />
          </a>
          <div className="flex w-full flex-wrap gap-2 sm:ml-auto sm:w-auto">
            <Button className="h-12 flex-1 px-5 text-base sm:flex-none" onClick={() => run(false)} disabled={running}>
              {running ? <Loader2 className="size-5 animate-spin" /> : <RefreshCw className="size-5" />}
              Yeniden tara
            </Button>
            <Button
              variant="outline"
              className="h-12 px-4 text-base"
              onClick={() => setEditing(true)}
              disabled={running}
            >
              Başka klasör
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run(true);
          }}
        >
          <Input
            type="url"
            inputMode="url"
            placeholder="https://drive.google.com/drive/folders/…"
            value={link}
            onChange={(e) => setLink(e.target.value)}
            className="h-12 bg-background text-base"
            aria-label="Drive klasör linki"
            disabled={running}
            required
          />
          <label className="flex cursor-pointer items-start gap-3 rounded-xl bg-muted/60 p-3 text-sm">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
              className="mt-0.5 size-5 shrink-0 accent-primary"
              disabled={running}
            />
            <span>Bu fotoğrafların müşteri kataloğunda gösterilmesini onaylıyorum.</span>
          </label>
          <div className="flex gap-2">
            <Button type="submit" className="h-12 flex-1 text-base" disabled={running || !consent || !link.trim()}>
              {running ? <Loader2 className="size-5 animate-spin" /> : null}
              İçe aktar
            </Button>
            {connected ? (
              <Button type="button" variant="ghost" className="h-12 px-4 text-base" onClick={() => setEditing(false)} disabled={running}>
                Vazgeç
              </Button>
            ) : null}
          </div>
        </form>
      )}

      {progress && running ? (
        <div className="mt-4" aria-live="polite">
          <div className="h-3 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-sm font-medium">
            {progress.done} / {progress.total} ürün aktarıldı
          </p>
        </div>
      ) : running ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
          <Loader2 className="size-4 animate-spin" /> Klasör taranıyor…
        </p>
      ) : null}

      {error ? (
        <p className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-3 font-medium text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      {result ? <ImportSummary result={result} catalogUrl={catalogUrl} /> : null}
    </section>
  );
}

function ImportSummary({
  result,
  catalogUrl,
}: {
  result: { counts: Counts; issues: { name: string; reason: string }[] };
  catalogUrl: string;
}) {
  const { counts, issues } = result;
  const extras = [
    counts.unchanged ? `${counts.unchanged} değişmedi` : null,
    counts.deactivated ? `${counts.deactivated} ürün klasörde olmadığı için katalogdan kaldırıldı` : null,
  ].filter(Boolean);

  return (
    <div className="mt-4 rounded-xl border border-status-var/30 bg-status-var/5 p-4" aria-live="polite">
      <p className="flex items-center gap-2 font-semibold">
        <CheckCircle2 className="size-5 text-status-var" />
        {counts.created} yeni, {counts.updated} güncellendi, {counts.skipped} atlandı
      </p>
      {extras.length ? <p className="mt-1 text-sm text-muted-foreground">{extras.join(" · ")}</p> : null}
      {issues.length ? (
        <details className="mt-2 text-sm">
          <summary className="cursor-pointer font-medium">Atlananlar ({issues.length})</summary>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            {issues.map((i, idx) => (
              <li key={idx}>
                <span className="font-medium text-foreground">{i.name}</span> — {i.reason}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <a
        href={catalogUrl}
        target="_blank"
        rel="noreferrer"
        className="mt-3 inline-flex h-11 items-center gap-2 rounded-xl bg-primary px-4 font-semibold text-primary-foreground"
      >
        Kataloğu aç
        <ExternalLink className="size-4" />
      </a>
    </div>
  );
}
