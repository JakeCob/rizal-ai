import { TALK_BUTTON_ID } from "./handle";

/** How long the coin's flip takes. The window waits this long before it opens, so it is kept short. */
export const FLIP_MS = 360;

// One turn about the coin's upright axis, as a tossed coin shows it: the face turns away until the coin is
// edge on, and comes back from the other edge. The jump at the middle, from 90 to -90 degrees, happens while
// nothing of the face can be seen, so the picture is never shown from behind, where its words would be mirrored.
const TURN: Keyframe[] = [
  { transform: "perspective(12rem) rotateY(0deg)", easing: "ease-in" },
  { transform: "perspective(12rem) rotateY(90deg)", offset: 0.5 },
  { transform: "perspective(12rem) rotateY(-90deg)", offset: 0.5, easing: "ease-out" },
  { transform: "perspective(12rem) rotateY(0deg)" },
];

/**
 * Flips the coin on the chat's round button (plan 028): the owner asked for
 * the coin to flip when it is pressed. Answers a promise that settles when
 * the flip has ended, so the window can open after it (TalkWindow.tsx), or
 * null when there is nothing to wait for: no coin in the page, a browser
 * without the animation API, or a reader who asked their device for reduced
 * motion. The promise never fails and never hangs: it also settles if the
 * animation is cancelled (the button left the page) or never reports its
 * end.
 *
 * Frontend notes for a reader who knows Python better:
 * - element.animate() is the browser's own way to run one animation from
 *   code (the Web Animations API). It needs no stylesheet rule and no state
 *   in React: the coin is found in the page by the button's id, turned, and
 *   left exactly as it was.
 * - Only `transform` is animated, which the browser can do without laying
 *   the page out again, so nothing around the button moves.
 * - `prefers-reduced-motion` is the reader's own setting on their device.
 *   The rest of the site honors it in CSS (app/globals.css); here it has to
 *   be asked in code, because this animation is started from code.
 */
export function flipCoin(): Promise<void> | null {
  const coin = document.querySelector<HTMLElement>(`#${TALK_BUTTON_ID} [data-piso]`);
  if (!coin || typeof coin.animate !== "function") return null;
  if (typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return null;
  const flip = coin.animate(TURN, { duration: FLIP_MS });
  return new Promise<void>((done) => {
    const timer = setTimeout(done, FLIP_MS + 120);
    const end = () => {
      clearTimeout(timer);
      done();
    };
    flip.finished.then(end, end);
  });
}
