"use client";

import { Check, ImagePlus, Loader2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { compressInBrowser } from "@/lib/browser-image";
import { CATEGORIES } from "@/lib/demo-data";
import { fetchJson } from "@/lib/fetch-json";
import { getSupabaseBrowser } from "@/lib/supabase-browser";
import { cn } from "@/lib/utils";

type Product = {
  id: string;
  code: string;
  name: string;
  category: string;
  price_per_dozen: number | null;
  image_url: string;
};
type Issue = { name: string; reason: string };

const CATEGORY_OPTIONS = [...CATEGORIES, "Diğer"];
const MAX_FILES = 60;
const PARALLEL = 4;

export function PhotoUploadCard({ onChanged }: { onChanged: () => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [category, setCategory] = useState<string>(CATEGORY_OPTIONS[0]);
  const [dragging, setDragging] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [created, setCreated] = useState<Product[]>([]);
  const [issues, setIssues] = useState<Issue[]>([]);

  const busy = stage !== null;

  async function handleFiles(list: FileList | File[]) {
    const files = Array.from(list).filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|heic)$/i.test(f.name));
    if (files.length === 0) return;
    if (files.length > MAX_FILES) {
      toast.error(`Tek seferde en fazla ${MAX_FILES} fotoğraf seçin.`);
      return;
    }

    const problems: Issue[] = [];
    setIssues([]);
    try {
      // 1) Tarayıcıda küçült
      setStage("Fotoğraflar hazırlanıyor…");
      setProgress({ done: 0, total: files.length });
      const ready: { name: string; blob: Blob }[] = [];
      for (const [i, file] of files.entries()) {
        try {
          ready.push({ name: file.name, blob: await compressInBrowser(file) });
        } catch (err) {
          problems.push({ name: file.name, reason: err instanceof Error ? err.message : "Okunamadı" });
        }
        setProgress({ done: i + 1, total: files.length });
      }
      if (ready.length === 0) throw new Error("Seçilen fotoğraflar okunamadı.");

      // 2) Sunucudan tek kullanımlık yükleme izinleri
      setStage("Yükleniyor…");
      setProgress({ done: 0, total: ready.length });
      const signed = await fetchJson<{ bucket: string; uploads: { name: string; path: string; token: string }[] }>(
        "/api/upload/sign",
        {
          method: "POST",
          json: { files: ready.map((r) => ({ name: r.name, type: "image/jpeg", size: r.blob.size })) },
        },
      );

      // 3) Doğrudan Storage'a yükle (4'erli paralel)
      const storage = getSupabaseBrowser().storage.from(signed.bucket);
      const uploaded: { path: string; fileName: string }[] = [];
      let done = 0;
      for (let i = 0; i < ready.length; i += PARALLEL) {
        await Promise.all(
          ready.slice(i, i + PARALLEL).map(async (r, j) => {
            const target = signed.uploads[i + j];
            const { error } = await storage.uploadToSignedUrl(target.path, target.token, r.blob, {
              contentType: "image/jpeg",
            });
            if (error) problems.push({ name: r.name, reason: "Yüklenemedi" });
            else uploaded.push({ path: target.path, fileName: r.name });
            setProgress({ done: ++done, total: ready.length });
          }),
        );
      }
      if (uploaded.length === 0) throw new Error("Fotoğraflar yüklenemedi. İnternet bağlantınızı kontrol edin.");

      // 4) Ürün kayıtları
      setStage("Ürünler kaydediliyor…");
      const res = await fetchJson<{ created: Product[]; issues: Issue[] }>("/api/upload/complete", {
        method: "POST",
        json: { category, items: uploaded },
      });
      setCreated((prev) => [...res.created, ...prev]);
      problems.push(...res.issues);
      toast.success(`${res.created.length} ürün kataloğa eklendi.`);
      onChanged();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Yükleme başarısız.");
    } finally {
      setIssues(problems);
      setStage(null);
      setProgress(null);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <section className="rounded-2xl border bg-card p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <ImagePlus className="size-5 text-primary" />
        Fotoğraf yükle
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Drive kullanmıyorsanız fotoğrafları telefonunuzdan ya da bilgisayarınızdan seçin. Ad ve fiyatı sonra
        düzenleyebilirsiniz.
      </p>

      <label className="mt-4 block text-sm font-medium" htmlFor="upload-category">
        Kategori
      </label>
      <select
        id="upload-category"
        value={category}
        onChange={(e) => setCategory(e.target.value)}
        disabled={busy}
        className="mt-1 h-12 w-full rounded-xl border bg-background px-3 text-base"
      >
        {CATEGORY_OPTIONS.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>

      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          if (!busy) void handleFiles(e.dataTransfer.files);
        }}
        className={cn(
          "mt-3 flex flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center transition",
          dragging ? "border-primary bg-primary/5" : "border-border",
        )}
      >
        {busy ? (
          <div className="w-full" aria-live="polite">
            <p className="flex items-center justify-center gap-2 font-medium">
              <Loader2 className="size-5 animate-spin text-primary" />
              {stage}
            </p>
            {progress ? (
              <>
                <div className="mx-auto mt-3 h-3 max-w-sm overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${Math.round((progress.done / Math.max(progress.total, 1)) * 100)}%` }}
                  />
                </div>
                <p className="mt-2 text-sm text-muted-foreground">
                  {progress.done} / {progress.total}
                </p>
              </>
            ) : null}
          </div>
        ) : (
          <>
            <Upload className="size-8 text-muted-foreground" />
            <p className="hidden text-sm text-muted-foreground sm:block">Fotoğrafları buraya sürükleyin ya da</p>
            <Button className="h-12 px-6 text-base" onClick={() => inputRef.current?.click()}>
              Fotoğraf seç
            </Button>
          </>
        )}
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          multiple
          hidden
          aria-label="Ürün fotoğraflarını seç"
          onChange={(e) => e.target.files && handleFiles(e.target.files)}
        />
      </div>

      {issues.length ? (
        <details className="mt-3 text-sm" open>
          <summary className="cursor-pointer font-medium text-status-az">Sorunlu fotoğraflar ({issues.length})</summary>
          <ul className="mt-2 space-y-1 text-muted-foreground">
            {issues.map((i, idx) => (
              <li key={idx}>
                <span className="font-medium text-foreground">{i.name}</span> — {i.reason}
              </li>
            ))}
          </ul>
        </details>
      ) : null}

      {created.length ? (
        <div className="mt-5">
          <h3 className="font-semibold">Yeni eklenenler ({created.length})</h3>
          <p className="text-sm text-muted-foreground">Ad ve fiyatı burada düzeltebilirsiniz; değişiklik kendiliğinden kaydedilir.</p>
          <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {created.map((p) => (
              <EditableProduct key={p.id} product={p} />
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}

function EditableProduct({ product }: { product: Product }) {
  const [name, setName] = useState(product.name);
  const [price, setPrice] = useState(product.price_per_dozen?.toString() ?? "");
  const [saved, setSaved] = useState({ name: product.name, price: product.price_per_dozen?.toString() ?? "" });
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");

  async function save() {
    const trimmed = name.trim();
    const priceValue = price.trim() === "" ? null : Number(price.replace(",", "."));
    if (!trimmed) {
      setName(saved.name);
      return;
    }
    if (priceValue !== null && (!Number.isFinite(priceValue) || priceValue < 0)) {
      toast.error("Fiyat geçerli bir sayı olmalı.");
      setPrice(saved.price);
      return;
    }
    if (trimmed === saved.name && price.trim() === saved.price) return;

    setState("saving");
    try {
      await fetchJson(`/api/products/${product.id}`, {
        method: "PATCH",
        json: { name: trimmed, price_per_dozen: priceValue },
      });
      setSaved({ name: trimmed, price: price.trim() });
      setState("saved");
      setTimeout(() => setState("idle"), 1500);
    } catch (err) {
      setState("idle");
      toast.error(err instanceof Error ? err.message : "Kaydedilemedi.");
    }
  }

  const onKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") e.currentTarget.blur();
  };

  return (
    <div className="overflow-hidden rounded-xl border bg-background">
      <div className="relative aspect-square bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element -- Supabase Storage görseli, optimizasyon gerekmiyor */}
        <img src={product.image_url} alt={name} className="size-full object-cover" loading="lazy" />
        {state !== "idle" ? (
          <span className="absolute top-2 right-2 flex size-7 items-center justify-center rounded-full bg-card shadow">
            {state === "saving" ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4 text-status-var" />}
          </span>
        ) : null}
      </div>
      <div className="space-y-1.5 p-2">
        <p className="text-xs text-muted-foreground">{product.code}</p>
        <Input
          value={name}
          onChange={(e) => setName(e.target.value)}
          onBlur={save}
          onKeyDown={onKey}
          aria-label={`${product.code} adı`}
          className="h-10 text-sm"
        />
        <div className="flex items-center gap-1.5">
          <Input
            value={price}
            onChange={(e) => setPrice(e.target.value)}
            onBlur={save}
            onKeyDown={onKey}
            inputMode="decimal"
            placeholder="Fiyat"
            aria-label={`${product.code} düzine fiyatı`}
            className="h-10 text-sm"
          />
          <span className="shrink-0 text-xs text-muted-foreground">₺/düz.</span>
        </div>
      </div>
    </div>
  );
}
