import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({ icon: Icon, title, body, children, className }: {
  icon: LucideIcon; title: string; body: string; children?: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-start gap-3 py-6 sm:flex-row sm:gap-5", className)}>
      <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent text-brand"><Icon className="size-6" aria-hidden /></span>
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 max-w-prose leading-relaxed text-slate-600">{body}</p>
        {children && <div className="mt-4 flex flex-wrap gap-2.5">{children}</div>}
      </div>
    </div>
  );
}
