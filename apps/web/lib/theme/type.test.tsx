/**
 * Behaviors (plan 013, D40): old-book type.
 * - the book face (font-serif, Old Standard TT) sets the end-screen titles,
 *   the vignette's Tagalog lines, the passage card's three texts, the
 *   reflection text, and the "Up next" lesson name
 * - the script face (font-script, Allura since plan 013 G: its capital I has
 *   bars and reads as an I, where Pinyon Script's read as a J) sets only the "RizalAI"
 *   wordmark, the banner unit titles and the "In Rizal's voice" header
 * - the vignette speaker names and the unit nav titles are the book face in
 *   italic, not the script (its capital I reads as a J: "Jsabel", plan 013 C2)
 * - the banner's "Unit N" label is at full opacity (dark AA margin, C2)
 * - no button, option, tile or vignette line is in the script
 * - the drop cap sits on the first beat's Tagalog line only
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ReflectionCard } from "@/components/card/ReflectionCard";
import { Runner } from "@/components/runner/Runner";
import { VignettePlayer } from "@/components/runner/VignettePlayer";
import { NextLessonCard } from "@/components/tree/NextLessonCard";
import { SkillTree } from "@/components/tree/SkillTree";
import { UnitNav } from "@/components/tree/UnitNav";
import { createMockClient, type ApiClient } from "@/lib/api/client";
import { MOCK_LESSON, MOCK_TREE, MOCK_USER } from "@/lib/api/fixtures";
import { MOCK_REFLECTION, mockComplete } from "@/lib/api/fixtures.reflection";
import type { LessonOut } from "@/lib/types.generated";

const mock = createMockClient(0);
vi.mock("@/lib/api", () => ({ getApiClient: () => mock }));

function withQuery(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

/** No element in the script face may be, or sit inside, a button, an option, a tab (tiles are buttons) or a vignette line. The unit nav title is script inside its link, which is allowed. */
function expectNoScriptOnControls(root: HTMLElement) {
  for (const el of root.querySelectorAll(".font-script")) {
    expect(el.closest('button, [role="radio"], [role="tab"], ol[aria-label="Story"] p[lang]'), el.outerHTML).toBeNull();
  }
}

describe("the script face", () => {
  it("sets the wordmark and the banner unit title, not the nav title (book italic)", async () => {
    const { default: TreePage } = await import("@/app/page");
    const { container } = withQuery(<TreePage />);
    expect(screen.getByRole("heading", { name: "RizalAI" })).toHaveClass("font-script");
    const unit = MOCK_TREE.units[0];
    const banner = await screen.findByRole("heading", { name: unit.title });
    expect(banner).toHaveClass("font-script");
    const label = banner.closest("header")?.querySelector("p");
    expect(label).toHaveTextContent(`Unit ${unit.order_index}`);
    expect(label?.className).not.toMatch(/opacity-/);
    const nav = screen.getByRole("navigation", { name: "Units" });
    const navTitle = within(nav).getByText(unit.title);
    expect(navTitle).not.toHaveClass("font-script");
    expect(navTitle).toHaveClass("font-serif", "italic");
    expectNoScriptOnControls(container);
  });

  it("sets the vignette speaker names in the book italic, never the script, and never a vignette line", () => {
    const { container } = render(<VignettePlayer beats={MOCK_LESSON.vignette} revealed={1} vocab={MOCK_LESSON.target_vocab} />);
    const speaker = screen.getByText("Tiya Isabel");
    expect(speaker).not.toHaveClass("font-script");
    expect(speaker).toHaveClass("font-serif", "italic");
    expect(speaker).not.toHaveClass("uppercase");
    for (const line of container.querySelectorAll('p[lang="tl"]')) expect(line).not.toHaveClass("font-script");
    expectNoScriptOnControls(container);
  });

  it("sets the In Rizal's voice header, and not the tabs", () => {
    const { container } = render(<ReflectionCard data={MOCK_REFLECTION} />);
    expect(screen.getByRole("heading", { name: "In Rizal's voice" })).toHaveClass("font-script");
    expectNoScriptOnControls(container);
  });
});

describe("the book face", () => {
  it("sets the vignette's Tagalog lines, and the drop cap sits on the first only", () => {
    const { container } = render(<VignettePlayer beats={MOCK_LESSON.vignette} revealed={2} vocab={MOCK_LESSON.target_vocab} />);
    const lines = [...container.querySelectorAll('ol[aria-label="Story"] p[lang="tl"]')];
    expect(lines).toHaveLength(3);
    for (const line of lines) expect(line).toHaveClass("font-serif");
    expect(lines[0]).toHaveClass("drop-cap");
    expect(lines[1]).not.toHaveClass("drop-cap");
    expect(lines[2]).not.toHaveClass("drop-cap");
    for (const gloss of container.querySelectorAll('ol[aria-label="Story"] p[lang="en"]')) expect(gloss).not.toHaveClass("font-serif");
  });

  it("sets the passage card's three texts and the reflection text", async () => {
    const user = userEvent.setup();
    const { container } = render(<ReflectionCard data={MOCK_REFLECTION} />);
    for (const trigger of screen.getAllByRole("button", { name: /Spanish|Tagalog|English/ })) await user.click(trigger);
    const passages = container.querySelectorAll("[data-passage-id]:not(mark)");
    expect(passages.length).toBeGreaterThanOrEqual(3);
    for (const p of passages) expect(p).toHaveClass("font-serif");
    const reflection = screen.getByRole("region", { name: "In Rizal's voice" }).querySelector("p[lang]");
    expect(reflection).toHaveClass("font-serif");
  });

  it("sets the Up next lesson name", () => {
    const unit = MOCK_TREE.units[0];
    render(<NextLessonCard next={{ unit, lesson: unit.lessons[0] }} />);
    expect(screen.getByText(unit.lessons[0].title)).toHaveClass("font-serif");
  });

  it("sets the unit nav and banner unit labels in neither face (they stay small sans labels)", () => {
    render(<UnitNav units={MOCK_TREE.units} />);
    const label = screen.getByText(`Unit ${MOCK_TREE.units[0].order_index}`);
    expect(label).not.toHaveClass("font-script");
    render(<SkillTree tree={MOCK_TREE} />);
  });
});

describe("the end-screen titles", () => {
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

  async function play(hearts: number, tokens: string[]) {
    const user = userEvent.setup();
    const view = withQuery(<Runner lesson={SHORT} hearts={hearts} api={api()} />);
    const cont = () => user.click(screen.getByRole("button", { name: /continue/i }));
    await cont();
    await cont();
    const bank = screen.getByRole("group", { name: /word bank/i });
    for (const t of tokens) await user.click(within(bank).getByRole("button", { name: t }));
    await user.click(screen.getByRole("button", { name: /^check$/i }));
    await cont();
    return { user, view, cont };
  }

  it("sets Lesson complete in the book face", async () => {
    const { cont, view } = await play(5, ["Marami", "ang", "bisita", "ngayong", "gabi"]);
    await cont();
    await cont();
    expect(await screen.findByRole("heading", { name: "Lesson complete" })).toHaveClass("font-serif");
    expectNoScriptOnControls(view.container);
  });

  it("sets Out of hearts in the book face", async () => {
    await play(1, ["gabi"]);
    expect(await screen.findByRole("heading", { name: "Out of hearts" })).toHaveClass("font-serif");
  });
});

describe("the script face itself", () => {
  it("is Allura on --font-script, and Pinyon Script is gone", () => {
    const layout = readFileSync(path.join(__dirname, "../../app/layout.tsx"), "utf8");
    expect(layout).toMatch(/import \{[^}]*\bAllura\b[^}]*\} from "next\/font\/google"/);
    expect(layout).toMatch(/Allura\(\{[^}]*variable: "--font-script"/);
    expect(layout).not.toMatch(/Pinyon_Script/);
  });
});
