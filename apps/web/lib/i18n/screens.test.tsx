/**
 * Behaviors (plan 014 F, SPEC.md 6.1.1): every screen in Tagalog.
 * - no English interface text is left on home, in a lesson, at the end of
 *   its story (plan 019), on its end, or in practice, neither shown nor in a
 *   name a screen reader reads
 * - every one of those screens has the picker
 * - a story line's English is hidden, and its word glosses still open
 * - an exercise's English sentence stays, since it is what is practiced
 * - the feedback sheet follows a switch made in the middle of a lesson
 * - plan 015 (behavior 37): home says that the voices are AI-generated, in
 *   English on a first visit and in Tagalog once it is picked, as plain words
 *   directly above the feedback link
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";
import { Runner } from "@/components/runner/Runner";
import { createMockClient } from "@/lib/api/client";
import { MOCK_LESSON } from "@/lib/api/fixtures";
import type { LessonOut } from "@/lib/types.generated";
import { en } from "./en";
import { setLang } from "./index";
import { tl } from "./tl";

let mock = createMockClient(0);
vi.mock("@/lib/api", () => ({ getApiClient: () => mock }));

const SHORT: LessonOut = { ...MOCK_LESSON, exercises: [MOCK_LESSON.exercises[0]] };

function withQuery(ui: React.ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

/** Each run of interface text on screen, and each accessible name. */
function texts(): string[] {
  const out: string[] = [];
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) out.push(walker.currentNode.textContent!.trim());
  for (const el of document.body.querySelectorAll("[aria-label]")) out.push(el.getAttribute("aria-label")!);
  return out.filter(Boolean);
}

const ENGLISH = (Object.keys(en) as (keyof typeof en)[])
  .filter((k) => typeof en[k] === "string" && en[k] !== tl[k])
  .map((k) => en[k] as string);

function expectTagalogScreen() {
  const seen = texts();
  for (const text of ENGLISH) expect(seen, text).not.toContain(text);
  expect(seen.filter((t) => /\b(of|chapters?|minutes?|days?|review|line)\b/i.test(t) && !/^[A-Z][^.]*\.$/.test(t))).toEqual([]);
  expect(screen.getByRole("button", { name: "Wika: Tagalog" })).toBeInTheDocument();
}

beforeEach(() => {
  localStorage.clear();
  setLang("tl");
  mock = createMockClient(0);
});

it("home", async () => {
  const { default: TreePage } = await import("@/app/chapters/page");
  withQuery(<TreePage />);
  expect(await screen.findByRole("heading", { level: 3, name: "Unang bahagi: Ang pagbabalik ni Ibarra" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Pansamantala: ang hapunan kina Kapitan Tiago, kabanata 1, kasalukuyan" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Simulan ang pagbasa" })).toBeInTheDocument();
  expectTagalogScreen();
});

it("home says the voices are AI-generated, in English first and in Tagalog once it is picked", async () => {
  const ENGLISH_NOTE = "The voices here are AI-generated, not recordings of real people.";
  const TAGALOG_NOTE = "Gawa ng AI ang mga boses dito, hindi boses ng totoong tao.";
  // No language stored, and <html lang> as the server sends it.
  localStorage.clear();
  document.documentElement.lang = "en";
  const { default: TreePage } = await import("@/app/chapters/page");
  withQuery(<TreePage />);
  await screen.findByRole("link", { name: "Start reading" });

  const note = screen.getByText(ENGLISH_NOTE);
  const feedback = screen.getByRole("link", { name: "Send feedback (opens in a new tab)" });
  // Plain words, not a control, directly above the feedback link.
  expect(note.tagName).toBe("P");
  expect(note.parentElement?.tagName).toBe("MAIN");
  expect(note.nextElementSibling).toBe(feedback);
  // The note takes the free space above it, so on a short page the note and
  // the link stay together at the bottom.
  expect(note).toHaveClass("mt-auto");
  expect(feedback).not.toHaveClass("mt-auto");

  act(() => setLang("tl"));
  expect(screen.getByText(TAGALOG_NOTE)).toBeInTheDocument();
  expect(screen.queryByText(ENGLISH_NOTE)).toBeNull();
});

it("a lesson, from the story to the end", async () => {
  const user = userEvent.setup();
  withQuery(<Runner lesson={SHORT} api={mock} />);
  const go = (name: string) => user.click(screen.getByRole("button", { name }));

  expect(screen.queryByText(MOCK_LESSON.vignette[0].en)).toBeNull();
  await user.click(screen.getByRole("button", { name: "hapunan" }));
  expect(await screen.findByRole("dialog")).toHaveTextContent("dinner");
  expect(screen.getByRole("dialog")).toHaveTextContent("pangngalan");
  await user.keyboard("{Escape}");
  expectTagalogScreen();

  for (let i = 0; i < SHORT.vignette.length; i++) await go("Magpatuloy");
  expect(screen.getByRole("heading", { level: 1, name: "Nabasa mo na ang kabanatang ito." })).toBeInTheDocument();
  expect(await screen.findByText("Espanyol (orihinal ni Rizal, 1887)")).toBeInTheDocument();
  expectTagalogScreen();
  await go("Sagutan ang pagsusulit (1 tanong)");
  expect(screen.getByText("There are many guests tonight.")).toHaveAttribute("lang", "en");
  expectTagalogScreen();
  await user.click(within(screen.getByRole("group", { name: "Mga salita" })).getByRole("button", { name: "gabi" }));
  await go("Suriin");
  expect(screen.getByRole("status")).toHaveTextContent("Hindi pa tama");
  expectTagalogScreen();
  act(() => setLang("en"));
  expect(screen.getByRole("status")).toHaveTextContent("Not quite");
  act(() => setLang("tl"));

  await go("Magpatuloy");
  expect(screen.getByRole("heading", { name: "Tapos na ang aralin" })).toBeInTheDocument();
  expect(await screen.findByText("Espanyol (orihinal ni Rizal, 1887)")).toBeInTheDocument();
  expectTagalogScreen();
});

it("practice, with nothing due and with a review", async () => {
  const { default: PracticePage } = await import("@/app/practice/page");
  const empty = withQuery(<PracticePage />);
  expect(await screen.findByRole("heading", { name: "Wala pang babalikan ngayon" })).toBeInTheDocument();
  expectTagalogScreen();
  empty.unmount();

  const first = MOCK_LESSON.exercises[0];
  mock = { ...mock, getReviewDue: async () => ({ items: [{ due_at: "2026-12-24T00:00:00Z", exercise: first }] as never }) };
  withQuery(<PracticePage />);
  expect(await screen.findByText("Balik-aral 1 sa 1")).toBeInTheDocument();
  expectTagalogScreen();
});
