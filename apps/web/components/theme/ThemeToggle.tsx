"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Moon } from "lucide-react";
import { Sun } from "@/components/motif/Sun";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { THEME_EVENT, apply, effective, onStorage, store, type Scheme } from "./theme";

function subscribe(onChange: () => void) {
  window.addEventListener(THEME_EVENT, onChange);
  // Another tab's choice: onStorage applies it, which fires THEME_EVENT.
  window.addEventListener("storage", onStorage);
  const media = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  media?.addEventListener?.("change", onChange);
  return () => {
    window.removeEventListener(THEME_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
    media?.removeEventListener?.("change", onChange);
  };
}

/** The server cannot know the scheme; it renders the light state and the client corrects it after hydration. */
const serverScheme = (): Scheme => "light";

/**
 * The header's sun and moon button (plan 013, D40). It shows the mode you are
 * in: the eight-ray sun of the Philippine flag on a light scheme, a moon on a
 * dark one (the owner, 2026-12-27; before that it showed the mode it switched
 * to). The choice is
 * stored on this device and applied at once. The name is visually hidden
 * text rather than an aria-label, so the layout gate, which records
 * aria-labels and holds the dark layout equal to the light one, sees the
 * same box in both schemes. The inline script in app/layout.tsx has already
 * set the colors before paint, so only this icon corrects after hydration.
 */
export function ThemeToggle({ className }: { className?: string }) {
  const scheme = useSyncExternalStore(subscribe, effective, serverScheme);
  const t = useT();
  const next: Scheme = scheme === "dark" ? "light" : "dark";

  // Bring the theme-color metas in line with the applied scheme once hydrated.
  useEffect(() => {
    const applied = document.documentElement.getAttribute("data-theme");
    apply(applied === "light" || applied === "dark" ? applied : null);
  }, []);

  return (
    <button
      type="button"
      onClick={() => {
        store(next);
        apply(next);
      }}
      className={cn(
        "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted",
        "focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-ring/50",
        className,
      )}
    >
      <span className="sr-only">{next === "dark" ? t.toDark : t.toLight}</span>
      {scheme === "dark" ? <Moon aria-hidden className="h-5 w-5" /> : <Sun className="h-5 w-5 text-gold" />}
    </button>
  );
}
