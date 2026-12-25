import { cn } from "@/lib/utils";

export function Panel({ title, note, action, className, children }: {
  title: string; note?: string; action?: React.ReactNode; className?: string; children: React.ReactNode;
}) {
  return (
    <section className={cn("min-w-0 rounded-xl border bg-card p-5", className)}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
        <h2 className="text-base font-semibold">{title}</h2>
        {action ?? (note && <p className="text-sm tabular-nums text-muted-foreground">{note}</p>)}
      </div>
      {children}
    </section>
  );
}
