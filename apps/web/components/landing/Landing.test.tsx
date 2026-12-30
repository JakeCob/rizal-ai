/**
 * Behaviors (plan 017): the landing page.
 * 1. it says what RizalAI is in one line, and the start link leads straight
 *    into the learner's next lesson (lesson 1 for someone new)
 * 2. the link to all the chapters opens the contents at /chapters; the menu
 *    entries are pages of their own (plan 021), and the menu is again at the foot
 * 3. the Noli shows its real cover and where and when it was printed; the
 *    cover is a button that plays a synopsis of the novel, and pressing it
 *    again stops it (so does the Fili's; pressing one cover while the other
 *    plays switches clips)
 * 4. the page says the lessons are a retelling, not Rizal's own words
 * 5. the Fili shows a cover, captioned as a later edition's, and is marked as coming later, with
 *    no link to a lesson
 * 6. Rizal is introduced by his full name, with a preview and a link to the life page (plan 022)
 * 7. a failed or slow API leaves the page readable: the start link falls back
 *    to the contents and the synopses still play
 * 8. in Tagalog no English interface text is left
 */
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LESSON_ID, MOCK_LESSON, MOCK_TREE } from "@/lib/api/fixtures";
import { en } from "@/lib/i18n/en";
import { setLang } from "@/lib/i18n";
import { tl } from "@/lib/i18n/tl";
import { TALK_KEY, resetTalk } from "@/lib/talk/switch";
import type { LessonOut } from "@/lib/types.generated";
import { Landing } from "./Landing";

const api = vi.hoisted(() => ({ getTree: vi.fn(), getLesson: vi.fn() }));
vi.mock("@/lib/api", () => ({ getApiClient: () => api }));
/**
 * A stand-in for the app's one audio player (lib/audio/player.ts has its own
 * tests): it remembers which clip is playing and tells its subscribers, as
 * the real one does. `set` is the test's control: set(null) is the clip
 * ending by itself or failing to load.
 */
const player = vi.hoisted(() => {
  const subscribers = new Set<() => void>();
  let url: string | null = null;
  const set = (next: string | null) => {
    url = next;
    for (const tell of [...subscribers]) tell();
  };
  return {
    play: vi.fn((next: string) => set(next)),
    stop: vi.fn(() => set(null)),
    playing: () => url,
    subscribe: (tell: () => void) => {
      subscribers.add(tell);
      return () => void subscribers.delete(tell);
    },
    set,
  };
});
vi.mock("@/lib/audio/player", () => player);

const VOICED: LessonOut = {
  ...MOCK_LESSON,
  vignette: MOCK_LESSON.vignette.map((b, i) => ({ ...b, audio_url: `https://api.test/audio/${i}.mp3` })),
};

function open() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Landing />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  resetTalk();
  setLang("en");
  api.getTree.mockReset().mockResolvedValue(MOCK_TREE);
  api.getLesson.mockReset().mockResolvedValue(VOICED);
  player.set(null);
  player.play.mockClear();
  player.stop.mockClear();
});

describe("the landing page", () => {
  it("says what the app is and starts the next lesson in one tap", async () => {
    open();
    expect(screen.getByRole("heading", { level: 1, name: "Meet the national hero of the Philippines, José Rizal." })).toBeInTheDocument();
    // One start link, at the top; the Rizal band's button goes to his full story (plan 022).
    await vi.waitFor(() => {
      const start = screen.getAllByRole("link", { name: "Start reading" });
      expect(start).toHaveLength(1);
      for (const link of start) expect(link).toHaveAttribute("href", `/lesson/${LESSON_ID}`);
    });
    expect(api.getLesson).toHaveBeenCalledWith(LESSON_ID);
  });

  it("links to all the chapters at /chapters", () => {
    open();
    expect(screen.getByRole("link", { name: "See all the chapters" })).toHaveAttribute("href", "/chapters");
  });

  it("has a menu in the top bar, each entry a page of its own: works, life, talk, quiz, contact", () => {
    open();
    const menu = screen.getByRole("navigation", { name: "Pages of the site" });
    const links = within(menu).getAllByRole("link");
    expect(links.map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Works", "/works"],
      ["Life", "/life"],
      ["Talk", "/talk"],
      ["Quiz", "/quiz"],
      ["Contact", "/contact"],
    ]);
    // The front page still holds the four bands the pages are made of.
    for (const id of ["works", "life", "talk", "contact"]) expect(document.getElementById(id), id).not.toBeNull();
  });

  it("has the menu again at its foot, below the contact band, for every width", () => {
    open();
    const foot = screen.getByRole("navigation", { name: "Site menu" });
    expect(within(foot).getAllByRole("link").map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Home", "/"],
      ["Works", "/works"],
      ["Life", "/life"],
      ["Talk", "/talk"],
      ["Quiz", "/quiz"],
      ["Contact", "/contact"],
    ]);
    const contact = screen.getByRole("region", { name: "Contact" });
    expect(contact.compareDocumentPosition(foot) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(contact).not.toContainElement(foot);
  });

  it("has one h1, the title, and the wordmark is not a heading here", () => {
    open();
    const h1 = screen.getAllByRole("heading", { level: 1 });
    expect(h1).toHaveLength(1);
    expect(h1[0]).toHaveTextContent("Meet the national hero of the Philippines, José Rizal.");
  });

  it("puts Rizal's portrait behind the title as decoration", () => {
    const { container } = open();
    const img = container.querySelector('img[src="/rizal/hero-600.jpg"]');
    expect(img).not.toBeNull();
    expect(img).toHaveAttribute("alt", "");
  });

  it("makes the logo a link to the top of the page", () => {
    open();
    expect(screen.getByRole("link", { name: "RizalAI" })).toHaveAttribute("href", "#top");
  });

  it("does not say the app teaches Tagalog", () => {
    open();
    expect(screen.queryByText(/learn Tagalog/i)).toBeNull();
    expect(screen.getByText("Read and hear Noli Me Tángere in short chapters, retold in today's Tagalog, with a quiz after each.")).toBeInTheDocument();
  });

  it("invites to the chat on the Talk page, in Piso's words, and still says that Piso's words are not Rizal's own (plan 031)", () => {
    open();
    const talk = screen.getByRole("region", { name: "Talk to Piso" });
    const link = within(talk).getByRole("link", { name: "Talk to me" });
    expect(link).toHaveAttribute("href", "/talk");
    // Piso's coin is in the button, as a picture a screen reader passes over.
    expect(link.querySelector("[data-piso]")).toHaveAttribute("aria-hidden", "true");
    expect(within(talk).queryByText("Coming later")).toBeNull();
    // The label comes before the invitation.
    const label = within(talk).getByText(/They are not Rizal.s own words/);
    expect(label.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("invites in Tagalog in the owner's words (plan 031)", () => {
    setLang("tl");
    open();
    const talk = screen.getByRole("region", { name: "Kausapin si Piso" });
    expect(within(talk).getByRole("link", { name: "Kausapin mo ako" })).toHaveAttribute("href", "/talk");
  });

  it("says talking to Piso is coming later, with no link, on a device that hid the chat", () => {
    localStorage.setItem(TALK_KEY, "off");
    resetTalk();
    open();
    const talk = screen.getByRole("region", { name: "Talk to Piso" });
    expect(within(talk).getByText("Coming later")).toBeInTheDocument();
    expect(within(talk).getByText(/They are not Rizal.s own words/)).toBeInTheDocument();
    expect(within(talk).queryByRole("link")).toBeNull();
  });

  it("credits the coin's photograph in the contact band's small print: whose it is, what was changed, and its license (D52, plan 032)", () => {
    open();
    const contact = screen.getByRole("region", { name: "Contact" });
    // The license asks for the photographer's name, a way to the picture and to the license, and the changes named.
    const photo = within(contact).getByRole("link", { name: "Photo of the coin by John Alan Elson, cropped and brightened (opens in a new tab)" });
    expect(photo).toHaveAttribute("href", "https://commons.wikimedia.org/wiki/File:Philngc1pisoobv.jpg");
    const license = within(contact).getByRole("link", { name: "CC BY-SA 4.0 (opens in a new tab)" });
    expect(license).toHaveAttribute("href", "https://creativecommons.org/licenses/by-sa/4.0/");
    for (const link of [photo, license]) {
      expect(link).toHaveAttribute("target", "_blank");
      expect(link).toHaveAttribute("rel", "noopener noreferrer");
    }
    // What is seen is the words alone; "(opens in a new tab)" is in the name a screen reader says.
    expect(photo).toHaveTextContent(/^Photo of the coin by John Alan Elson, cropped and brightened$/);
    expect(license).toHaveTextContent(/^CC BY-SA 4.0$/);
    // One fine line, after the note about the voices.
    expect(photo.closest("p")).toBe(license.closest("p"));
    const voices = within(contact).getByText(en.aiVoicesNote);
    expect(voices.compareDocumentPosition(photo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("links to the privacy page from the contact band's small print, between the voices note and the credit (plan 033)", () => {
    open();
    const contact = screen.getByRole("region", { name: "Contact" });
    const privacy = within(contact).getByRole("link", { name: "Privacy" });
    // A page of the site: it opens in this tab, and it is a thumb tall.
    expect(privacy).toHaveAttribute("href", "/privacy");
    expect(privacy).not.toHaveAttribute("target");
    expect(privacy.className).toContain("min-h-11");
    const voices = within(contact).getByText(en.aiVoicesNote);
    const photo = within(contact).getByRole("link", { name: /^Photo of the coin/ });
    expect(voices.compareDocumentPosition(privacy) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(privacy.compareDocumentPosition(photo) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("credits it in Tagalog too", () => {
    setLang("tl");
    open();
    const contact = screen.getByRole("region", { name: tl.contactTitle });
    expect(within(contact).getByRole("link", { name: new RegExp(`^${tl.talkCoinCredit}`) })).toHaveAttribute("href", "https://commons.wikimedia.org/wiki/File:Philngc1pisoobv.jpg");
  });

  it("has a contact section with the feedback link", () => {
    open();
    const contact = screen.getByRole("region", { name: "Contact" });
    expect(within(contact).getByRole("link", { name: /Send feedback/ })).toBeInTheDocument();
  });

  it("shows the Noli with its real cover, which plays a synopsis of the novel when pressed", async () => {
    const user = userEvent.setup();
    open();
    const noli = screen.getByRole("article", { name: "Noli Me Tángere" });
    const cover = within(noli).getByRole("img", { name: /cover of the Noli Me Tángere manuscript/i });
    expect(cover).toHaveAttribute("src", "/books/noli-cover-280.jpg");
    expect(within(noli).getByText("Berlin, 1887")).toBeInTheDocument();
    // The cover is the play button. It is a clip of the site's own, so it never waits on the API.
    const listen = within(noli).getByRole("button", { name: "Listen to the synopsis (in Tagalog)" });
    expect(listen).toContainElement(cover);
    expect(listen).toBeEnabled();
    // The synopsis it reads is printed beside it, and says when the novel came out.
    expect(within(noli).getByText(/José Rizal's first novel, published in 1887\./)).toBeInTheDocument();
    // No line of a character: the audio is about the novel, not from inside it.
    expect(within(noli).queryByText("May hapunan sa bahay ni Kapitan Tiago.")).toBeNull();
    expect(within(noli).queryByRole("blockquote")).toBeNull();
    await user.click(listen);
    expect(player.play).toHaveBeenCalledWith("/audio/synopsis-noli.mp3");
  });

  it("plays the Fili's synopsis from its cover too", async () => {
    const user = userEvent.setup();
    open();
    const fili = screen.getByRole("article", { name: "El Filibusterismo" });
    expect(within(fili).getByText(/the sequel to the Noli, published in 1891\./)).toBeInTheDocument();
    await user.click(within(fili).getByRole("button", { name: "Listen to the synopsis (in Tagalog)" }));
    expect(player.play).toHaveBeenCalledWith("/audio/synopsis-fili.mp3");
  });

  it("makes the cover a toggle: pressed while its synopsis plays, and a second press stops it", async () => {
    const user = userEvent.setup();
    open();
    const listen = within(screen.getByRole("article", { name: "Noli Me Tángere" })).getByRole("button", { name: "Listen to the synopsis (in Tagalog)" });
    expect(listen).toHaveAttribute("aria-pressed", "false");
    await user.click(listen);
    expect(listen).toHaveAttribute("aria-pressed", "true");
    // The name does not change with the state: aria-pressed says it.
    expect(listen).toHaveAccessibleName("Listen to the synopsis (in Tagalog)");
    player.play.mockClear();
    player.stop.mockClear();
    await user.click(listen);
    expect(player.stop).toHaveBeenCalledTimes(1);
    expect(player.play).not.toHaveBeenCalled();
    expect(listen).toHaveAttribute("aria-pressed", "false");
    // And a third press plays it again.
    await user.click(listen);
    expect(player.play).toHaveBeenCalledWith("/audio/synopsis-noli.mp3");
    expect(listen).toHaveAttribute("aria-pressed", "true");
  });

  it("toggles from the keyboard too", async () => {
    const user = userEvent.setup();
    open();
    const listen = within(screen.getByRole("article", { name: "Noli Me Tángere" })).getByRole("button", { name: "Listen to the synopsis (in Tagalog)" });
    listen.focus();
    await user.keyboard("{Enter}");
    expect(listen).toHaveAttribute("aria-pressed", "true");
    await user.keyboard(" ");
    expect(listen).toHaveAttribute("aria-pressed", "false");
  });

  it("switches clips when the other cover is pressed: only that one is pressed", async () => {
    const user = userEvent.setup();
    open();
    const [noli, fili] = screen.getAllByRole("button", { name: "Listen to the synopsis (in Tagalog)" });
    await user.click(noli);
    player.stop.mockClear();
    await user.click(fili);
    expect(player.play).toHaveBeenLastCalledWith("/audio/synopsis-fili.mp3");
    expect(noli).toHaveAttribute("aria-pressed", "false");
    expect(fili).toHaveAttribute("aria-pressed", "true");
  });

  it("goes back to not pressed when the clip ends by itself or fails to load", async () => {
    const user = userEvent.setup();
    open();
    const [noli] = screen.getAllByRole("button", { name: "Listen to the synopsis (in Tagalog)" });
    await user.click(noli);
    expect(noli).toHaveAttribute("aria-pressed", "true");
    act(() => player.set(null));
    expect(noli).toHaveAttribute("aria-pressed", "false");
  });

  it("keeps the book titles one level under the section's own: h3 under the front page's h2", () => {
    open();
    expect(screen.getByRole("heading", { level: 2, name: "The novels" })).toBeInTheDocument();
    for (const title of ["Noli Me Tángere", "El Filibusterismo"]) expect(screen.getByRole("heading", { level: 3, name: title })).toBeInTheDocument();
  });

  it("plays nothing on hover: sound starts only when the visitor asks", async () => {
    const user = userEvent.setup();
    open();
    player.play.mockClear();
    for (const listen of screen.getAllByRole("button", { name: "Listen to the synopsis (in Tagalog)" })) await user.hover(listen);
    expect(player.play).not.toHaveBeenCalled();
  });

  it("stops the clip when the page is left", async () => {
    const { unmount } = open();
    unmount();
    expect(player.stop).toHaveBeenCalled();
  });

  it("says the lessons are a retelling, not Rizal's own words", () => {
    open();
    expect(screen.getByText("The lessons retell each scene in today's Tagalog. They are not Rizal's own words.")).toBeInTheDocument();
  });

  it("shows the Fili with a later edition's cover, marked as coming later, with no lesson link", () => {
    open();
    const fili = screen.getByRole("article", { name: "El Filibusterismo" });
    expect(within(fili).getByRole("img", { name: /cover of a later edition of El Filibusterismo/i })).toHaveAttribute("src", "/books/fili-cover-280.jpg");
    expect(within(fili).getByText("A later edition's cover")).toBeInTheDocument();
    expect(within(fili).getByText("Ghent, 1891")).toBeInTheDocument();
    expect(within(fili).getByText("Coming later")).toBeInTheDocument();
    expect(within(fili).queryByRole("link")).toBeNull();
  });

  it("introduces Rizal by his full name, with a short preview and a link to his full story", () => {
    open();
    const life = screen.getByRole("region", { name: "Meet José Protacio Rizal Mercado y Alonso Realonda" });
    expect(within(life).getByRole("heading", { level: 2, name: "Meet José Protacio Rizal Mercado y Alonso Realonda" })).toBeInTheDocument();
    expect(within(life).getByText(/seventh of eleven children/)).toBeInTheDocument();
    expect(within(life).getAllByRole("term").map((el) => el.textContent)).toEqual(["Born", "Died"]);
    expect(within(life).getAllByRole("definition").map((el) => el.textContent)).toEqual(["June 19, 1861, in Calamba, Laguna", "December 30, 1896, at Bagumbayan, Manila"]);
    expect(within(life).getByRole("link", { name: "Read his full story" })).toHaveAttribute("href", "/life");
    // The full story is the life page's, not the front page's.
    expect(screen.queryByRole("region", { name: "Family" })).toBeNull();
  });

  it("stays readable when the API fails: start falls back to the contents and the synopses still play", async () => {
    api.getTree.mockRejectedValue(new Error("offline"));
    open();
    await vi.waitFor(() => expect(api.getTree).toHaveBeenCalled());
    const [start] = screen.getAllByRole("link", { name: "Start reading" });
    expect(start).toHaveAttribute("href", "/chapters");
    // The synopsis clips are the site's own files, so they still play.
    for (const listen of screen.getAllByRole("button", { name: "Listen to the synopsis (in Tagalog)" })) expect(listen).toBeEnabled();
    expect(screen.getByRole("article", { name: "Noli Me Tángere" })).toBeInTheDocument();
  });

  it("offers to continue to a learner who has already read a chapter", async () => {
    const tree = structuredClone(MOCK_TREE);
    tree.units[0].lessons[0].status = "done";
    tree.units[0].lessons[1].status = "active";
    api.getTree.mockResolvedValue(tree);
    open();
    const [next] = await screen.findAllByRole("link", { name: "Continue reading" });
    expect(next).toHaveAttribute("href", `/lesson/${tree.units[0].lessons[1].id}`);
  });

  it("leaves no English interface text in Tagalog", async () => {
    setLang("tl");
    open();
    await screen.findByText(tl.noliAbout);
    const seen: string[] = [];
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) seen.push(walker.currentNode.textContent!.trim());
    for (const el of document.body.querySelectorAll("[aria-label], [alt]")) seen.push(el.getAttribute("aria-label") ?? el.getAttribute("alt")!);
    const english = (Object.keys(en) as (keyof typeof en)[])
      .filter((k) => typeof en[k] === "string" && en[k] !== tl[k])
      .map((k) => en[k] as string);
    for (const text of english) expect(seen, text).not.toContain(text);
    expect(screen.getByRole("heading", { level: 1, name: tl.landingTitle })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Pakinggan ang buod" })).toHaveLength(2);
  });
});
