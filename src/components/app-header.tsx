import Link from "next/link";

import { LogoutButton } from "@/components/logout-button";

export function AppHeader({ title, showLogout = false }: { title?: string; showLogout?: boolean }) {
  return (
    <header className="sticky top-0 z-30 bg-primary text-primary-foreground pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold tracking-tight">
            <span aria-hidden className="inline-block size-2.5 rounded-full bg-gold" />
            CanlıRaf
          </Link>
          {title ? (
            <span className="truncate border-l border-white/25 pl-3 text-base font-medium text-white/85">
              {title}
            </span>
          ) : null}
        </div>
        {showLogout ? <LogoutButton /> : null}
      </div>
    </header>
  );
}
