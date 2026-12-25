"use client";

import { Monitor, Moon, Sun } from "lucide-react";
import { useId, useLayoutEffect, useSyncExternalStore } from "react";
import type { Messages } from "@/i18n";
import { type Theme, themeEvent, themeKey, themes } from "@/lib/theme";
import { cn } from "@/lib/utils";

const icons = { light: Sun, dark: Moon, system: Monitor };

// The script in <head> listens first, so the choice on <html> is already the new one.
function subscribe(onChange: () => void) {
  window.addEventListener(themeEvent, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(themeEvent, onChange);
    window.removeEventListener("storage", onChange);
  };
}
const currentChoice = () => (document.documentElement.dataset.themeChoice as Theme | undefined) ?? "system";

function choose(theme: Theme) {
  try {
    localStorage.setItem(themeKey, theme);
  } catch {
    // Storage can be blocked. The choice then lasts until the page is reloaded.
  }
  window.dispatchEvent(new CustomEvent(themeEvent, { detail: theme }));
}

/** Light, dark or the device's own setting. It is kept in this browser, not on the account. */
export function ThemePicker({ t, showLabel = false, className }: { t: Messages["theme"]; showLabel?: boolean; className?: string }) {
  const name = useId();
  const choice = useSyncExternalStore(subscribe, currentChoice, () => null);
  return (
    <div role="radiogroup" aria-label={t.label} className={cn("flex items-center justify-between gap-4", className)}>
      {showLabel && <span className="text-sm font-medium" aria-hidden>{t.label}</span>}
      <div className="flex w-fit rounded-lg border">
        {themes.map((theme) => {
          const Icon = icons[theme];
          return (
            <label
              key={theme}
              title={t[theme]}
              className="relative grid size-9 cursor-pointer select-none place-items-center rounded-[calc(var(--radius)-1px)] text-muted-foreground transition-colors hover:text-foreground has-checked:bg-accent has-checked:text-primary has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring pointer-coarse:size-11"
            >
              <input type="radio" name={name} value={theme} checked={choice === theme} onChange={() => choose(theme)} aria-label={t[theme]} className="sr-only" />
              <Icon className="size-4" aria-hidden />
            </label>
          );
        })}
      </div>
    </div>
  );
}

/** React's development mode clears what the script put on <html> when it mounts twice. This puts it back. */
export function ThemeKeeper() {
  useLayoutEffect(() => { window.dispatchEvent(new CustomEvent(themeEvent)); }, []);
  return null;
}
