/**
 * Behaviors (plan 014 E, SPEC.md 4.1): home is the book's table of contents.
 * - the book's title is a heading, with how many chapters are read under it
 * - units are parts, lessons are rows with their Noli chapter numbers
 * - a read row links back to its lesson; the current row links to its lesson,
 *   carries the red ribbon and aria-current; each says its title, its
 *   chapters and its state to a screen reader
 * - a locked row does not link anywhere: a tap explains why, a second tap
 *   puts the note away
 * - unwritten stubs are not rows: the part says it is still being written
 * - with every written lesson read, a note says more chapters are coming
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import type { Tree, TreeLesson } from "@/lib/types.generated";
import { Contents } from "./Contents";

function lesson(id: string, title: string, status: TreeLesson["status"], chapters: number[], published = true): TreeLesson {
  return { id, slug: id, title, title_tl: null, order_index: 0, status, xp_reward: 60, estimated_minutes: 6, chapters, published };
}

function book(statuses: [TreeLesson["status"], TreeLesson["status"], TreeLesson["status"]]): Tree {
  return {
    units: [
      {
        id: "u1",
        slug: "u1",
        title: "Noli Me Tangere: Ibarra's return",
        title_tl: null,
        order_index: 1,
        lessons: [
          lesson("a", "Ibarra arrives at the dinner", statuses[0], [1, 2]),
          lesson("b", "The dinner", statuses[1], [3]),
          lesson("c", "Heretic and filibuster", statuses[2], [4]),
        ],
      },
      {
        id: "u2",
        slug: "u2",
        title: "Noli Me Tangere: The fiesta",
        title_tl: null,
        order_index: 2,
        lessons: [lesson("z", "Chapter 24: In the wood", "locked", [], false)],
      },
    ],
  };
}

const MIDWAY = book(["done", "active", "locked"]);

describe("Contents", () => {
  it("names the book and counts chapters, not lessons", () => {
    render(<Contents tree={MIDWAY} />);
    expect(screen.getByRole("heading", { level: 2, name: "Noli Me Tangere" })).toBeInTheDocument();
    expect(screen.getByText("2 of 4 chapters read")).toBeInTheDocument();
  });

  it("names units as parts", () => {
    render(<Contents tree={MIDWAY} />);
    const parts = screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent);
    expect(parts).toEqual(["Part one: Ibarra's return", "Part two: The fiesta"]);
  });

  it("links a read row to its lesson", () => {
    render(<Contents tree={MIDWAY} />);
    const row = screen.getByRole("link", { name: "Ibarra arrives at the dinner, chapters 1 and 2, read" });
    expect(row).toHaveAttribute("href", "/lesson/a");
    expect(row).toHaveTextContent("1, 2");
    expect(row).not.toHaveAttribute("aria-current");
  });

  it("marks the current row with the ribbon and says how long it takes", () => {
    const { container } = render(<Contents tree={MIDWAY} />);
    const row = screen.getByRole("link", { name: "The dinner, chapter 3, current" });
    expect(row).toHaveAttribute("href", "/lesson/b");
    expect(row).toHaveAttribute("aria-current", "true");
    expect(row).toHaveTextContent("You are here. About 6 minutes.");
    expect(container.querySelectorAll('[data-motif="ribbon"]')).toHaveLength(1);
    expect(row.querySelector('[data-motif="ribbon"]')).not.toBeNull();
  });

  it("says Start here before anything is read", () => {
    render(<Contents tree={book(["active", "locked", "locked"])} />);
    expect(screen.getByRole("link", { name: /current$/ })).toHaveTextContent("Start here. About 6 minutes.");
  });

  it("explains a locked row on tap instead of opening it", async () => {
    const user = userEvent.setup();
    render(<Contents tree={MIDWAY} />);
    const row = screen.getByRole("button", { name: "Heretic and filibuster, chapter 4, locked" });
    expect(row).toHaveAttribute("aria-expanded", "false");
    await user.click(row);
    expect(row).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByText("This opens once you have read the chapter before it.")).toBeInTheDocument();
    await user.click(row);
    expect(screen.queryByText(/This opens once/)).toBeNull();
  });

  it("says a part is still being written instead of listing its stubs", () => {
    render(<Contents tree={MIDWAY} />);
    expect(screen.queryByText(/In the wood/)).toBeNull();
    const part = screen.getByRole("region", { name: "Part two: The fiesta" });
    expect(within(part).getByText("Still being written")).toBeInTheDocument();
    expect(within(part).queryByRole("list")).toBeNull();
  });

  it("says more chapters are coming once every written lesson is read", () => {
    const { rerender } = render(<Contents tree={MIDWAY} />);
    expect(screen.queryByText(/every chapter so far/)).toBeNull();
    rerender(<Contents tree={book(["done", "done", "done"])} />);
    expect(screen.getByText("You have read every chapter so far.")).toBeInTheDocument();
    expect(screen.getByText(/More are being written/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /current$/ })).toBeNull();
  });
});
