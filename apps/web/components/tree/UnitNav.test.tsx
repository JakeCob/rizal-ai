/**
 * Behaviors:
 * - a nav landmark named Parts with one link per unit, href #unit-{id}
 * - each link shows the chapters read in the unit and a progress bar
 * - the current unit (the one holding the active lesson, else the first) is
 *   marked with aria-current="true"; the others carry no aria-current
 * - clicking a link scrolls the unit's section into view (smooth unless the
 *   user asks for reduced motion) instead of jumping to the sticky heading
 */
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { TreeLesson, TreeUnit } from "@/lib/types.generated";
import { UnitNav } from "./UnitNav";

const CHAPTERS: Record<string, number> = { a: 1, b: 3, c: 10 };

function lesson(id: string, status: TreeLesson["status"]): TreeLesson {
  return { id, slug: id, title: id, title_tl: null, order_index: 0, status, xp_reward: 10, estimated_minutes: 3, chapters: [CHAPTERS[id]], published: true };
}

const UNITS: TreeUnit[] = [
  { id: "u1", slug: "u1", title: "Ibarra's return", title_tl: null, order_index: 1, lessons: [lesson("a", "done"), lesson("b", "active")] },
  { id: "u2", slug: "u2", title: "Noli Me Tangere: The sermon", title_tl: null, order_index: 2, lessons: [lesson("c", "locked")] },
];

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

describe("UnitNav", () => {
  it("renders one link per unit pointing at its heading", () => {
    render(<UnitNav units={UNITS} />);
    const nav = screen.getByRole("navigation", { name: "Parts" });
    const links = screen.getAllByRole("link");
    expect(nav).toContainElement(links[0]);
    expect(links).toHaveLength(2);
    expect(links[0]).toHaveAttribute("href", "#unit-u1");
    expect(links[1]).toHaveAttribute("href", "#unit-u2");
    expect(links[0]).toHaveTextContent("Part oneIbarra's return");
    expect(links[1]).toHaveTextContent("Part twoThe sermon"); // the book's name is on the page already
  });

  it("shows chapters read over total and a progress bar per unit", () => {
    render(<UnitNav units={UNITS} />);
    const links = screen.getAllByRole("link");
    expect(links[0]).toHaveTextContent("1 of 2 chapters read");
    expect(links[1]).toHaveTextContent("0 of 1 chapters read");
    const bars = screen.getAllByRole("progressbar");
    expect(bars).toHaveLength(2);
    expect(bars[0]).toHaveAttribute("aria-valuenow", "50");
  });

  it("says a part with nothing written yet is still being written, with no bar", () => {
    render(<UnitNav units={[{ ...UNITS[1], lessons: [{ ...lesson("c", "locked"), chapters: [], published: false }] }]} />);
    expect(screen.getByRole("link")).toHaveTextContent("Still being written");
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("scrolls the unit's section into view on click", async () => {
    const user = userEvent.setup();
    const section = document.createElement("section");
    const heading = document.createElement("h2");
    heading.id = "unit-u2";
    section.appendChild(heading);
    document.body.appendChild(section);
    const spy = vi.fn();
    section.scrollIntoView = spy;
    render(<UnitNav units={UNITS} />);
    await user.click(screen.getByRole("link", { name: /The sermon/ }));
    expect(spy).toHaveBeenCalledWith({ behavior: "smooth", block: "start" });
  });

  it("jumps without animation under reduced motion", async () => {
    vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q }));
    const user = userEvent.setup();
    const section = document.createElement("section");
    const heading = document.createElement("h2");
    heading.id = "unit-u1";
    section.appendChild(heading);
    document.body.appendChild(section);
    const spy = vi.fn();
    section.scrollIntoView = spy;
    render(<UnitNav units={UNITS} />);
    await user.click(screen.getByRole("link", { name: /Ibarra's return/ }));
    expect(spy).toHaveBeenCalledWith({ behavior: "auto", block: "start" });
  });

  it("marks the unit with the active lesson as current", () => {
    render(<UnitNav units={UNITS} />);
    const links = screen.getAllByRole("link");
    expect(links[0]).toHaveAttribute("aria-current", "true");
    expect(links[1]).not.toHaveAttribute("aria-current");
  });

  it("marks the first unit as current when no lesson is active", () => {
    const done: TreeUnit[] = [
      { ...UNITS[0], lessons: [lesson("a", "done")] },
      { ...UNITS[1], lessons: [lesson("c", "locked")] },
    ];
    render(<UnitNav units={done} />);
    const links = screen.getAllByRole("link");
    expect(links[0]).toHaveAttribute("aria-current", "true");
    expect(links[1]).not.toHaveAttribute("aria-current");
  });
});
