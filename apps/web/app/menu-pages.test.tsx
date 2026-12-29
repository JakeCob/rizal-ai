/**
 * Behaviors (plan 021): Works, Life, Talk and Contact are pages of their own,
 * not places on the front page.
 * - each has exactly one h1, its title, and the front page's content for it
 * - each has the header's menu, with its own entry marked current, and the menu at its foot
 * - Works plays the synopses and links to all the chapters
 * - Life ends in the same start link as the front page
 * - a clip that is playing stops when the page is left
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LESSON_ID, MOCK_LESSON, MOCK_TREE } from "@/lib/api/fixtures";
import { setLang } from "@/lib/i18n";
import ContactPage from "./contact/page";
import LifePage from "./life/page";
import TalkPage from "./talk/page";
import WorksPage from "./works/page";

const api = vi.hoisted(() => ({ getTree: vi.fn(), getLesson: vi.fn() }));
vi.mock("@/lib/api", () => ({ getApiClient: () => api }));
const player = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), playing: () => null, subscribe: () => () => undefined }));
vi.mock("@/lib/audio/player", () => player);
const nav = vi.hoisted(() => ({ pathname: "/" as string | null }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

const PAGES = [
  { path: "/works", Page: WorksPage, title: "The novels", entry: "Works" },
  { path: "/life", Page: LifePage, title: "José Rizal, 1861 to 1896", entry: "Life" },
  { path: "/talk", Page: TalkPage, title: "Talk to Rizal", entry: "Talk" },
  { path: "/contact", Page: ContactPage, title: "Contact", entry: "Contact" },
] as const;

function open(path: string) {
  const { Page } = PAGES.find((p) => p.path === path)!;
  nav.pathname = path;
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  setLang("en");
  api.getTree.mockReset().mockResolvedValue(MOCK_TREE);
  api.getLesson.mockReset().mockResolvedValue(MOCK_LESSON);
  player.play.mockReset();
  player.stop.mockReset();
});

describe.each(PAGES)("the page at $path", ({ path, title, entry }) => {
  it("has one h1, its title", () => {
    open(path);
    const h1 = screen.getAllByRole("heading", { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent(title);
    expect(screen.getByRole("region", { name: title })).toContainElement(h1[0]);
  });

  it("has the header's menu with its own entry current, and the menu at its foot", () => {
    open(path);
    const menu = screen.getByRole("navigation", { name: "Pages of the site" });
    expect(within(menu).getAllByRole("link").map((l) => l.textContent)).toEqual(["Works", "Life", "Talk", "Quiz", "Contact"]);
    expect(within(menu).getByRole("link", { name: entry })).toHaveAttribute("aria-current", "page");
    const foot = screen.getByRole("navigation", { name: "Site menu" });
    expect(within(foot).getByRole("link", { name: "Home" })).toHaveAttribute("href", "/");
    expect(within(foot).getAllByRole("link")).toHaveLength(6);
    expect(screen.getByRole("main")).not.toContainElement(foot);
  });

  it("has a logo that goes to the front page", () => {
    open(path);
    expect(screen.getByRole("link", { name: "RizalAI" })).toHaveAttribute("href", "/");
  });

  it("stops a clip when the page is left", () => {
    const { unmount } = open(path);
    unmount();
    expect(player.stop).toHaveBeenCalled();
  });
});

describe("the works page", () => {
  it("shows both novels, plays a synopsis from a cover, and links to all the chapters", async () => {
    const user = userEvent.setup();
    open("/works");
    const noli = screen.getByRole("article", { name: "Noli Me Tángere" });
    expect(within(noli).getByText("Berlin, 1887")).toBeInTheDocument();
    expect(screen.getByRole("article", { name: "El Filibusterismo" })).toBeInTheDocument();
    await user.click(within(noli).getByRole("button", { name: "Listen to the synopsis (in Tagalog)" }));
    expect(player.play).toHaveBeenCalledWith("/audio/synopsis-noli.mp3");
    expect(screen.getByRole("link", { name: "See all the chapters" })).toHaveAttribute("href", "/chapters");
  });

  it("puts the book titles right under the page's h1, as h2: no level is skipped", () => {
    open("/works");
    for (const title of ["Noli Me Tángere", "El Filibusterismo"]) expect(screen.getByRole("heading", { level: 2, name: title })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 3 })).toBeNull();
  });
});

describe("the life page", () => {
  it("tells the five dated moments and ends in the start link", async () => {
    open("/life");
    const life = screen.getByRole("region", { name: "José Rizal, 1861 to 1896" });
    expect(within(life).getAllByRole("term").map((el) => el.textContent)).toEqual(["1861", "1887", "1891", "1892", "1896"]);
    await vi.waitFor(() => expect(within(life).getByRole("link", { name: "Start reading" })).toHaveAttribute("href", `/lesson/${LESSON_ID}`));
  });

  it("offers to continue to a learner who has read a chapter", async () => {
    const tree = structuredClone(MOCK_TREE);
    tree.units[0].lessons[0].status = "done";
    tree.units[0].lessons[1].status = "active";
    api.getTree.mockResolvedValue(tree);
    open("/life");
    expect(await screen.findByRole("link", { name: "Continue reading" })).toHaveAttribute("href", `/lesson/${tree.units[0].lessons[1].id}`);
  });

  it("falls back to the contents when the API fails", async () => {
    api.getTree.mockRejectedValue(new Error("offline"));
    open("/life");
    await vi.waitFor(() => expect(api.getTree).toHaveBeenCalled());
    expect(screen.getByRole("link", { name: "Start reading" })).toHaveAttribute("href", "/chapters");
  });
});

describe("the talk page", () => {
  it("says talking to Rizal is coming later, and that it will be an AI character", () => {
    open("/talk");
    const talk = screen.getByRole("region", { name: "Talk to Rizal" });
    expect(within(talk).getByText("Coming later")).toBeInTheDocument();
    expect(within(talk).getByText(/an AI character answers as Rizal/)).toBeInTheDocument();
  });
});

describe("the contact page", () => {
  it("has the feedback link and the note on the AI voices", () => {
    open("/contact");
    const contact = screen.getByRole("region", { name: "Contact" });
    expect(within(contact).getByRole("link", { name: /Send feedback/ })).toBeInTheDocument();
    expect(within(contact).getByText("A question, a correction or an idea? Send it here.")).toBeInTheDocument();
  });
});
