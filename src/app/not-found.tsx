import Link from "next/link";

import { EmptyState } from "@/components/empty-state";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6">
      <EmptyState emoji="🧭" title="Bu sayfa bulunamadı." hint="Link eksik ya da eski olabilir. Katalog linkini toptancınızdan tekrar isteyebilirsiniz." />
      <Link href="/" className="mt-2 flex h-12 items-center rounded-xl bg-primary px-6 font-semibold text-primary-foreground active:scale-[0.98]">
        Ana sayfaya dön
      </Link>
    </main>
  );
}
