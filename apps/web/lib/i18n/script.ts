/**
 * Its own module, not a "use client" one: app/layout.tsx is a server component
 * and needs the script as a string.
 */
export const LANG_KEY = "rizalai.lang";

/**
 * The one timezone that means "in the Philippines" (the whole country keeps
 * it, and no other country does). The browser already knows its timezone, so
 * the place costs no request and no address is looked up (plan 020, D49).
 */
export const PH_ZONE = "Asia/Manila";

/**
 * Runs inline in <head> with the theme's script, so <html lang> is right
 * before the first paint. A stored choice wins. With none, a visitor in the
 * Philippines starts in Tagalog and everyone else in English; that default is
 * not stored, so it stays a default.
 */
export const LANG_SCRIPT = `(function(){var l="en";try{if(Intl.DateTimeFormat().resolvedOptions().timeZone===${JSON.stringify(PH_ZONE)})l="tl"}catch(e){}try{var s=localStorage.getItem(${JSON.stringify(LANG_KEY)});if(s==="tl"||s==="en")l=s}catch(e){}document.documentElement.lang=l})();`;
