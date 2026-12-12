export function ComingSoon({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed bg-card p-6 text-center">
      <h1 className="text-xl font-bold text-primary">{title}</h1>
      <p className="mt-2 text-muted-foreground">{children}</p>
    </div>
  );
}
