"use client";

import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { PAGES } from "@/components/SiteNav";
import { useT } from "@/lib/i18n";
import { cn } from "@/lib/utils";

const FOCUS = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/**
 * The menu button of the bar, for a window too narrow for the top menu (plan
 * 025): three lines at the bar's right end that open a short list of the
 * pages, Home first. Hidden from 1024px, where the top menu (SiteNav) is
 * shown. The menu at the foot of each page stays.
 *
 * Frontend notes for a reader who knows Python better:
 * - It is a button with a list under it, built like the language picker
 *   (LanguagePicker.tsx) and not as a dialog: the page behind is not dimmed
 *   or held still, so there is no focus to trap and nothing to go wrong with
 *   a phone's own bars. It closes the ways such a list is expected to: its
 *   button again, Escape (the focus goes back to the button), a press
 *   anywhere else, the focus leaving it, and a press on one of its entries.
 * - The list is in the page right after the button, so the Tab key goes from
 *   the button into the entries, in the order they are read.
 * - aria-expanded and aria-controls tell a screen reader that the button
 *   opens something, whether it is open, and what. The list is a navigation
 *   landmark with the top menu's name: only one of the two is ever shown.
 * - "page-tokens" gives the list the page's colors. Without it the list
 *   would take the bar's (gold on navy).
 * - The entries are next/link links, as in the other menus, so a press
 *   changes pages without loading the site again. Each page draws its own
 *   bar, so the next page starts with the list closed. An entry still closes
 *   the list itself, for the one press that changes no page: the entry of
 *   the page being read. There the focus goes back to the button.
 */
export function SiteMenu({ className }: { className?: string }) {
  const t = useT();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useId();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  const links = [{ href: "/", text: t.navHome }, ...PAGES.map(({ href, label }) => ({ href, text: t[label] }))];

  return (
    <div
      ref={root}
      className={cn("relative shrink-0 lg:hidden", className)}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        // preventDefault marks this Escape as used, so anything else that listens for Escape leaves it alone.
        event.preventDefault();
        setOpen(false);
        button.current?.focus();
      }}
      onBlur={(event) => event.relatedTarget && !root.current?.contains(event.relatedTarget) && setOpen(false)}
    >
      <button
        ref={button}
        type="button"
        aria-label={t.navMenu}
        aria-expanded={open}
        aria-controls={open ? list : undefined}
        onClick={() => setOpen((v) => !v)}
        className={cn("flex h-11 w-11 items-center justify-center rounded-xl text-muted-foreground hover:bg-muted", FOCUS)}
      >
        <Menu aria-hidden className="size-6" />
      </button>
      {open && (
        <nav
          id={list}
          aria-label={t.navLabel}
          // max-h: in a window too short for six entries (a phone on its side) the list scrolls inside itself.
          // The bar is 3.5rem tall, and from 768px it starts a little below the window's top.
          className="page-tokens absolute top-full right-0 z-40 max-h-[calc(100dvh-3.5rem)] w-56 max-w-[calc(100vw-2rem)] overflow-y-auto overscroll-contain rounded-[2px] border border-foreground bg-popover p-1 text-popover-foreground md:max-h-[calc(100dvh-6.5rem)]"
        >
          {links.map(({ href, text }) => (
            <Link
              key={href}
              href={href}
              aria-current={pathname === href ? "page" : undefined}
              onClick={() => {
                setOpen(false);
                // The entry of the page being read changes nothing, so no new page takes the focus: the button does.
                if (pathname === href) button.current?.focus();
              }}
              className={cn(
                "flex min-h-11 w-full items-center px-3 font-serif text-lg hover:bg-muted aria-[current]:font-bold aria-[current]:underline aria-[current]:decoration-gold aria-[current]:decoration-2 aria-[current]:underline-offset-8",
                FOCUS,
              )}
            >
              {text}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}
