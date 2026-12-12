import { cn } from "@/lib/utils";

/** Boş liste ekranı: emoji + kısa Türkçe metin. */
export function EmptyState({
  emoji,
  title,
  hint,
  className,
}: {
  emoji: string;
  title: string;
  hint?: string;
  className?: string;
}) {
  return (
    <div className={cn("flex animate-in flex-col items-center gap-2 py-14 text-center fade-in-0 duration-500", className)} role="status">
      <span className="text-5xl" aria-hidden>
        {emoji}
      </span>
      <p className="text-lg font-semibold">{title}</p>
      {hint ? <p className="max-w-xs text-sm text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
