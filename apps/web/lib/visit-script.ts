/**
 * Its own module, not a "use client" one: app/layout.tsx is a server component
 * and needs the script as a string (as lib/i18n/script.ts does for the language).
 */
export const VISIT_KEY = "rizalai.visited";

/** Runs inline in <head> with the theme's and the language's scripts, so a returning learner's <html> is marked before the first paint. */
export const VISIT_SCRIPT = `(function(){try{if(localStorage.getItem(${JSON.stringify(VISIT_KEY)})==="1")document.documentElement.dataset.visited="1"}catch(e){}})();`;
