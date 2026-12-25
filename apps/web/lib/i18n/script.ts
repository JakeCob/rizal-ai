/**
 * Its own module, not a "use client" one: app/layout.tsx is a server component
 * and needs the script as a string.
 */
export const LANG_KEY = "rizalai.lang";

/** Runs inline in <head> with the theme's script, so <html lang> is right before the first paint. */
export const LANG_SCRIPT = `(function(){try{if(localStorage.getItem(${JSON.stringify(LANG_KEY)})==="tl")document.documentElement.lang="tl"}catch(e){}})();`;
