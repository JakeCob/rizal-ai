import { cn } from "@/lib/utils";

/**
 * Piso, the chat's character (plans 026 and 028; D51, D52, D54): an AI
 * character that speaks as Rizal, shown as the one peso coin, the coin that
 * carries his face. This is the picture on the chat's round button. A press
 * on the button flips the coin (flip.ts), which turns this whole element,
 * the speech mark with it.
 *
 * The same coin is drawn small inside the chat (plan 029), so that Piso is
 * seen to be the one who answers: beside the window's title, and beside
 * every answer, where it rocks while an answer is being written. Those are
 * the same three files the button has already fetched.
 *
 * It is a photograph of the real coin's front, at the owner's request (D52):
 * John Alan Elson's scan from Wikimedia Commons, under CC BY-SA 4.0, cropped
 * to the coin and brightened (public/piso/SOURCE.md). The license asks for a
 * credit, which is the line under the chat's label (Chat.tsx). A small speech
 * mark sits on the button's corner, since this coin talks: it is ours, in the
 * bar's navy and gold, and it lies on the coin's rim, away from the portrait,
 * so the picture does not show Rizal speaking.
 *
 * Frontend notes for a reader who knows Python better:
 * - The three files are the same picture at 56, 112 and 168px. `srcSet`
 *   lets the browser fetch the one that fits the screen's density (a phone
 *   takes 2x or 3x), so the coin is sharp and no bigger than it needs to be.
 *   They are made ahead of time by scripts/render-piso.cjs; next/image would
 *   add a request-time resizer for nothing.
 * - The files are in public/, so they are plain addresses. The browser asks
 *   for one only when this component is drawn, and it is drawn only inside
 *   the files that are fetched with the chat: a visitor with the chat off
 *   downloads none of it.
 * - aria-hidden and an empty alt: a screen reader passes over the picture.
 *   The button that holds it carries the name.
 * - pointer-events-none and draggable false: a press lands on the button, and
 *   a long press or a drag does not pick the picture up.
 * - The line around the coin is --coin-rim. On paper it is the coin's edge;
 *   lib/theme/contrast.test.ts holds it, and the photograph's own average
 *   silver (--coin), to 3 to 1 against what lies behind the button.
 */
type PisoCoinProps = {
  className?: string;
  /** The small speech mark on the corner. On the round button; not on the small coins inside the chat, where its dots would be under a pixel. */
  mark?: boolean;
  /**
   * true: Piso is writing an answer, and the coin rocks until it is in (app/globals.css, .piso-talks).
   * "once": the answer has just come in, and the coin rocks a few times more and comes to rest (.piso-says).
   * Neither moves for a reader who asked for reduced motion.
   */
  talking?: boolean | "once";
};

export function PisoCoin({ className, mark = true, talking = false }: PisoCoinProps) {
  return (
    <span
      data-piso=""
      data-piso-talks={talking === "once" ? "once" : talking ? "" : undefined}
      aria-hidden="true"
      className={cn("relative block", talking === true && "piso-talks", talking === "once" && "piso-says", className)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- prerendered 1x, 2x and 3x files; next/image would add a request-time optimizer for nothing */}
      <img
        src="/piso/coin-112.webp"
        srcSet="/piso/coin-56.webp 1x, /piso/coin-112.webp 2x, /piso/coin-168.webp 3x"
        width={56}
        height={56}
        alt=""
        decoding="async"
        draggable={false}
        className="pointer-events-none block size-full rounded-full border border-(--coin-rim)"
      />
      {mark && (
        <svg data-piso-speaks="" viewBox="0 0 20 20" className="pointer-events-none absolute -top-1 -right-1 block size-5">
          <path
            d="M10 1.5a8 8 0 0 1 6.9 12.05l1.1 4.2-4.25-1.1A8 8 0 1 1 10 1.5Z"
            fill="var(--bar)"
            stroke="var(--bar-gold)"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          <circle cx="6.5" cy="9.5" r="1.15" fill="var(--bar-gold)" />
          <circle cx="10" cy="9.5" r="1.15" fill="var(--bar-gold)" />
          <circle cx="13.5" cy="9.5" r="1.15" fill="var(--bar-gold)" />
        </svg>
      )}
    </span>
  );
}
