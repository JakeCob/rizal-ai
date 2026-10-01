import type { SVGProps } from "react";
import { BADGE_BARONG, BADGE_SAMPAGUITA } from "./paths";
import { Sun } from "./Sun";

type Props = { unit: number } & SVGProps<SVGSVGElement>;

const LINE = {
  xmlns: "http://www.w3.org/2000/svg",
  width: "24",
  height: "24",
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: "1",
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": "true",
  "data-motif": "unit-badge",
} as const;

/**
 * A unit's badge (plan 013, D40), 24px in the color of the text it sits on:
 * the flag's sun for Unit 1, an open sampaguita (a star of pointed petals)
 * with one bud leaning 30 degrees for Unit 2, the front of a barong (a band
 * collar, the placket, and the pechera as two embroidered bands) for Unit 3. A fourth
 * unit and beyond carry the sun again. Decorative: aria-hidden, no ids.
 */
export function UnitBadge({ unit, ...props }: Props) {
  if (unit === 2) {
    return (
      <svg {...LINE} data-unit={unit} data-figure="blossom" {...props}>
        <g data-part="blossom" strokeWidth="1.4">
          {BADGE_SAMPAGUITA.petals.map((d) => (
            <path key={d} data-part="petal" d={d} />
          ))}
          <circle cx="10" cy="13.5" r="1.1" fill="currentColor" stroke="none" />
        </g>
        <path d={BADGE_SAMPAGUITA.stalk} />
        <path data-part="bud" d={BADGE_SAMPAGUITA.bud} fill="currentColor" />
      </svg>
    );
  }
  if (unit === 3) {
    return (
      <svg {...LINE} data-unit={unit} data-figure="barong" {...props}>
        <path d={BADGE_BARONG.body} />
        <path data-part="collar" d={BADGE_BARONG.collar} />
        <path d={BADGE_BARONG.placket} />
        <path data-part="bands" d={BADGE_BARONG.bands} />
        {BADGE_BARONG.dots.map(([x, y]) => (
          <circle key={`${x} ${y}`} data-part="dot" cx={x} cy={y} r="0.55" fill="currentColor" stroke="none" />
        ))}
      </svg>
    );
  }
  return <Sun data-motif="unit-badge" data-unit={unit} data-figure="sun" {...props} />;
}
