"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";
import { setLang, useLang, useT, type Lang } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const LANGUAGES: { code: Lang; name: string }[] = [
  { code: "en", name: "English" },
  { code: "tl", name: "Tagalog" },
];

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The interface language, at the top of every screen (plan 014 F, D43). Each
 * language is listed in its own name, so someone who cannot read the current
 * one can still find theirs.
 */
export function LanguagePicker({ className }: { className?: string }) {
  const lang = useLang();
  const t = useT();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  return (
    <div
      ref={root}
      className={cn("relative shrink-0", className)}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        // preventDefault marks this Escape as used. The chat window, when it is open behind the menu, closes
        // on Escape from anywhere in the page, but not on one that is marked (components/talk/TalkWindow.tsx):
        // the first Escape closes this menu only, the next one the window.
        event.preventDefault();
        close();
      }}
      onBlur={(event) => event.relatedTarget && !root.current?.contains(event.relatedTarget) && setOpen(false)}
    >
      <button
        ref={button}
        type="button"
        aria-label={t.languageLabel}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={cn("flex h-11 min-w-11 items-center justify-center gap-1 text-sm font-bold", FOCUS)}
      >
        <span className="border-b border-foreground leading-tight">{lang.toUpperCase()}</span>
        <ChevronDown aria-hidden className="size-3.5" />
      </button>
      {open && (
        <div className="page-tokens absolute top-full right-0 z-40 w-40 rounded-[2px] border border-foreground bg-popover p-1 text-popover-foreground">
          {LANGUAGES.map(({ code, name }) => (
            <button
              key={code}
              type="button"
              lang={code}
              aria-pressed={lang === code}
              onClick={() => {
                setLang(code);
                close();
              }}
              className={cn("flex min-h-11 w-full items-center justify-between px-3 text-left font-serif text-lg hover:bg-muted", lang === code && "font-bold", FOCUS)}
            >
              {name}
              {lang === code && <Check aria-hidden className="size-4" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
