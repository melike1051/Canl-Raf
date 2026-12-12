"use client";

import { useEffect } from "react";

import { EmptyState } from "@/components/empty-state";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-6">
      <EmptyState emoji="😕" title="Bir şeyler ters gitti." hint="İnternet bağlantınızı kontrol edip tekrar deneyin." />
      <button
        type="button"
        onClick={() => retry()}
        className="mt-2 h-12 rounded-xl bg-primary px-6 font-semibold text-primary-foreground active:scale-[0.98]"
      >
        Tekrar dene
      </button>
    </main>
  );
}
