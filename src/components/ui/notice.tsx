import { CircleAlert, CircleCheck, Info } from "lucide-react";
import { cn } from "@/lib/utils";

const tones = {
  error: { icon: CircleAlert, className: "border-destructive/30 bg-destructive/5 text-destructive-foreground" },
  success: { icon: CircleCheck, className: "border-success/30 bg-success/5 text-success-foreground" },
  info: { icon: Info, className: "border-brand/25 bg-accent text-accent-foreground" },
};

export function Notice({
  tone,
  className,
  children,
}: {
  tone: keyof typeof tones;
  className?: string;
  children: React.ReactNode;
}) {
  const { icon: Icon, className: toneClass } = tones[tone];
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn("flex gap-2.5 rounded-lg border p-3 text-sm leading-relaxed", toneClass, className)}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0">{children}</div>
    </div>
  );
}
