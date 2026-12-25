"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      offset={{ top: "calc(1rem + env(safe-area-inset-top))" }}
      mobileOffset={{ top: "calc(0.75rem + env(safe-area-inset-top))" }}
      toastOptions={{ style: { fontFamily: "inherit", borderRadius: "var(--radius)", color: "var(--foreground)", borderColor: "var(--border)" } }}
    />
  );
}
