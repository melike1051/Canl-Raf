"use client";

import { useEffect } from "react";

export function ServiceWorkerRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // Geliştirmede service worker hot reload'u bozabildiği için sadece production'da.
    if (process.env.NODE_ENV !== "production") return;
    // Başka sitelere gömülü katalogda (iframe) kurulmasın.
    if (window.self !== window.top) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Sessizce geç: uygulama service worker olmadan da çalışır.
    });
  }, []);
  return null;
}
