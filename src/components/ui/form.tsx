"use client";

import { useReady } from "@/lib/use-ready";
import { cn } from "@/lib/utils";

/**
 * A form whose values live in React. It stays disabled until the page's code has loaded: anything
 * entered before that would show on the screen and never be saved.
 */
export function Form({ className, children, ...props }: React.ComponentProps<"form">) {
  return (
    <form noValidate {...props}>
      <fieldset disabled={!useReady()} className={cn("min-w-0", className)}>{children}</fieldset>
    </form>
  );
}
