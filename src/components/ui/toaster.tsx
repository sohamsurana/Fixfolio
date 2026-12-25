"use client";

import { Toaster as Sonner } from "sonner";

export function Toaster() {
  return (
    <Sonner
      position="top-center"
      offset={{ top: "calc(1rem + env(safe-area-inset-top))" }}
      mobileOffset={{ top: "calc(0.75rem + env(safe-area-inset-top))" }}
      // Set here because Sonner's own light and dark colours are not Fixfolio's.
      style={{ "--normal-bg": "var(--popover)", "--normal-text": "var(--foreground)", "--normal-border": "var(--border)" } as React.CSSProperties}
      toastOptions={{ style: { fontFamily: "inherit", borderRadius: "var(--radius)" } }}
    />
  );
}
