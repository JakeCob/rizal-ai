/**
 * Behaviors (plan 013 D, D40): the Philippine symbols as engraving line art.
 * - every symbol is an svg with a viewBox on its grid, aria-hidden, a named
 *   data-motif, and no ids, so any number can share a page
 * - line art in currentColor: strokes are currentColor with round caps and
 *   joins at the grid's weight (1.25 on 48 and 96, 1 on 24); the only fills
 *   are none or currentColor (the tiny blossom and button dots), never a color
 * - the sampaguita garland (the strand sold at church doors): a sagging
 *   thread, four to six closed teardrop buds pointing outward, one open star
 *   blossom of five or six pointed petals at the center, a tassel loop; no
 *   rounded lobes (those read as a clover); the buds are solid (filled in
 *   currentColor) so they read as buds at 40px, while the thread, the
 *   blossom and the tassel stay line art
 * - the divider: two thin rules with the sprig centered, in the ink at 70
 *   percent, 24px tall on phones and 28 from lg
 * - the barong pair: the barong tagalog (a band collar with no lapels, the
 *   pechera as two outlined panels with a chain of six to eight diamonds
 *   each, side slits at the untucked hem) beside the baro't saya (the
 *   panuelo with its fold, so it reads as draped cloth)
 * - the unit badge: the sun for Unit 1 (and 4 onward), an open star blossom
 *   with one bud at 30 degrees for 2, a barong front (band collar, two
 *   embroidered bands of a double line with dots) for 3, 24px, in the text
 *   color it sits on
 */
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BarongPair } from "./BarongPair";
import { Divider } from "./Divider";
import { Sampaguita } from "./Sampaguita";
import { Sun } from "./Sun";
import { UnitBadge } from "./UnitBadge";

function expectLineArt(svg: SVGSVGElement | null, motif: string, viewBox: string, weight: string) {
  expect(svg).not.toBeNull();
  expect(svg).toHaveAttribute("aria-hidden", "true");
  expect(svg).toHaveAttribute("data-motif", motif);
  expect(svg).toHaveAttribute("viewBox", viewBox);
  expect(svg).toHaveAttribute("fill", "none");
  expect(svg).toHaveAttribute("stroke", "currentColor");
  expect(svg).toHaveAttribute("stroke-width", weight);
  expect(svg).toHaveAttribute("stroke-linecap", "round");
  expect(svg).toHaveAttribute("stroke-linejoin", "round");
  expectNoColor(svg!);
}

/** No ids, and every fill or stroke anywhere inside is none or currentColor. */
function expectNoColor(svg: SVGSVGElement) {
  expect(svg.querySelector("[id]")).toBeNull();
  for (const el of [svg, ...svg.querySelectorAll("*")]) {
    for (const attr of ["fill", "stroke"]) {
      const v = el.getAttribute(attr);
      if (v !== null) expect(["none", "currentColor"], `${el.tagName} ${attr}=${v}`).toContain(v);
    }
    expect(el.getAttribute("style") ?? "").not.toMatch(/fill|stroke|color/);
  }
}

/** A petal is pointed: a closed path of two quadratic curves meeting at the tip. */
function expectPointedPetals(group: Element | null, min: number, max: number) {
  const petals = [...(group?.querySelectorAll("[data-part=petal]") ?? [])];
  expect(petals.length).toBeGreaterThanOrEqual(min);
  expect(petals.length).toBeLessThanOrEqual(max);
  for (const petal of petals) expect(petal.getAttribute("d")).toMatch(/^M[^A-Za-z]+Q[^A-Za-z]+Q[^A-Za-z]+Z$/);
}

describe("Sampaguita", () => {
  it("is a 96x28 garland: a thread, closed buds, one bold star blossom, a tassel at each end", () => {
    const { container } = render(<Sampaguita />);
    const svg = container.querySelector("svg");
    expectLineArt(svg, "sampaguita", "0 0 96 28", "1.25");
    expect(svg?.querySelectorAll("[data-part=thread]")).toHaveLength(1);
    // Symmetric: one tassel at each end of the thread, mirrored about the center.
    const tassels = [...svg!.querySelectorAll("[data-part=tassel]")];
    expect(tassels).toHaveLength(2);
    const firstX = (el: Element) => Number(el.getAttribute("d")?.match(/^M([\d.]+)/)?.[1]);
    expect(firstX(tassels[0]) + firstX(tassels[1])).toBeCloseTo(96, 0);
    const buds = svg!.querySelectorAll("[data-part=bud]");
    expect(buds.length).toBeGreaterThanOrEqual(4);
    expect(buds.length).toBeLessThanOrEqual(8);
    // A bud is a closed teardrop: two cubic curves out to the point and back.
    for (const b of buds) {
      expect(b.getAttribute("d")).toMatch(/^M[^A-Za-z]+C[^A-Za-z]+C[^A-Za-z]+Z$/);
      expect(b).toHaveAttribute("fill", "currentColor");
    }
    // Only the buds (and the blossom's center dot) are filled; the rest is line art.
    const filled = [...svg!.querySelectorAll("[fill=currentColor]")];
    expect(filled.filter((el) => el.getAttribute("data-part") !== "bud").map((el) => el.tagName.toLowerCase())).toEqual(["circle"]);
    for (const part of ["thread", "tassel", "petal"]) {
      for (const el of svg!.querySelectorAll(`[data-part=${part}]`)) expect(el).not.toHaveAttribute("fill");
    }
    expect(svg?.querySelectorAll("[data-part=blossom]")).toHaveLength(1);
    expectPointedPetals(svg!.querySelector("[data-part=blossom]"), 5, 6);
    // The blossom is drawn heavier than the thread so it holds at real size.
    expect(Number(svg!.querySelector("[data-part=blossom]")?.getAttribute("stroke-width"))).toBeGreaterThan(1.25);
    expect(svg?.querySelector("[data-part=leaf]")).toBeNull();
  });
});

describe("Divider", () => {
  it("is two thin rules with the garland centered, in the ink at 70 percent, 96x28 on phones and 120x34 from lg", () => {
    const { container } = render(<Divider />);
    const row = container.firstElementChild as HTMLElement;
    expect(row).toHaveAttribute("data-motif", "divider");
    expect(row).toHaveAttribute("aria-hidden", "true");
    expect(row).toHaveClass("flex", "items-center", "h-7", "lg:h-[34px]");
    const [left, sprig, right] = [...row.children];
    expect(left).toHaveClass("border-t", "border-border", "flex-1");
    expect(right).toHaveClass("border-t", "border-border", "flex-1");
    expect(sprig).toHaveAttribute("data-motif", "sampaguita");
    expect(sprig).toHaveClass("text-foreground/70", "h-7", "w-24", "lg:h-[34px]", "lg:w-[120px]");
  });
});

describe("BarongPair", () => {
  it("is a 96x64 pair: the barong tagalog and the baro't saya", () => {
    const { container } = render(<BarongPair />);
    const svg = container.querySelector("svg");
    expectLineArt(svg, "barong-pair", "0 0 96 64", "1.25");
    const barong = svg!.querySelector("[data-part=barong]")!;
    expect(barong.querySelector("[data-part=collar]")).not.toBeNull();
    expect(barong.querySelector("[data-part=slits]")).not.toBeNull();
    const panels = barong.querySelectorAll("[data-part=pechera]");
    expect(panels).toHaveLength(2);
    for (const panel of panels) {
      // The panel's two outline edges, then its chain of diamonds.
      expect(panel.querySelector("[data-part=panel]")?.getAttribute("d")?.match(/M/g)).toHaveLength(2);
      const chain = panel.querySelector("[data-part=diamonds]")?.getAttribute("d")?.match(/M/g) ?? [];
      expect(chain.length).toBeGreaterThanOrEqual(6);
      expect(chain.length).toBeLessThanOrEqual(8);
    }
    const baro = svg!.querySelector("[data-part=baro-t-saya]")!;
    expect(baro.querySelector("[data-part=panuelo]")).not.toBeNull();
    expect(baro.querySelector("[data-part=panuelo-fold]")).not.toBeNull();
  });
});

describe("UnitBadge", () => {
  it.each([
    [1, "sun"],
    [2, "blossom"],
    [3, "barong"],
    [4, "sun"],
    [7, "sun"],
  ])("unit %i carries the %s", (unit, figure) => {
    const { container } = render(<UnitBadge unit={unit} />);
    const svg = container.querySelector("svg");
    expect(svg).toHaveAttribute("data-motif", "unit-badge");
    expect(svg).toHaveAttribute("data-unit", String(unit));
    expect(svg).toHaveAttribute("data-figure", figure);
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("viewBox", "0 0 24 24");
    expect(svg).toHaveAttribute("width", "24");
    expect(svg).toHaveAttribute("height", "24");
    expectNoColor(svg!);
    if (figure === "blossom") {
      expectPointedPetals(svg!.querySelector("[data-part=blossom]"), 5, 6);
      expect(svg?.querySelectorAll("[data-part=bud]")).toHaveLength(1);
    }
    if (figure === "barong") {
      expect(svg?.querySelector("[data-part=collar]")?.getAttribute("d")).toMatch(/V/);
      expect(svg?.querySelector("[data-part=bands]")?.getAttribute("d")?.match(/M/g)).toHaveLength(4);
      expect(svg?.querySelectorAll("[data-part=dot]").length).toBeGreaterThanOrEqual(6);
    }
    if (figure === "sun") {
      expect(svg).toHaveAttribute("fill", "currentColor");
      expect(svg?.querySelectorAll("path")).toHaveLength(8);
    } else {
      expect(svg).toHaveAttribute("stroke", "currentColor");
      expect(svg).toHaveAttribute("stroke-width", "1");
    }
  });
});

describe("Sun", () => {
  it("names its motif", () => {
    const { container } = render(<Sun />);
    expect(container.querySelector("svg")).toHaveAttribute("data-motif", "sun");
  });
});
