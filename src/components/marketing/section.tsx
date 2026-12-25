import { cn } from "@/lib/utils";

export function Section({ className, children, ...props }: React.ComponentProps<"section">) {
  return (
    <section {...props} className={cn("py-16 sm:py-24", className)}>
      <div className="mx-auto max-w-6xl px-5 sm:px-8">{children}</div>
    </section>
  );
}

export function SectionTitle({ className, ...props }: React.ComponentProps<"h2">) {
  return <h2 className={cn("max-w-2xl text-3xl font-semibold leading-tight sm:text-4xl", className)} {...props} />;
}

export function PageIntro({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 pb-10 pt-14 sm:px-8 sm:pb-14 sm:pt-20">
      <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">{title}</h1>
      {children && <p className="mt-4 max-w-2xl text-lg leading-relaxed text-slate-600">{children}</p>}
    </div>
  );
}
