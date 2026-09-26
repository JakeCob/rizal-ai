/**
 * Behaviors (plan 013 D, D40): where the symbols sit.
 * - a sampaguita divider under the tree header (below the red stripe, above
 *   the first unit banner)
 * - a divider under the vignette only on its final beat (the story's end),
 *   never mid-story, never in the exercises
 * - the badge leads the first line of a two-line title (top-aligned)
 * - a divider above the passage card on Lesson complete
 * - the barong and baro't saya pair beside "Lesson complete", not on
 *   "Out of hearts"
 * - every unit banner and every unit nav entry carries its badge before the
 *   title, with the unit's figure
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Runner } from "@/components/runner/Runner";
import { SkillTree } from "@/components/tree/SkillTree";
import { UnitNav } from "@/components/tree/UnitNav";
import { createMockClient, type ApiClient } from "@/lib/api/client";
import { MOCK_LESSON, MOCK_TREE, MOCK_USER } from "@/lib/api/fixtures";
import { MOCK_REFLECTION, mockComplete } from "@/lib/api/fixtures.reflection";
import type { LessonOut, Tree } from "@/lib/types.generated";

const mock = createMockClient(0);
vi.mock("@/lib/api", () => ({ getApiClient: () => mock }));

function withQuery(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

const dividers = (root: ParentNode) => root.querySelectorAll('[data-motif="divider"]');
const follows = (a: Element, b: Element) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

describe("the tree", () => {
  it("puts a divider under the header, above the first unit banner", async () => {
    const { default: TreePage } = await import("@/app/page");
    const { container } = withQuery(<TreePage />);
    const banner = await screen.findByRole("heading", { level: 2, name: MOCK_TREE.units[0].title });
    const header = container.querySelector("header")!;
    const all = dividers(container);
    expect(all).toHaveLength(1);
    expect(header.nextElementSibling).toBe(all[0]);
    expect(follows(all[0], banner)).toBe(true);
  });

  const FOUR: Tree = {
    ...MOCK_TREE,
    units: [1, 2, 3, 4].map((n) => ({ ...MOCK_TREE.units[0], id: `u${n}`, order_index: n, title: `Unit title ${n}` })),
  };
  const FIGURE = { 1: "sun", 2: "blossom", 3: "barong", 4: "sun" } as const;

  it("puts each unit's badge before its banner title", () => {
    render(<SkillTree tree={FOUR} />);
    for (const n of [1, 2, 3, 4] as const) {
      const title = screen.getByRole("heading", { level: 2, name: `Unit title ${n}` });
      const badge = title.closest("header")!.querySelector('[data-motif="unit-badge"]')!;
      expect(badge).toHaveAttribute("data-unit", String(n));
      expect(badge).toHaveAttribute("data-figure", FIGURE[n]);
      expect(follows(badge, title)).toBe(true);
      expect(badge.parentElement).toHaveClass("items-start");
      expect(badge).toHaveClass("mt-1");
    }
  });

  it("puts each unit's badge before its nav title", () => {
    render(<UnitNav units={FOUR.units} />);
    const nav = screen.getByRole("navigation", { name: "Units" });
    for (const n of [1, 2, 3, 4] as const) {
      const title = within(nav).getByText(`Unit title ${n}`);
      const badge = title.closest("a")!.querySelector('[data-motif="unit-badge"]')!;
      expect(badge).toHaveAttribute("data-figure", FIGURE[n]);
      expect(follows(badge, title)).toBe(true);
      expect(badge.parentElement).toHaveClass("items-start");
      expect(badge).toHaveClass("mt-0.5");
    }
    // The badge is decoration: the link's name is still the unit.
    expect(within(nav).getAllByRole("link")[0]).toHaveAccessibleName(/Unit title 1/);
  });
});

describe("the runner", () => {
  const SHORT: LessonOut = { ...MOCK_LESSON, exercises: [MOCK_LESSON.exercises[0]] };
  const api = (): ApiClient => ({
    getTree: vi.fn(async () => MOCK_TREE),
    getLesson: vi.fn(async () => SHORT),
    getMe: vi.fn(async () => MOCK_USER),
    getReflection: vi.fn(async () => MOCK_REFLECTION),
    postAttempt: vi.fn(async (body) => ({ correct: body.correct, hearts: body.correct ? 5 : 0 })),
    completeLesson: vi.fn(async (id: string) => mockComplete(id, [{ exerciseId: SHORT.exercises[0].id, correct: true }])),
    getReviewDue: vi.fn(async () => ({ items: [] })),
    postReviewAnswer: vi.fn(),
  });

  it("closes the story with the garland on its final beat, and only there", async () => {
    const user = userEvent.setup();
    const { container } = withQuery(<Runner lesson={SHORT} hearts={5} api={api()} />);
    const cont = () => user.click(screen.getByRole("button", { name: /continue/i }));
    // Beats 1 and 2 (the next Continue starts ex1): mid-story, no garland.
    expect(dividers(container)).toHaveLength(0);
    await cont();
    expect(dividers(container)).toHaveLength(0);
    await cont();
    expect(dividers(container)).toHaveLength(0);
    const bank = screen.getByRole("group", { name: /word bank/i });
    for (const t of ["Marami", "ang", "bisita", "ngayong", "gabi"]) await user.click(within(bank).getByRole("button", { name: t }));
    await user.click(screen.getByRole("button", { name: /^check$/i }));
    await cont();
    // Beat 3, with beat 4 still to come: no garland.
    expect(dividers(container)).toHaveLength(0);
    await cont();
    // Beat 4 is the last: the garland closes the story, under it.
    const story = container.querySelector('ol[aria-label="Story"]')!;
    expect(dividers(container)).toHaveLength(1);
    expect(follows(story, dividers(container)[0])).toBe(true);
    await cont();
    // Lesson complete: one divider, right above the passage card, and the pair.
    const title = await screen.findByRole("heading", { name: "Lesson complete" });
    const passage = await screen.findByRole("heading", { name: "The passage" });
    const all = dividers(container);
    expect(all).toHaveLength(1);
    expect(follows(all[0], passage)).toBe(true);
    expect(follows(title, all[0])).toBe(true);
    const pair = container.querySelector('[data-motif="barong-pair"]');
    expect(pair).not.toBeNull();
    expect(pair?.parentElement).toBe(title.parentElement);
  });

  it("leaves the pair and the divider off Out of hearts", async () => {
    const user = userEvent.setup();
    const { container } = withQuery(<Runner lesson={SHORT} hearts={1} api={api()} />);
    const cont = () => user.click(screen.getByRole("button", { name: /continue/i }));
    await cont();
    await cont();
    const bank = screen.getByRole("group", { name: /word bank/i });
    await user.click(within(bank).getByRole("button", { name: "gabi" }));
    await user.click(screen.getByRole("button", { name: /^check$/i }));
    await cont();
    await screen.findByRole("heading", { name: "Out of hearts" });
    expect(container.querySelector('[data-motif="barong-pair"]')).toBeNull();
    expect(dividers(container)).toHaveLength(0);
  });
});
