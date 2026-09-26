import type { SVGProps } from "react";
import { PAIR } from "./paths";

/**
 * A barong tagalog beside a baro't saya (plan 013, D40), two figures in
 * engraving line art on a 96x64 grid: the man in the sheer shirt with its
 * band collar, the pechera's two embroidered panels and the side slits of
 * the untucked hem; the woman in the stiff butterfly sleeves, the panuelo
 * draped to a point (its fold drawn), and the long skirt.
 * Shown beside "Lesson complete". Decorative: aria-hidden, data-motif, no ids.
 */
const man = PAIR.barong;
const woman = PAIR.baro;

export function BarongPair(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="96"
      height="64"
      viewBox="0 0 96 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      data-motif="barong-pair"
      {...props}
    >
      <g data-part="barong">
        <path d={man.head} />
        <path d={man.neck} />
        <path d={man.body} />
        <path data-part="collar" d={man.collar} />
        <path d={man.placket} />
        <path data-part="slits" d={man.slits} />
        {man.pechera.map((d, i) => (
          <g key={d} data-part="pechera">
            <path data-part="panel" d={d} />
            <path data-part="diamonds" d={man.diamonds[i]} />
          </g>
        ))}
      </g>
      <g data-part="baro-t-saya">
        <path d={woman.head} />
        <path d={woman.bun} />
        <path d={woman.neck} />
        <path d={woman.sleeves} />
        <path d={woman.body} />
        <path data-part="panuelo" d={woman.panuelo} />
        <path data-part="panuelo-fold" d={woman.panueloFold} />
        <path d={woman.skirt} />
      </g>
    </svg>
  );
}
