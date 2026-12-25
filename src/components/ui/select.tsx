import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";
import { fieldStyles } from "./input";

/** The browser's own select, because phones show it as a full, familiar picker. */
export function Select({ className, children, ...props }: React.ComponentProps<"select">) {
  return (
    <div className="relative">
      <select className={cn(fieldStyles, "h-11 appearance-none truncate pr-9", className)} {...props}>{children}</select>
      <ChevronDown className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
    </div>
  );
}
