/**
 * The theme choice (plan 013, D40). A learner can pin light or dark with the
 * header button; the choice lives in localStorage on this device (tech debt
 * 32) and shows as data-theme on <html>, which the dark variant and the
 * dark token block in app/globals.css read. With nothing stored, the system
 * setting rules. Storage can be blocked (private modes, embedded views), so
 * every access is guarded and a blocked storage still switches for the
 * session.
 *
 * The theme-color hex pair lives only in app/layout.tsx (the allowlisted
 * lines); it reaches this module through data-theme-color-light and
 * data-theme-color-dark on <html>.
 */

export type Scheme = "light" | "dark";

export const THEME_KEY = "rizalai.theme";
/** Fired on window after apply(), so the button re-reads the scheme. */
export const THEME_EVENT = "rizalai:theme";

function isScheme(value: unknown): value is Scheme {
  return value === "light" || value === "dark";
}

/** The stored choice, or null for none, junk, or a storage that throws. */
export function readStored(): Scheme | null {
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    return isScheme(value) ? value : null;
  } catch {
    return null;
  }
}

/** Remember the choice on this device; a blocked storage is ignored. */
export function store(choice: Scheme): void {
  try {
    window.localStorage.setItem(THEME_KEY, choice);
  } catch {
    // Blocked storage: the choice holds for this page only.
  }
}

export function systemScheme(): Scheme {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** The scheme on screen: the applied choice, else the stored one, else the system. */
export function effective(): Scheme {
  const applied = document.documentElement.getAttribute("data-theme");
  if (isScheme(applied)) return applied;
  return readStored() ?? systemScheme();
}

/**
 * Show a scheme: set data-theme on <html> (null removes it, back to the
 * system) and point the theme-color metas at it. Next renders one meta per
 * scheme with a media query; with a choice both carry the chosen color, and
 * with none each gets its own scheme's color back.
 */
export function apply(choice: Scheme | null): void {
  const html = document.documentElement;
  if (choice) html.setAttribute("data-theme", choice);
  else html.removeAttribute("data-theme");
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    const own: Scheme = (meta.getAttribute("media") ?? "").includes("dark") ? "dark" : "light";
    const color = html.getAttribute(`data-theme-color-${choice ?? own}`);
    if (color) meta.setAttribute("content", color);
  }
  window.dispatchEvent(new Event(THEME_EVENT));
}

/**
 * A choice made in another tab of this site arrives as a storage event on
 * the key: apply it here too (null, a cleared key, goes back to the system).
 */
export function onStorage(event: StorageEvent): void {
  if (event.key !== THEME_KEY) return;
  const value = event.newValue;
  apply(isScheme(value) ? value : null);
}

/**
 * Runs inline in <head> before the first paint: applies a stored choice to
 * <html> so a dark choice never shows a light frame. It leaves the
 * theme-color metas alone: React renders and owns them, and editing them
 * before hydration made React insert a duplicate. The button's mount effect
 * repoints them through apply(), so the browser chrome can show the system
 * color until hydration (the page itself is already right).
 */
export const NO_FLASH_SCRIPT = `(function(){try{var t=localStorage.getItem(${JSON.stringify(THEME_KEY)});if(t==="light"||t==="dark")document.documentElement.setAttribute("data-theme",t)}catch(e){}})();`;
