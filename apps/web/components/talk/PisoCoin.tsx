import { useId } from "react";
import { cn } from "@/lib/utils";

/**
 * Piso, the chat's character (plan 026, D51): a talking one peso coin, the
 * coin that carries Rizal's face. This is the picture on the chat's round
 * button.
 *
 * It is a drawing of our own, made for a button of 56px: a silver coin with a
 * man's profile that has Rizal's parted hair, moustache and high collar, a 1
 * for the peso, and a small speech mark by the mouth, since this coin talks.
 * It is not a photograph of a real coin and not traced from one, and it has
 * none of the real coin's inscription, seal or date (the reasons are in the
 * plan). The silver is the same in both themes: it reads on paper and on
 * navy alike. Its colors are the --coin tokens of app/globals.css, held to
 * their contrast by lib/theme/contrast.test.ts. The speech mark takes the
 * bar's navy and gold.
 *
 * Frontend notes for a reader who knows Python better:
 * - An SVG is a picture written as shapes, so it is sharp at any size and
 *   weighs about one kilobyte. It is drawn only in files that are fetched
 *   with the chat, so a visitor with the chat off downloads none of it.
 * - aria-hidden: a screen reader passes over the picture. The button that
 *   holds it carries the name.
 * - The portrait is cut off by the coin's inner circle with a clip path,
 *   which is found by an id. useId gives each coin on a page its own id.
 */
export function PisoCoin({ className }: { className?: string }) {
  const clip = useId();
  return (
    <svg data-piso="" aria-hidden="true" viewBox="0 0 56 56" className={cn("block", className)}>
      <defs>
        <clipPath id={clip}>
          <circle cx="28" cy="28" r="22.5" />
        </clipPath>
      </defs>
      {/* The rim, the face of the coin, and the fine line inside the rim. */}
      <circle cx="28" cy="28" r="28" fill="var(--coin-rim)" />
      <circle cx="28" cy="28" r="25.5" fill="var(--coin)" />
      <circle cx="28" cy="28" r="22.5" fill="none" stroke="var(--coin-line)" strokeWidth="0.8" />
      <g clipPath={`url(#${clip})`}>
        {/* The coat and the high white collar. */}
        <path d="M11 56C11 46.5 15.5 43 21.5 41.6L30.8 40.6C36.5 42.6 42.5 45 44.5 56Z" fill="var(--coin-rim)" />
        <path d="M21.6 41.2L30.9 40.2L32.2 44.6L24.6 46.8Z" fill="var(--coin-collar)" />
        <path d="M26.5 46.3L32.2 44.6L34.5 56L29 56Z" fill="var(--coin-hair)" />
        {/* The neck and the face, looking right. */}
        <path
          d="M20.4 42.6L21 35C18.4 31 18 25.6 19.6 21.4C21.8 15.8 28 13.8 32.8 16C34.9 17.6 35.5 20.2 35.3 22.4C35.9 24.3 38 26.6 38.5 27.7C38.8 28.5 38 28.9 36.7 29C36.9 29.8 37.2 30.3 36.9 30.9C36.6 31.3 36.1 31.5 35.9 31.7C36.3 32.1 36.6 32.7 36.3 33.2C35.9 33.6 35.5 33.9 35.6 34.5C35.9 35.8 35.7 37.4 34.2 38C32.8 38.5 31.2 38.4 30.2 38.2L30.7 42.2Z"
          fill="var(--coin-skin)"
        />
        {/* The hair: parted, full on top, a wave over the brow. */}
        <path
          d="M20.2 33.8C16.4 30 15.6 23.2 18 18.4C20.6 12.6 27.6 10.4 33.2 12.6C36 13.8 37.2 16.4 36.4 19C36 20.4 35.6 21 35.2 21.6C34.6 19.8 32.6 18.4 30.4 18.6C27.6 19 26.6 21.6 25.6 23.8C24.9 25.2 23.6 25 23.1 26.2C22.6 27.8 23.5 29.4 22.7 31C22.1 32.3 21.2 33 20.2 33.8Z"
          fill="var(--coin-hair)"
        />
        {/* The ear, the brow and the moustache. */}
        <path d="M24.3 26.1C25.8 25.2 27 26.5 26.6 28.2C26.3 29.7 25.1 30.5 24.3 29.9Z" fill="var(--coin-shade)" />
        <path d="M32.2 22.9C33.2 22.3 34.4 22.3 35.3 22.7L35.2 23.5C34.3 23.2 33.2 23.3 32.4 23.7Z" fill="var(--coin-hair)" />
        <path d="M33.4 30.3C34.4 29.4 35.9 29.2 37 29.5C37 30.2 36.7 30.8 36.2 31C35.3 30.7 34.3 30.8 33.6 31.2Z" fill="var(--coin-hair)" />
      </g>
      {/* The coin speaks: a small speech mark by the mouth. */}
      <path
        d="M41.4 21.8h7a2.6 2.6 0 0 1 2.6 2.6v4.2a2.6 2.6 0 0 1-2.6 2.6h-4.3l-3.1 2.7l.6-3a2.6 2.6 0 0 1-2-2.3v-4.2a2.6 2.6 0 0 1 2.6-2.6z"
        fill="var(--bar)"
      />
      <circle cx="42.6" cy="26.5" r="1" fill="var(--bar-gold)" />
      <circle cx="45.4" cy="26.5" r="1" fill="var(--bar-gold)" />
      <circle cx="48.2" cy="26.5" r="1" fill="var(--bar-gold)" />
      {/* 1, for one peso. */}
      <path d="M7.8 24l3.2-2h1.6v10.8h-2.2v-8.1l-2.6 1.4z" fill="var(--coin-rim)" />
    </svg>
  );
}
