/**
 * Behaviors (plan 023, D50): the chat's round button, page by page.
 * - 5: /works, /life, /quiz and /contact each have one, after the page's content and before the foot menu
 * - 7: the Talk page has none: the chat is in the page there (app/talk/page.test.tsx)
 * - 6: the front page marks its first screen's start button, and the round button stays away while
 *   that button is on screen; the life page's start button, at its end, is not marked
 * - 5: the contents page has one. Under 1024px it is in the contents column, right before the start
 *   bar, sticking as high as the bar is tall, and it waits for the contents so that it does not
 *   jump when the bar comes; with no bar (every chapter read) it sticks at the foot of the screen.
 *   From 1024px, where there is no bar, it is before the foot menu as on every other page
 * - 1: with the chat off none of these pages holds anything of the chat
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TalkHost } from "@/components/talk/TalkHost";
import { ON_READING_BAR } from "@/components/tree/ReadingBar";
import { MOCK_LESSON, MOCK_TREE } from "@/lib/api/fixtures";
import { setLang } from "@/lib/i18n";
import { TALK_KEY, resetTalk } from "@/lib/talk/switch";
import type { Tree } from "@/lib/types.generated";
import ChaptersPage from "./chapters/page";
import ContactPage from "./contact/page";
import LifePage from "./life/page";
import HomePage from "./page";
import QuizPage from "./quiz/page";
import TalkPage from "./talk/page";
import WorksPage from "./works/page";

const api = vi.hoisted(() => ({ getTree: vi.fn(), getLesson: vi.fn(), getReviewDue: vi.fn() }));
vi.mock("@/lib/api", () => ({ getApiClient: () => api }));
vi.mock("@/lib/audio/player", () => ({ play: vi.fn(), stop: vi.fn(), playing: () => null, subscribe: () => () => undefined }));
const nav = vi.hoisted(() => ({ pathname: "/" as string | null }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

const PAGES = {
  "/": HomePage,
  "/works": WorksPage,
  "/life": LifePage,
  "/quiz": QuizPage,
  "/contact": ContactPage,
  "/talk": TalkPage,
  "/chapters": ChaptersPage,
} as const;

function open(path: keyof typeof PAGES) {
  const Page = PAGES[path];
  nav.pathname = path;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <TalkHost>
        <Page />
      </TalkHost>
    </QueryClientProvider>,
  );
}

/** The chat on. The host around the page then fetches the window, and the page shows its button once that has arrived. */
function chatOn() {
  localStorage.setItem(TALK_KEY, "on");
  resetTalk();
}

/** A screen of a given width for matchMedia. Queries without a size (the theme, reduced motion) do not match. */
function stubWidth(width: number) {
  vi.stubGlobal("matchMedia", (query: string) => {
    const clauses = [...query.matchAll(/\((min|max)-width:\s*([\d.]+)(px|rem)\)/g)];
    const matches = clauses.length > 0 && clauses.every(([, bound, n, unit]) => (bound === "min" ? width >= Number(n) * (unit === "rem" ? 16 : 1) : width <= Number(n) * (unit === "rem" ? 16 : 1)));
    return { matches, media: query, addEventListener: () => undefined, removeEventListener: () => undefined };
  });
}

/** Every observer made, with what it watches, so a test can say "this element left the screen". */
type Seen = (entries: { isIntersecting: boolean }[]) => void;
const observers: { seen: Seen; watched: Element[] }[] = [];
function stubObserver() {
  observers.length = 0;
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      private self: { seen: Seen; watched: Element[] };
      constructor(seen: Seen) {
        this.self = { seen, watched: [] };
        observers.push(this.self);
      }
      observe(el: Element) {
        this.self.watched.push(el);
      }
      unobserve() {}
      disconnect() {}
    },
  );
}
function onScreen(el: Element, isIntersecting: boolean) {
  const watching = observers.filter((o) => o.watched.includes(el) && el.hasAttribute("data-talk-waits"));
  act(() => watching.forEach((o) => o.seen([{ isIntersecting }])));
  return watching.length;
}

const roundButton = () => screen.queryByRole("button", { name: "Talk to Piso" });
const after = (a: Element, b: Element) => Boolean(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
const holder = () => document.querySelector('[data-talk="holder"]')!;
const AT_THE_FOOT = "bottom-[max(0px,calc(env(safe-area-inset-bottom)-1rem))]";

function allRead(): Tree {
  const tree = structuredClone(MOCK_TREE);
  for (const unit of tree.units) for (const lesson of unit.lessons) if (lesson.status === "active") lesson.status = "done";
  return tree;
}

beforeEach(() => {
  localStorage.clear();
  setLang("en");
  resetTalk();
  api.getTree.mockReset().mockResolvedValue(MOCK_TREE);
  api.getLesson.mockReset().mockResolvedValue(MOCK_LESSON);
  api.getReviewDue.mockReset().mockResolvedValue({ items: [] });
});
afterEach(() => {
  localStorage.clear();
  act(() => resetTalk());
  vi.unstubAllGlobals();
});

describe("with the chat off", () => {
  // Off is a choice since plan 027: a device that opened an address with ?talk=off.
  beforeEach(() => {
    localStorage.setItem(TALK_KEY, "off");
    resetTalk();
  });

  it.each(Object.keys(PAGES) as (keyof typeof PAGES)[])("%s holds nothing of the chat", async (path) => {
    open(path);
    await screen.findByRole("navigation", { name: "Site menu" });
    await act(async () => {
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(document.querySelector("[data-talk], #talk-button, [role=dialog]")).toBeNull();
    expect(roundButton()).toBeNull();
  });
});

describe("a visitor who never opened a link with talk in it (plan 027, D53)", () => {
  it("gets the round button on a page of the menu, with nothing stored", async () => {
    open("/life");
    expect(await screen.findByRole("button", { name: "Talk to Piso" })).toBeInTheDocument();
    expect(document.querySelectorAll("#talk-button")).toHaveLength(1);
    expect(localStorage.getItem(TALK_KEY)).toBeNull();
  });
});

describe("with the chat on, the pages of the menu", () => {
  it.each(["/works", "/life", "/quiz", "/contact"] as const)("%s has one round button, after its content and before its foot menu", async (path) => {
    chatOn();
    open(path);
    const button = await screen.findByRole("button", { name: "Talk to Piso" });
    expect(document.querySelectorAll("#talk-button")).toHaveLength(1);
    const main = screen.getByRole("main");
    expect(main).not.toContainElement(button);
    expect(after(main, button)).toBe(true);
    expect(after(button, screen.getByRole("navigation", { name: "Site menu" }))).toBe(true);
    expect(holder().nextElementSibling).toBe(screen.getByRole("contentinfo"));
    expect(holder()).toHaveClass(AT_THE_FOOT);
  });

  it("the Talk page has none: the chat is in the page there", async () => {
    chatOn();
    open("/talk");
    await act(async () => {
      await import("@/components/talk/TalkButton");
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(await screen.findByRole("log", { name: "Conversation" })).toBeInTheDocument();
    expect(roundButton()).toBeNull();
    expect(document.querySelector("[data-talk]")).toBeNull();
    expect(screen.queryByText("Coming later")).toBeNull();
  });
});

describe("with the chat on, the front page", () => {
  it("keeps the round button away while its first screen's start button is on screen", async () => {
    stubObserver();
    chatOn();
    open("/");
    const start = await screen.findByRole("link", { name: "Start reading" });
    expect(start).toHaveAttribute("data-talk-waits");
    await waitFor(() => expect(document.querySelector('[data-talk="strip"]')).toBeInTheDocument());
    expect(roundButton()).toBeNull();
    expect(onScreen(start, true)).toBe(1);
    expect(roundButton()).toBeNull();
    onScreen(start, false);
    const button = roundButton()!;
    expect(button).toBeInTheDocument();
    expect(after(screen.getByRole("main"), button)).toBe(true);
    expect(after(button, screen.getByRole("navigation", { name: "Site menu" }))).toBe(true);
    onScreen(start, true);
    expect(roundButton()).toBeNull();
  });

  it("is the only page that does: the life page's start button, at its end, is not marked", async () => {
    stubObserver();
    chatOn();
    open("/life");
    expect(await screen.findByRole("button", { name: "Talk to Piso" })).toBeInTheDocument();
    for (const link of screen.getAllByRole("link", { name: "Start reading" })) expect(link).not.toHaveAttribute("data-talk-waits");
  });
});

describe("with the chat on, the contents page", () => {
  it("under 1024px: one button in the contents column, right before the start bar and as high as the bar", async () => {
    stubWidth(900);
    chatOn();
    open("/chapters");
    const button = await screen.findByRole("button", { name: "Talk to Piso" });
    expect(document.querySelectorAll("#talk-button")).toHaveLength(1);
    const main = screen.getByRole("main");
    expect(main).toContainElement(button);
    const start = within(main).getByRole("link", { name: "Start reading" });
    // The strip, the holder, then the bar: the holder rests on the bar's top edge.
    expect(holder().nextElementSibling).toBe(start.parentElement);
    expect(holder()).toHaveClass(ON_READING_BAR);
    expect(holder()).not.toHaveClass(AT_THE_FOOT);
    expect(after(screen.getByRole("link", { name: /feedback/i }), button)).toBe(true);
  });

  it("under 1024px: waits for the contents, so it does not jump when the bar comes", async () => {
    stubWidth(900);
    chatOn();
    let arrive: (tree: Tree) => void = () => undefined;
    api.getTree.mockReturnValue(new Promise<Tree>((resolve) => (arrive = resolve)));
    open("/chapters");
    await act(async () => {
      await import("@/components/talk/TalkButton");
      await new Promise((done) => setTimeout(done, 20));
    });
    expect(roundButton()).toBeNull();
    expect(document.querySelector("[data-talk]")).toBeNull();
    await act(async () => arrive(MOCK_TREE));
    expect(await screen.findByRole("button", { name: "Talk to Piso" })).toBeInTheDocument();
    expect(holder()).toHaveClass(ON_READING_BAR);
  });

  it("under 1024px with every chapter read: no bar, so it sticks at the foot of the screen", async () => {
    stubWidth(900);
    chatOn();
    api.getTree.mockResolvedValue(allRead());
    open("/chapters");
    const button = await screen.findByRole("button", { name: "Talk to Piso" });
    expect(screen.getByRole("main")).toContainElement(button);
    expect(screen.queryByRole("link", { name: /Start reading|Continue reading/ })).toBeNull();
    expect(holder()).toHaveClass(AT_THE_FOOT);
    expect(holder()).not.toHaveClass(ON_READING_BAR);
  });

  it("under 1024px when the contents fail to load: still one button, at the foot of the screen", async () => {
    stubWidth(900);
    chatOn();
    api.getTree.mockRejectedValue(new Error("down"));
    open("/chapters");
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(await screen.findByRole("button", { name: "Talk to Piso" })).toBeInTheDocument();
    expect(holder()).toHaveClass(AT_THE_FOOT);
  });

  it("from 1024px: one button, outside the columns, before the foot menu as on every other page", async () => {
    stubWidth(1280);
    chatOn();
    open("/chapters");
    const button = await screen.findByRole("button", { name: "Talk to Piso" });
    await screen.findAllByText("0 of 1 chapters read");
    expect(document.querySelectorAll("#talk-button")).toHaveLength(1);
    expect(document.querySelectorAll('[data-talk="strip"]')).toHaveLength(1);
    expect(screen.getByRole("main")).not.toContainElement(button);
    expect(holder().nextElementSibling).toBe(screen.getByRole("contentinfo"));
    expect(holder()).toHaveClass(AT_THE_FOOT);
    expect(document.querySelector('[data-talk="strip"]')).toHaveClass("bg-desk", "mt-auto");
  });
});
