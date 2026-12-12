"use client";

import { Delete, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { cn } from "@/lib/utils";

type Role = "owner" | "staff";

const ROLE_LABEL: Record<Role, string> = { owner: "Toptancı", staff: "Çalışan" };
const ROLE_HOME: Record<Role, string> = { owner: "/panel", staff: "/calisan" };
const PIN_LENGTH = 4;

/** Açık yönlendirmeyi önlemek için sadece site içi yollar kabul edilir. */
function safeNext(value: string | null, role: Role): string {
  if (value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/\\")) {
    return value;
  }
  return ROLE_HOME[role];
}

export function PinPad() {
  const router = useRouter();
  const params = useSearchParams();
  const initialRole: Role = params.get("rol") === "owner" ? "owner" : "staff";

  const [role, setRole] = useState<Role>(initialRole);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const submit = useCallback(
    async (value: string) => {
      setBusy(true);
      setError(null);
      try {
        const res = await fetch("/api/auth/pin", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ role, pin: value }),
        });
        if (res.ok) {
          router.replace(safeNext(params.get("sonra"), role));
          router.refresh();
          return;
        }
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        setError(data.error ?? "Giriş yapılamadı.");
        if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate?.(200);
      } catch {
        setError("Bağlantı hatası. Tekrar deneyin.");
      }
      setPin("");
      setBusy(false);
    },
    [role, params, router],
  );

  const press = useCallback(
    (digit: string) => {
      if (busy) return;
      setError(null);
      setPin((prev) => {
        if (prev.length >= PIN_LENGTH) return prev;
        const next = prev + digit;
        if (next.length === PIN_LENGTH) void submit(next);
        return next;
      });
    },
    [busy, submit],
  );

  const backspace = useCallback(() => {
    if (busy) return;
    setPin((prev) => prev.slice(0, -1));
  }, [busy]);

  // Masaüstünde klavyeyle de girilebilsin.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (/^\d$/.test(e.key)) press(e.key);
      else if (e.key === "Backspace") backspace();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press, backspace]);

  return (
    <div className="flex flex-1 flex-col items-center gap-6">
      <div className="grid w-full grid-cols-2 gap-2 rounded-xl bg-muted p-1" role="tablist">
        {(["owner", "staff"] as const).map((r) => (
          <button
            key={r}
            type="button"
            role="tab"
            aria-selected={role === r}
            onClick={() => {
              setRole(r);
              setPin("");
              setError(null);
            }}
            className={cn(
              "h-12 rounded-lg text-base font-semibold transition",
              role === r ? "bg-card text-primary shadow-sm" : "text-muted-foreground",
            )}
          >
            {ROLE_LABEL[r]}
          </button>
        ))}
      </div>

      <div className="text-center">
        <h1 className="text-xl font-bold">{ROLE_LABEL[role]} girişi</h1>
        <p className="text-muted-foreground">4 haneli PIN&apos;inizi girin</p>
      </div>

      <div className="flex h-8 items-center gap-4" aria-label={`${pin.length} hane girildi`}>
        {busy ? (
          <Loader2 className="size-7 animate-spin text-primary" />
        ) : (
          Array.from({ length: PIN_LENGTH }).map((_, i) => (
            <span
              key={i}
              className={cn(
                "size-4 rounded-full border-2 border-primary transition",
                i < pin.length && "bg-primary",
                error && "border-destructive",
              )}
            />
          ))
        )}
      </div>

      <p className="min-h-6 text-center font-medium text-destructive" role="alert">
        {error}
      </p>

      <div className="grid w-full grid-cols-3 gap-3">
        {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
          <PadKey key={d} onClick={() => press(d)} disabled={busy}>
            {d}
          </PadKey>
        ))}
        <span />
        <PadKey onClick={() => press("0")} disabled={busy}>
          0
        </PadKey>
        <PadKey onClick={backspace} disabled={busy || pin.length === 0} aria-label="Sil" muted>
          <Delete className="size-7" />
        </PadKey>
      </div>
    </div>
  );
}

function PadKey({
  muted,
  className,
  ...props
}: React.ComponentProps<"button"> & { muted?: boolean }) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-16 items-center justify-center rounded-2xl text-2xl font-semibold transition select-none active:scale-95 disabled:opacity-40",
        muted ? "text-muted-foreground" : "border bg-card shadow-sm active:bg-muted",
        className,
      )}
      {...props}
    />
  );
}
