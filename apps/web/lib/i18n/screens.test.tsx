/**
 * Behaviors (plan 014 F, SPEC.md 6.1.1): every screen in Tagalog.
 * - no English interface text is left on home, in a lesson, on its end, or in
 *   practice, neither shown nor in a name a screen reader reads
 * - every one of those screens has the picker
 * - a story line's English is hidden, and its word glosses still open
 * - an exercise's English sentence stays, since it is what is practiced
 * - the feedback sheet follows a switch made in the middle of a lesson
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
  const { default: TreePage } = await import("@/app/page");
  withQuery(<TreePage />);
  expect(await screen.findByRole("heading", { level: 3, name: "Unang bahagi: Ang pagbabalik ni Ibarra" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Pansamantala: ang hapunan kina Kapitan Tiago, kabanata 1, kasalukuyan" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Simulan ang pagbasa" })).toBeInTheDocument();
  expectTagalogScreen();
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

  await go("Magpatuloy");
  await go("Magpatuloy");
  expect(screen.getByText("There are many guests tonight.")).toHaveAttribute("lang", "en");
  expectTagalogScreen();
  await user.click(within(screen.getByRole("group", { name: "Mga salita" })).getByRole("button", { name: "gabi" }));
  await go("Suriin");
  expect(screen.getByRole("status")).toHaveTextContent("Hindi pa tama");
  expectTagalogScreen();
  act(() => setLang("en"));
  expect(screen.getByRole("status")).toHaveTextContent("Not quite");
  act(() => setLang("tl"));

  for (let i = 0; i < 10 && !screen.queryByRole("heading", { name: "Tapos na ang aralin" }); i++) await go("Magpatuloy");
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
