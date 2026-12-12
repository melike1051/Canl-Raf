"use client";

import { useEffect } from "react";

type BadgeNavigator = Navigator & {
  setAppBadge?: (n?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

/**
 * Ana ekrandaki uygulama ikonuna sayı rozeti (Badging API).
 * Desteklemeyen tarayıcıda, iframe içinde (sahne ekranı) ya da sayı henüz bilinmiyorken sessizce hiçbir şey yapmaz.
 * Hiçbir akış buna bağlı değildir.
 */
export function useAppBadge(count: number | null) {
  useEffect(() => {
    if (count === null || typeof navigator === "undefined") return;
    if (window.self !== window.top) return;
    const nav = navigator as BadgeNavigator;
    if (!nav.setAppBadge || !nav.clearAppBadge) return;
    const op = count > 0 ? nav.setAppBadge(count) : nav.clearAppBadge();
    op?.catch(() => {});
  }, [count]);
}
