import type { SVGProps } from "react";
import { GARLAND, GARLAND_PETALS } from "./paths";

/**
 * A sampaguita garland (plan 013, D40), the national flower as it is sold at
 * church doors: a sagging thread with closed teardrop buds strung along it,
 * pointing outward, one open star blossom of pointed petals at the center,
 * and a tassel at each end. Engraving line art on a 96x28 grid in
 * currentColor, except the buds, which are filled solid so they read as buds,
 * and the blossom's tiny center dot; the blossom is drawn a little heavier
 * than the thread. Decorative: aria-hidden and data-motif, no ids.
 */
export function Sampaguita(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="96"
      height="28"
      viewBox="0 0 96 28"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-motif="sampaguita"
      {...props}
    >
      <path data-part="thread" d={GARLAND.thread} />
      {GARLAND.tassels.map((d) => (
        <path key={d} data-part="tassel" d={d} />
      ))}
      {GARLAND.buds.map((d) => (
        <path key={d} data-part="bud" d={d} fill="currentColor" />
      ))}
      <g data-part="blossom" strokeWidth="1.75">
        {GARLAND_PETALS.map((d) => (
          <path key={d} data-part="petal" d={d} />
        ))}
        <circle cx={GARLAND.blossom.cx} cy={GARLAND.blossom.cy} r="0.9" fill="currentColor" stroke="none" />
      </g>
    </svg>
  );
}
