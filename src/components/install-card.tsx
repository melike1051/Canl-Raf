"use client";

import { Download, Share, SquarePlus } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";

import { Button } from "@/components/ui/button";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

type Platform = "standalone" | "ios" | "other";

function detectPlatform(): Platform {
  const standalone =
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "standalone";
  const ua = navigator.userAgent;
  const isIos =
    /iPad|iPhone|iPod/.test(ua) || (ua.includes("Macintosh") && navigator.maxTouchPoints > 1);
  return isIos ? "ios" : "other";
}

const noopSubscribe = () => () => {};

export function InstallCard() {
  // Sunucuda "standalone" kabul edip hiçbir şey göstermiyoruz; hidrasyon farkı olmaz.
  const platform = useSyncExternalStore<Platform>(noopSubscribe, detectPlatform, () => "standalone");
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [installed, setInstalled] = useState(false);

  useEffect(() => {
    function onPrompt(e: Event) {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    }
    function onInstalled() {
      setInstalled(true);
      setDeferred(null);
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (platform === "standalone" || installed) return null;
  if (platform === "other" && !deferred) return null; // Yükleme desteklenmiyorsa gösterme

  return (
    <section className="mt-2 rounded-2xl border border-gold/50 bg-accent p-5">
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        <SquarePlus className="size-5 text-primary" />
        Ana ekrana ekle
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        CanlıRaf telefonunuzda uygulama gibi, tam ekran açılsın.
      </p>

      {platform === "ios" ? (
        <ol className="mt-3 space-y-1 text-sm">
          <li className="flex items-center gap-1.5">
            1. Alttaki <Share className="inline size-4 text-primary" aria-label="Paylaş" />
            <strong>Paylaş</strong> düğmesine dokunun
          </li>
          <li>
            2. <strong>Ana Ekrana Ekle</strong>&apos;yi seçin
          </li>
        </ol>
      ) : (
        <Button
          className="mt-4 h-12 w-full text-base"
          onClick={async () => {
            if (!deferred) return;
            await deferred.prompt();
            await deferred.userChoice.catch(() => null);
            setDeferred(null);
          }}
        >
          <Download className="size-5" />
          Yükle
        </Button>
      )}
    </section>
  );
}
