/**
 * Behavior 20 (plan 023): the Talk page.
 * - 1: with the chat off it is exactly the page it was, element for element ("Coming later"), and it
 *   asks for none of the chat's files
 * - 20: with the chat on it shows the chat in the page, under the page's h1, in place of "Coming
 *   later": the AI line, the conversation, the text box and Send; it is the only chat on the page,
 *   in no dialog, with no round button; a question asked there is answered there
 * - 16: it is the same conversation as the window's, with what was half typed
 * - 4: if the chat breaks while it draws, the page says "Coming later" again and stays whole
 */
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SitePage } from "@/components/SitePage";
import { TalkSection } from "@/components/landing/sections";
import { resetMarks, setTalkInPage } from "@/components/talk/marks";
import { TalkHost } from "@/components/talk/TalkHost";
import { en } from "@/lib/i18n/en";
import { SAMPLE_QUOTE, createStandIn } from "@/lib/talk/standin";
import { TALK_KEY, resetTalk } from "@/lib/talk/switch";
import { resetThread, setDraft } from "@/lib/talk/thread";
import TalkPage from "./page";

vi.mock("@/lib/audio/player", () => ({ play: vi.fn(), stop: vi.fn(), playing: () => null, subscribe: () => () => undefined }));
vi.mock("next/navigation", () => ({ usePathname: () => "/talk" }));

// Each factory runs when its file is first asked for, so the counts say what the page has loaded.
const asked = vi.hoisted(() => ({ page: 0, chat: 0 }));
vi.mock("@/components/talk/TalkPageChat", async (original) => {
  asked.page += 1;
  return original();
});
vi.mock("@/components/talk/Chat", async (original) => {
  asked.chat += 1;
  return original();
});

function turn(on: boolean) {
  // Since plan 027 the chat is on unless this device chose ?talk=off, which is kept as "off".
  localStorage.setItem(TALK_KEY, on ? "on" : "off");
  resetTalk();
}

/** The page inside the root's host, as the app draws it. */
const open = () =>
  render(
    <TalkHost>
      <TalkPage />
    </TalkHost>,
  );

const pause = () =>
  act(async () => {
    await new Promise((done) => setTimeout(done, 20));
  });

beforeEach(() => {
  document.documentElement.lang = "en";
  turn(false);
});
afterEach(() => {
  act(() => {
    turn(false);
    resetThread();
    resetMarks();
  });
  localStorage.clear();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// This test is first on purpose: nothing before it may have loaded a file of the chat.
describe("with the chat off", () => {
  it("is the page it was, element for element, and asks for none of the chat's files", async () => {
    const page = open();
    await pause();
    const html = page.container.innerHTML;
    expect(asked).toEqual({ page: 0, chat: 0 });
    expect(screen.getByText("Coming later")).toBeInTheDocument();
    expect(screen.queryByRole("log")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    page.unmount();
    // What the page drew before the chat existed: the band alone between the bar and the foot menu.
    const before = render(
      <SitePage talk={false}>
        <TalkSection heading="h1" className="flex-1" />
      </SitePage>,
    );
    expect(html).toBe(before.container.innerHTML);
  });
});

describe("with the chat on", () => {
  it("shows the chat in the page under its h1, in place of Coming later, and it is the only chat", async () => {
    turn(true);
    open();
    const log = await screen.findByRole("log", { name: "Conversation" });
    expect(asked.page).toBe(1);
    expect(screen.queryByText("Coming later")).toBeNull();
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Talk to Piso");
    const main = screen.getByRole("main");
    const region = within(main).getByRole("region", { name: "Talk to Piso" });
    expect(region).toContainElement(headings[0]);
    expect(region).toContainElement(log);
    // In the page's order: the title, the AI line, the conversation, the text box, Send.
    const box = screen.getByRole("textbox", { name: "Your question" });
    const order = [headings[0], document.getElementById("talk-label")!, log, box, screen.getByRole("button", { name: "Send" })];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    expect(document.getElementById("talk-label")).toHaveTextContent(en.talkLabel);
    expect(box).toHaveAccessibleDescription(en.talkLabel);
    // One chat: one log and one text box, no dialog, no round button and no place for one.
    await pause();
    expect(screen.getAllByRole("log")).toHaveLength(1);
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.querySelector("#talk-button, [data-talk]")).toBeNull();
    // Nothing of the page's chat prints as a chat window would: it is the page.
    expect(main.closest(".print\\:hidden")).toBeNull();
  });

  it("answers a question in the page, with the quote marked and its source named", async () => {
    turn(true);
    act(() => resetThread({ client: createStandIn({ delayMs: 0 }) }));
    const user = userEvent.setup();
    open();
    const log = await screen.findByRole("log", { name: "Conversation" });
    await user.type(screen.getByRole("textbox", { name: "Your question" }), "Who was Capitan Tiago?");
    await user.click(screen.getByRole("button", { name: "Send" }));
    const mark = await within(log).findByRole("mark");
    expect(mark).toHaveTextContent(SAMPLE_QUOTE);
    expect(log.querySelector("cite")).toHaveTextContent(en.talkSampleSource);
    expect(log.children[0]).toHaveTextContent(/^You\s*Who was Capitan Tiago\?$/);
    expect(screen.getByRole("textbox", { name: "Your question" })).toHaveFocus();
  });

  it("is the conversation the window had, with what was half typed", async () => {
    turn(true);
    act(() => {
      resetThread({ client: createStandIn({ delayMs: 0 }) });
      setDraft("half typed in the window");
    });
    open();
    expect(await screen.findByRole("textbox", { name: "Your question" })).toHaveValue("half typed in the window");
  });

  it("waits for the chat window to leave the page before it draws its own chat, so there are never two", async () => {
    turn(true);
    // The reader arrives with the small window open: it closes itself here, and fades out for a moment.
    act(() => setTalkInPage(true));
    open();
    expect(await screen.findByRole("heading", { level: 1, name: "Talk to Piso" })).toBeInTheDocument();
    await pause();
    expect(screen.queryByText("Coming later")).toBeNull();
    expect(screen.queryByRole("log")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(document.getElementById("talk-label")).toBeNull();
    act(() => setTalkInPage(false));
    expect(screen.getByRole("log", { name: "Conversation" })).toBeInTheDocument();
    expect(screen.getAllByRole("textbox")).toHaveLength(1);
  });

  it("says Coming later again if the chat breaks while it draws, and the page stays whole", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    // The text box asks the browser what kind of pointer it has. A browser that throws there breaks the chat,
    // and only the chat: the page's own questions (the theme, reduced motion) are answered.
    vi.stubGlobal("matchMedia", (query: string) => {
      if (query.includes("pointer")) throw new Error("broke while drawing");
      return { matches: false, media: query, addEventListener: () => undefined, removeEventListener: () => undefined };
    });
    turn(true);
    open();
    await waitFor(() => expect(logged).toHaveBeenCalled());
    expect(screen.getByText("Coming later")).toBeInTheDocument();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.queryByRole("log")).toBeNull();
    expect(screen.getByRole("navigation", { name: "Site menu" })).toBeInTheDocument();
  });

  it("goes back to Coming later when the chat is switched off", async () => {
    turn(true);
    open();
    await screen.findByRole("log", { name: "Conversation" });
    act(() => turn(false));
    expect(screen.getByText("Coming later")).toBeInTheDocument();
    expect(screen.queryByRole("log")).toBeNull();
  });
});
