/**
 * Behaviors (plan 021): Works, Life, Talk and Contact are pages of their own,
 * not places on the front page.
 * - each has exactly one h1, its title, and the front page's content for it
 * - each has the header's menu, with its own entry marked current, and the menu at its foot
 * - Works plays the synopses and links to all the chapters
 * - Life is Rizal's full story in parts (family, schooling, travels, loves, writings, last days; plan 022)
 *   and ends in the same start link as the front page
 * - a clip that is playing stops when the page is left
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LESSON_ID, MOCK_LESSON, MOCK_TREE } from "@/lib/api/fixtures";
import { setLang } from "@/lib/i18n";
import { en } from "@/lib/i18n/en";
import { tl } from "@/lib/i18n/tl";
import { TALK_KEY, resetTalk } from "@/lib/talk/switch";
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
  { path: "/life", Page: LifePage, title: "Meet José Protacio Rizal Mercado y Alonso Realonda", entry: "Life" },
  { path: "/talk", Page: TalkPage, title: "Talk to Piso", entry: "Talk" },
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
  resetTalk();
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
  it("opens with his full name, the preview and a list of the page's parts", () => {
    open("/life");
    const top = screen.getByRole("region", { name: "Meet José Protacio Rizal Mercado y Alonso Realonda" });
    expect(within(top).getByText(/seventh of eleven children/)).toBeInTheDocument();
    expect(within(top).queryByRole("link", { name: "Read his full story" })).toBeNull();
    const jump = within(top).getByRole("navigation", { name: "On this page" });
    expect(within(jump).getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Family", "#family"],
      ["Schooling", "#schooling"],
      ["Travels", "#travels"],
      ["Loves", "#loves"],
      ["Writings", "#writings"],
      ["Dapitan and the last days", "#last-days"],
    ]);
    for (const id of ["family", "schooling", "travels", "loves", "writings", "last-days"]) expect(document.getElementById(id), id).not.toBeNull();
  });

  it("tells his family, with the eleven children in order and José the seventh", () => {
    open("/life");
    const family = screen.getByRole("region", { name: "Family" });
    expect(within(family).getByRole("heading", { level: 2, name: "Family" })).toBeInTheDocument();
    expect(within(family).getByText(/Francisco Mercado and Teodora Alonso/)).toBeInTheDocument();
    const children = within(within(family).getByRole("list", { name: "The eleven children, eldest first" })).getAllByRole("listitem");
    expect(children).toHaveLength(11);
    expect(children[6]).toHaveTextContent("José");
    expect(children[6]).toHaveAttribute("aria-current", "true");
  });

  it.each([
    ["en", en],
    ["tl", tl],
  ] as const)("lists the eleven children eldest first, each with its number, in %s", (lang, words) => {
    setLang(lang);
    open("/life");
    const children = within(screen.getByRole("list", { name: words.lifeSiblingsTitle })).getAllByRole("listitem");
    // The number before each name is drawn by the page, so a row's text is the two together.
    expect(children.map((li) => li.textContent)).toEqual(["1Saturnina", "2Paciano", "3Narcisa", "4Olimpia", "5Lucia", "6Maria", "7José", "8Concepcion", "9Josefa", "10Trinidad", "11Soledad"]);
    expect(children.filter((li) => li.hasAttribute("aria-current")).map((li) => li.textContent)).toEqual(["7José"]);
  });

  it("is in Tagalog for a reader who chose it: no English interface text, and each part tells its own lines", async () => {
    setLang("tl");
    open("/life");
    await screen.findByRole("link", { name: tl.startReading });
    const seen: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) seen.push(walker.currentNode.textContent!.trim());
    for (const el of document.body.querySelectorAll("[aria-label], [alt]")) seen.push(el.getAttribute("aria-label") ?? el.getAttribute("alt")!);
    const english = (Object.keys(en) as (keyof typeof en)[]).filter((k) => typeof en[k] === "string" && en[k] !== tl[k]).map((k) => en[k] as string);
    for (const text of english) expect(seen, text).not.toContain(text);
    // A part wired to another part's words would pass the check above, so each region is asked for a line of its own.
    const parts = [
      [tl.lifeFamilyTitle, tl.lifeFamily1],
      [tl.lifeSchoolTitle, tl.lifeSchool5Told],
      [tl.lifeTravelTitle, tl.lifeTravel1Told],
      [tl.lifeLovesTitle, tl.lifeLove2Told],
      [tl.lifeWorksTitle, tl.lifeWorks4],
      [tl.lifeLastTitle, tl.lifeLast3],
    ] as const;
    for (const [title, told] of parts) expect(within(screen.getByRole("region", { name: title })).getByText(told)).toBeInTheDocument();
  });

  it("gives the history entry of a jump to a part what the router needs to come back to this page", async () => {
    const user = userEvent.setup();
    // What the Next router keeps on the history entry of the page it is showing.
    const router = { __NA: true, tree: "the life page" };
    window.history.replaceState(router, "", "/life");
    try {
      open("/life");
      await user.click(within(screen.getByRole("navigation", { name: "On this page" })).getByRole("link", { name: "Writings" }));
      // The browser's own jump makes a new entry with nothing on it, and Back to such an entry from another page
      // would change the address and leave the other page on screen. The page copies the router's mark onto it.
      await waitFor(() => expect(window.history.state).toEqual(router));
      expect(window.location.hash).toBe("#writings");
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

  it("gives the entry its state when the browser makes the jump after the page's timers (Firefox up to 159), and writes nothing before the jump", async () => {
    const user = userEvent.setup();
    const router = { __NA: true, tree: "the life page" };
    window.history.replaceState(router, "", "/life");
    // Hold the jump back, as those browsers do: the click's own timers run first, on the entry being left.
    const hold = (event: Event) => event.preventDefault();
    try {
      open("/life");
      const link = within(screen.getByRole("navigation", { name: "On this page" })).getByRole("link", { name: "Writings" });
      link.addEventListener("click", hold);
      const written = vi.spyOn(window.history, "replaceState");
      await user.click(link);
      await new Promise((done) => setTimeout(done, 30));
      // A write here would land on the entry being left: with an empty state the router takes it for a move of its own.
      expect(written).not.toHaveBeenCalled();
      written.mockRestore();
      // Now the browser's jump: a new entry with nothing on it, then hashchange.
      window.location.hash = "#writings";
      await waitFor(() => expect(window.history.state).toEqual(router));
      expect(window.location.hash).toBe("#writings");
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

  it("never writes an empty state onto an entry it finds bare, which the router would take for a move of its own", async () => {
    const user = userEvent.setup();
    const router = { __NA: true, tree: "the life page" };
    window.history.replaceState(router, "", "/life");
    const hold = (event: Event) => event.preventDefault();
    try {
      open("/life");
      // An entry left bare by an earlier jump, as Firefox up to 159 left it under the first form of this fix.
      window.history.replaceState(null, "", "/life#loves");
      const link = within(screen.getByRole("navigation", { name: "On this page" })).getByRole("link", { name: "Writings" });
      link.addEventListener("click", hold);
      const written = vi.spyOn(window.history, "replaceState");
      await user.click(link);
      await new Promise((done) => setTimeout(done, 30));
      // The first form wrote null here: the address bar then named the earlier part, and Back loaded the page again.
      for (const [state] of written.mock.calls) expect(state).toEqual(router);
      expect(window.history.state).toEqual(router);
      written.mockRestore();
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

  it("gives its state to an entry made with no link clicked, such as a part's address typed into the address bar", async () => {
    const router = { __NA: true, tree: "the life page" };
    window.history.replaceState(router, "", "/life");
    try {
      open("/life");
      window.location.hash = "#loves";
      await waitFor(() => expect(window.history.state).toEqual(router));
      expect(window.location.hash).toBe("#loves");
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

  it("tells his schooling and his travels in order of time", () => {
    open("/life");
    const school = screen.getByRole("region", { name: "Schooling" });
    expect(within(school).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Biñan, Laguna",
      "Ateneo Municipal de Manila",
      "University of Santo Tomas, Manila",
      "Universidad Central de Madrid",
      "Paris and Heidelberg",
    ]);
    const travels = screen.getByRole("region", { name: "Travels" });
    expect(within(travels).getAllByRole("term").map((el) => el.textContent)).toEqual(["1882", "1885 to 1887", "1887", "1888", "1889 to 1891", "1891 to 1892", "1892"]);
  });

  it("names the women he loved, and his writings with a link to the novels", () => {
    open("/life");
    const loves = screen.getByRole("region", { name: "Loves" });
    expect(within(loves).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Segunda Katigbak", "Leonor Rivera", "O-Sei-San (Seiko Usui)", "Josephine Bracken"]);
    const writings = screen.getByRole("region", { name: "Writings" });
    expect(within(writings).getAllByRole("listitem")).toHaveLength(4);
    expect(within(writings).getByRole("link", { name: "See the two novels" })).toHaveAttribute("href", "/works");
  });

  it("ends with Dapitan, the five dates, a note on corrections and the start link", async () => {
    open("/life");
    const last = screen.getByRole("region", { name: "Dapitan and the last days" });
    expect(within(last).getAllByRole("term").map((el) => el.textContent)).toEqual(["1861", "1887", "1891", "1892", "1896"]);
    expect(within(last).getByRole("link", { name: /tell us/ })).toHaveAttribute("href", "/contact");
    await vi.waitFor(() => expect(within(last).getByRole("link", { name: "Start reading" })).toHaveAttribute("href", `/lesson/${LESSON_ID}`));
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
  // The chat itself is on this page for every visitor since plan 027 (app/talk/page.test.tsx).
  // This is the page of a device that chose ?talk=off, and what any device sees until the chat's file arrives.
  it("says talking to Piso is coming later, and that Piso is an AI character of Rizal whose words are not Rizal's own", () => {
    localStorage.setItem(TALK_KEY, "off");
    resetTalk();
    open("/talk");
    const talk = screen.getByRole("region", { name: "Talk to Piso" });
    expect(within(talk).getByText("Coming later")).toBeInTheDocument();
    expect(within(talk).getByText(/They are not Rizal.s own words/)).toBeInTheDocument();
  });
});

describe("the contact page", () => {
  it("has the feedback link and the note on the AI voices", () => {
    open("/contact");
    const contact = screen.getByRole("region", { name: "Contact" });
    expect(within(contact).getByRole("link", { name: /Send feedback/ })).toBeInTheDocument();
    expect(within(contact).getByText("A question, a correction or an idea? Send it here.")).toBeInTheDocument();
    // And the way to the privacy page (plan 033), with the site's small print.
    expect(within(contact).getByRole("link", { name: "Privacy" })).toHaveAttribute("href", "/privacy");
  });
});
