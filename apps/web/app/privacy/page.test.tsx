/**
 * Behaviors (plan 033, and plan 018's behavior 10): a page at /privacy says,
 * in plain words and in both languages, what RizalAI knows about a reader.
 * - one h1, its title, and a part for each thing it tells, each named by an h2
 * - it names what the browser keeps, what the server keeps, and the two
 *   companies that host the site
 * - while Piso gives sample answers it says that nothing typed leaves the
 *   browser, and names no AI service
 * - when Piso's answers come from the API it says that questions are sent to
 *   an AI service, names it, says they are not stored, and warns against
 *   typing anything private
 * - it is in neither menu (the header has no room, and a seventh link in
 *   the foot's menu would change the layout of every page): the way to it
 *   is in the contact band's small print, which Landing.test and
 *   menu-pages.test hold. Here both menus are whole and mark nothing.
 * - it ends with a way to ask: a link to Contact
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MOCK_TREE } from "@/lib/api/fixtures";
import { setLang } from "@/lib/i18n";
import { en } from "@/lib/i18n/en";
import { tl } from "@/lib/i18n/tl";
import { resetTalk } from "@/lib/talk/switch";
import PrivacyPage from "./page";

const api = vi.hoisted(() => ({ getTree: vi.fn(), getLesson: vi.fn() }));
vi.mock("@/lib/api", () => ({ getApiClient: () => api }));
const player = vi.hoisted(() => ({ play: vi.fn(), stop: vi.fn(), playing: () => null, subscribe: () => () => undefined }));
vi.mock("@/lib/audio/player", () => player);
vi.mock("next/navigation", () => ({ usePathname: () => "/privacy" }));
const talk = vi.hoisted(() => ({ live: false }));
vi.mock("@/lib/talk/live", async (original) => ({ ...(await original<typeof import("@/lib/talk/live")>()), talkIsLive: () => talk.live }));

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PrivacyPage />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  resetTalk();
  setLang("en");
  talk.live = false;
  api.getTree.mockReset().mockResolvedValue(MOCK_TREE);
});

describe("the page at /privacy", () => {
  it("has one h1, its title, and a named part for each thing it tells", () => {
    open();
    const h1 = screen.getAllByRole("heading", { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent("Privacy");
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "No account",
      "What your browser keeps",
      "What the server keeps",
      "The companies that host the site",
      "Talking with Piso",
      "Feedback",
      "No ads, no trackers",
      "Questions, or leaving",
    ]);
    for (const part of screen.getAllByRole("heading", { level: 2 })) {
      expect(screen.getByRole("region", { name: part.textContent ?? "" })).toContainElement(part);
    }
  });

  it("names what is kept, and who hosts the site", () => {
    open();
    expect(screen.getByRole("region", { name: "What your browser keeps" })).toHaveTextContent(/random id/);
    expect(screen.getByRole("region", { name: "What the server keeps" })).toHaveTextContent(/quiz answers and scores/);
    const hosts = screen.getByRole("region", { name: "The companies that host the site" });
    expect(hosts).toHaveTextContent(/Vercel/);
    expect(hosts).toHaveTextContent(/Railway/);
    expect(screen.getByText(en.privacyUpdated)).toBeInTheDocument();
  });

  it("says that nothing typed leaves the browser while Piso gives sample answers", () => {
    open();
    const part = screen.getByRole("region", { name: "Talking with Piso" });
    expect(part).toHaveTextContent(en.privacyTalkSample);
    expect(part).not.toHaveTextContent(/OpenRouter/);
  });

  it("says where questions go when Piso's answers come from the API", () => {
    talk.live = true;
    open();
    const part = screen.getByRole("region", { name: "Talking with Piso" });
    expect(part).toHaveTextContent(en.privacyTalkLive);
    expect(part).toHaveTextContent(/sent to an AI service/);
    expect(part).toHaveTextContent(/OpenRouter/);
    expect(part).toHaveTextContent(/does not store your messages/);
    expect(part).toHaveTextContent(/do not type your name/);
    expect(part).not.toHaveTextContent(en.privacyTalkSample);
  });

  it("has both menus whole, with no entry marked as the page being read", () => {
    open();
    const foot = screen.getByRole("navigation", { name: "Site menu" });
    expect(within(foot).getAllByRole("link").map((l) => l.textContent)).toEqual(["Home", "Works", "Life", "Talk", "Quiz", "Contact"]);
    expect(screen.getByRole("main")).not.toContainElement(foot);
    const menu = screen.getByRole("navigation", { name: "Pages of the site" });
    expect(within(menu).getAllByRole("link").map((l) => l.textContent)).toEqual(["Works", "Life", "Talk", "Quiz", "Contact"]);
    expect(screen.getAllByRole("link").filter((l) => l.getAttribute("aria-current"))).toHaveLength(0);
  });

  it("ends with a way to ask: a link to Contact", () => {
    open();
    const part = screen.getByRole("region", { name: "Questions, or leaving" });
    expect(within(part).getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/contact");
  });

  it("says it all in Tagalog too", () => {
    setLang("tl");
    open();
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(tl.privacyTitle);
    expect(screen.getByRole("region", { name: tl.privacyTalkTitle })).toHaveTextContent(tl.privacyTalkSample);
    expect(screen.getByRole("region", { name: tl.privacyHostsTitle })).toHaveTextContent(/Vercel/);
  });
});
