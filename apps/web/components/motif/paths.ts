/**
 * Path data for the engraving line-art symbols (plan 013, D40). Plain
 * functions and strings, no React, so the geometry has one home and the
 * components stay thin. Every shape is stroked in currentColor; only the
 * blossom centers are tiny filled dots.
 */

type Pt = [number, number];

const r2 = (v: number) => Math.round(v * 100) / 100;
const polar = (cx: number, cy: number, r: number, deg: number): Pt => {
  const a = (deg * Math.PI) / 180;
  return [r2(cx + r * Math.cos(a)), r2(cy + r * Math.sin(a))];
};
const p = ([x, y]: Pt) => `${x} ${y}`;

/**
 * An open sampaguita seen face on: a small star of narrow pointed petals
 * (five or six), one closed path per petal, each running from beside the
 * center out to a sharp tip and back. Pointed tips, not rounded lobes, are
 * what make it jasmine rather than a clover.
 */
export function starBlossom(cx: number, cy: number, r: number, petals = 6, turn = 0): string[] {
  const inner = 0.2 * r;
  const half = 180 / petals / 1.15;
  return Array.from({ length: petals }, (_, i) => {
    const a = turn - 90 + (i * 360) / petals;
    const left = polar(cx, cy, inner, a - half);
    const right = polar(cx, cy, inner, a + half);
    const tip = polar(cx, cy, r, a);
    const c1 = polar(cx, cy, 0.66 * r, a - half * 0.95);
    const c2 = polar(cx, cy, 0.66 * r, a + half * 0.95);
    return `M${p(left)}Q${p(c1)} ${p(tip)}Q${p(c2)} ${p(right)}Z`;
  });
}

/**
 * A closed sampaguita bud: a narrow teardrop from its base on the thread to a
 * point, `len` long and `w` wide at its fullest, pointing at `deg`.
 */
export function bud(base: Pt, deg: number, len: number, w: number): string {
  const [bx, by] = base;
  const a = (deg * Math.PI) / 180;
  const ux = Math.cos(a);
  const uy = Math.sin(a);
  const at = (t: number, s: number): Pt => [r2(bx + ux * len * t - uy * w * s), r2(by + uy * len * t + ux * w * s)];
  const tip = at(1, 0);
  return `M${p(base)}C${p(at(0.05, 0.75))} ${p(at(0.55, 0.7))} ${p(tip)}C${p(at(0.55, -0.7))} ${p(at(0.05, -0.75))} ${p(base)}Z`;
}

/** A point and its outward normal on the quadratic thread of the garland. */
function onThread(t: number): { at: Pt; out: number } {
  const [x0, y0, cx, cy, x1, y1] = GARLAND_THREAD;
  const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1;
  const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t ** 2 * y1;
  const dx = 2 * (1 - t) * (cx - x0) + 2 * t * (x1 - cx);
  const dy = 2 * (1 - t) * (cy - y0) + 2 * t * (y1 - cy);
  // The thread sags, so outward (the convex side) is the normal pointing down.
  const out = (Math.atan2(dx, -dy) * 180) / Math.PI;
  return { at: [r2(x), r2(y)], out };
}

/** The thread's quadratic: start, control, end, on the 96x28 grid. */
const GARLAND_THREAD = [9, 5, 48, 27, 87, 5] as const;

/** A tassel hanging from a thread end: a small ring (drawn from its top point) and three strands. */
function tassel(cx: number): string {
  const top = 3.6;
  return `M${cx} ${top}a2.2 2.2 0 1 0 0 4.4a2.2 2.2 0 1 0 0-4.4M${cx} 8v9.5M${cx} 8l-1.8 8.6M${cx} 8l1.8 8.6`;
}

/**
 * The sampaguita garland on a 96x28 grid, the strand sold at church doors: a
 * sagging thread, six closed buds strung along it pointing outward (solid,
 * so they read as buds), one open five-petal star blossom at the center, and
 * a tassel at each end, mirrored. Drawn at 96x28 CSS px on phones and 120x34
 * from lg (plan 013 G; at 48x24 it read as a leafy swag).
 */
export const GARLAND = {
  thread: `M${GARLAND_THREAD[0]} ${GARLAND_THREAD[1]}Q${GARLAND_THREAD[2]} ${GARLAND_THREAD[3]} ${GARLAND_THREAD[4]} ${GARLAND_THREAD[5]}`,
  buds: [0.1, 0.22, 0.34, 0.66, 0.78, 0.9].map((t) => {
    const { at, out } = onThread(t);
    return bud(at, out, 8, 3.4);
  }),
  blossom: { cx: 48, cy: 15, r: 9.5 },
  tassels: [tassel(6.5), tassel(96 - 6.5)],
};

export const GARLAND_PETALS = starBlossom(GARLAND.blossom.cx, GARLAND.blossom.cy, GARLAND.blossom.r, 5, 0);

/**
 * The Unit 2 badge on a 24 grid: one open star blossom with pointed petals,
 * and one closed bud beside it, leaning 30 degrees off upright.
 */
export const BADGE_SAMPAGUITA = {
  petals: starBlossom(10, 13.5, 8, 6, 0),
  stalk: "M13.8 10.8C15 9.8 15.6 9.2 16.4 8.2",
  bud: bud([16.4, 8.2], -60, 7, 3.4),
};

/**
 * The Unit 3 badge on a 24 grid, a barong front: the shoulders and short
 * sleeves, a small band collar (two short uprights and a curve, no lapels),
 * the placket, and the pechera as two embroidered bands, each a double line
 * with dots between.
 */
export const BADGE_BARONG = {
  body: "M10 4 4.5 5.5 1.5 12.5 4.5 13.5 6 9.5 6 21h12V9.5l1.5 4 3-1-3-7L14 4",
  collar: "M10 6V3.8C11 3 13 3 14 3.8V6",
  placket: "M12 6v15",
  bands: "M7.8 7v13M10.2 7v13M13.8 7v13M16.2 7v13",
  dots: [9, 11.5, 14, 16.5, 19].flatMap((y) => [
    [9, y],
    [15, y],
  ]) as Pt[],
};

/** Six to eight small diamonds, a tight chain down one pechera panel. */
function diamondChain(x: number, top: number, bottom: number, n: number): string {
  const step = (bottom - top) / n;
  const hw = 0.95;
  const hh = step / 2 - 0.25;
  return Array.from({ length: n }, (_, i) => {
    const cy = r2(top + step * (i + 0.5));
    return `M${x} ${r2(cy - hh)}l${hw} ${hh} ${-hw} ${hh} ${-hw} ${-hh}z`;
  }).join("");
}

/**
 * The pair on a 96x64 grid, two figures in line art. Left, a man in a barong
 * tagalog: the head on a short neck, a small band collar with no lapels, the
 * placket, the pechera (two narrow embroidered panels from the collar to the
 * hem, a chain of small diamonds in each), long sleeves, and the untucked
 * hem with short side slits. Right, a woman in a baro't saya: the head with
 * its bun, the stiff butterfly sleeves arching over the shoulders, the
 * panuelo folded over the shoulders to a point on the chest (two edges, so
 * it reads as a draped cloth), and the long skirt.
 */
export const PAIR = {
  barong: {
    head: "M26 3.5a5.6 6.6 0 1 0 0.01 0Z",
    neck: "M23.6 16.3v2.2M28.4 16.3v2.2",
    collar: "M22.6 21.5v-3C24.4 17.2 27.6 17.2 29.4 18.5v3",
    body: "M22.6 19.5 13 23 9 37.5 8 53h5.2l1.8-15.5L14.6 55l-.9 5.5h24.6l-.9-5.5-.4-17.5 1.8 15.5H44l-1-15.5-4-14.5-9.6-3.5",
    slits: "M14.6 55l1.6 5.5M37.4 55l-1.6 5.5",
    placket: "M26 21.5v39",
    pechera: ["M19.4 22.8v37.7M23 21.5v39", "M29 21.5v39M32.6 22.8v37.7"],
    diamonds: [diamondChain(21.2, 23.5, 58.5, 7), diamondChain(30.8, 23.5, 58.5, 7)],
  },
  baro: {
    head: "M70 5.5a5.5 6.5 0 1 0 0.01 0Z",
    bun: "M70 3.5a2.6 2.6 0 1 0 0.01 0Z",
    neck: "M67.5 17.8 68 20M72.5 17.8 72 20",
    sleeves: "M64 20C58 13 51 16 52 24c4-1 8 0 10 3M76 20c6-7 13-4 12 4-4-1-8 0-10 3",
    body: "M64 20 62 27 61 38h18l-1-11-2-7",
    panuelo: "M64 20 70 34 76 20M62.5 24 70 34l7.5-10",
    panueloFold: "M66.2 23.2 70 29.4l3.8-6.2",
    skirt: "M61 38 55 63h30l-6-25M66 38l-2.5 25M74 38l2.5 25",
  },
};

/** A four-petal cutwork flower: pointed-oval petals round a pierced center, and a short leaf stroke between each pair of petals. */
function cutworkFlower(cx: number, cy: number): string {
  const petals = [0, 90, 180, 270]
    .map((a) => {
      const base = polar(cx, cy, 1.1, a);
      const tip = polar(cx, cy, 4, a);
      const l = polar(cx, cy, 2.9, a - 32);
      const r = polar(cx, cy, 2.9, a + 32);
      return `M${p(base)}Q${p(l)} ${p(tip)}Q${p(r)} ${p(base)}`;
    })
    .join("");
  const leaves = [45, 135, 225, 315].map((a) => `M${p(polar(cx, cy, 2.6, a))}L${p(polar(cx, cy, 4.6, a))}`).join("");
  const hole = `M${cx - 0.7} ${cy}a0.7 0.7 0 1 0 1.4 0a0.7 0.7 0 1 0-1.4 0`;
  return petals + leaves + hole;
}

/**
 * The calado tile, 24px: the floral cutwork of a barong's embroidered front,
 * a four-petal flower with a pierced center and short leaf strokes, in a
 * half-drop repeat (the second column's flower dropped half a tile), with no
 * connecting lines between the units.
 */
export const CALADO_TILE = cutworkFlower(6, 6) + cutworkFlower(18, 18);
