"use client";

import { useSyncExternalStore } from "react";
import { en, type Messages } from "./en";
import { LANG_KEY } from "./script";
import { tl } from "./tl";

/**
 * The interface language (plan 014 F, D43). Like the theme it lives in
 * localStorage on this device (tech debt 32), and <html lang> is the one
 * place that says which language is on, so a screen reader switches its voice
 * with the page. Components read words through useT(). There is no provider
 * to forget: English is the answer until something says otherwise.
 */
export type Lang = "en" | "tl";

const LANG_EVENT = "rizalai:lang";
const MESSAGES: Record<Lang, Messages> = { en, tl };

const current = (): Lang => (document.documentElement.lang === "tl" ? "tl" : "en");

function apply(lang: Lang): void {
  document.documentElement.lang = lang;
  window.dispatchEvent(new Event(LANG_EVENT));
}

export function setLang(lang: Lang): void {
  try {
    window.localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Blocked storage: the choice holds for this page only.
  }
  apply(lang);
}

/** A choice made in another tab; a cleared key goes back to English. */
function onStorage(event: StorageEvent): void {
  if (event.key === LANG_KEY) apply(event.newValue === "tl" ? "tl" : "en");
}

function subscribe(onChange: () => void) {
  window.addEventListener(LANG_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(LANG_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

/** The server cannot know the choice: it renders English, and the client corrects it as it hydrates. */
export function useLang(): Lang {
  return useSyncExternalStore(subscribe, current, () => "en");
}

export function useT(): Messages {
  return MESSAGES[useLang()];
}

/** A lesson's or unit's title in the interface language, English where it has no Tagalog one. */
export function titleIn(lang: Lang, item: { title: string; title_tl?: string | null }): string {
  return (lang === "tl" && item.title_tl) || item.title;
}
