/**
 * Behaviors (plan 023): the chat window, in its two forms on one handle.
 * - 5: once mounted it tells the round button that a press will be heard, and takes that back when it goes
 * - 13: on a phone a sheet: a dialog named "Talk to Piso", described by the line that says
 *   Piso is an AI character that speaks as Rizal, with a close button of 44px named "Close the chat" and a backdrop behind it
 * - 15: from 768px wide and 480px tall a small window with no backdrop, which leaves the page usable;
 *   a phone on its side (844 by 390) still gets the sheet
 * - 13, 15: Escape, the close button, and in the small window the round button itself each close it
 *   with one press, and focus returns to the round button
 * - 17: an Escape that another control already used (the language menu) does not close it
 * - 16: the small window stays open from page to page; it closes on a page with no place for the
 *   round button (a lesson, practice, /talk); the sheet closes on any change of page, and not when
 *   a second place arrives on the same page
 * - 34: it learns of the page from the button's places, not from the address: reading the address
 *   with next/navigation cost every page of the site about 0.7 kB with the chat off
 * - 16: crossing the size between the two forms keeps it open, with what was half typed
 * - 13: opened by touch, focus goes to the window itself so the on-screen keyboard stays down;
 *   opened by keyboard or mouse, it goes to the text box
 * - 12: nothing of it prints
 */
import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetThread } from "@/lib/talk/thread";
import { resetMarks, useTalkInPage, useTalkOpen, useTalkReady } from "./marks";
import TalkButton from "./TalkButton";
import TalkWindow from "./TalkWindow";

/** A screen of a given size for matchMedia; the returned call resizes it and tells the listeners. */
const screenSize = { width: 390, height: 664 };
function stubMedia(width: number, height: number) {
  Object.assign(screenSize, { width, height });
  const listeners = new Set<() => void>();
  const fits = (query: string) => {
    const clauses = [...query.matchAll(/\((min|max)-(width|height):\s*([\d.]+)(px|rem)\)/g)];
    return (
      clauses.length > 0 &&
      clauses.every(([, bound, side, n, unit]) => {
        const have = side === "width" ? screenSize.width : screenSize.height;
        const want = Number(n) * (unit === "rem" ? 16 : 1);
        return bound === "min" ? have >= want : have <= want;
      })
    );
  };
  vi.stubGlobal("matchMedia", (query: string) => ({
    get matches() {
      return fits(query);
    },
    media: query,
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }));
  return (nextWidth: number, nextHeight: number) => {
    Object.assign(screenSize, { width: nextWidth, height: nextHeight });
    act(() => listeners.forEach((listener) => listener()));
  };
}

function Marks() {
  const ready = useTalkReady();
  const open = useTalkOpen();
  return <p data-testid="marks">{`${ready ? "ready" : "not ready"}, ${open ? "open" : "closed"}`}</p>;
}

/** The pages that have no place for the round button: a lesson, practice, and the Talk page, which shows the chat in the page. */
const hasNoButton = (path: string) => path.startsWith("/lesson/") || path === "/practice" || path === "/talk";

/**
 * A page as the app lays it out: the page with its round button, then the window after it, outside
 * the page. The key makes each address a page of its own, as the router does: on a change React takes
 * the old page out, with its button, and puts the new one in.
 */
function Page({ path = "/works", children }: { path?: string; children?: React.ReactNode }) {
  return (
    <>
      <main key={path}>
        <a href="/life">a link of the page</a>
        {children}
        {!hasNoButton(path) && <TalkButton />}
      </main>
      <Marks />
      <TalkWindow />
    </>
  );
}

const PHONE = [390, 664] as const;
const LAPTOP = [1280, 800] as const;

// The whole text, not a part of it: "not ready" would pass a search for "ready".
const marks = () => screen.getByTestId("marks").textContent;
const roundButton = () => screen.getByRole("button", { name: "Talk to Piso" });
const dialog = () => screen.findByRole("dialog", { name: "Talk to Piso" });
const gone = () => waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

function go(view: ReturnType<typeof render>, path: string) {
  view.rerender(<Page path={path} />);
}

beforeEach(() => resetMarks());
afterEach(() => {
  act(() => {
    resetMarks();
    resetThread();
  });
  vi.unstubAllGlobals();
});

describe("the window's marks", () => {
  it("says it is ready once mounted, and takes that back when it goes", () => {
    stubMedia(...PHONE);
    const view = render(
      <>
        <Marks />
        <TalkWindow />
      </>,
    );
    expect(marks()).toBe("ready, closed");
    expect(screen.queryByRole("dialog")).toBeNull();
    view.rerender(<Marks />);
    expect(marks()).toBe("not ready, closed");
  });

  it("says when it is open", async () => {
    stubMedia(...LAPTOP);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    await dialog();
    expect(marks()).toBe("ready, open");
    await user.click(roundButton());
    await gone();
    expect(marks()).toBe("ready, closed");
  });
});

describe("on a phone, the sheet", () => {
  it("is a dialog named Talk to Piso, described by the AI line, with a 44px close button and a backdrop", async () => {
    stubMedia(...PHONE);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    const sheet = await dialog();
    expect(sheet).toHaveAttribute("data-form", "sheet");
    expect(within(sheet).getByRole("heading", { level: 2, name: "Talk to Piso" })).toBeInTheDocument();
    expect(sheet).toHaveAttribute("aria-describedby", "talk-label");
    expect(sheet).toHaveAccessibleDescription(/^Piso is an AI character that speaks as Rizal\./);
    const close = within(sheet).getByRole("button", { name: "Close the chat" });
    expect(close).toHaveClass("size-11");
    expect(document.querySelector('[data-talk="backdrop"]')).toBeInTheDocument();
    // The conversation is the sheet's scrolling body, and the text box is not inside it.
    const log = within(sheet).getByRole("log", { name: "Conversation" });
    expect(log).toHaveAttribute("data-drawer-content");
    expect(log).not.toContainElement(within(sheet).getByRole("textbox", { name: "Your question" }));
    expect(log).not.toContainElement(close);
  });

  it("holds the page behind: it is hidden from screen readers until the sheet closes", async () => {
    stubMedia(...PHONE);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    await dialog();
    const main = document.querySelector("main")!;
    expect(main.closest("[aria-hidden=true], [inert]")).not.toBeNull();
    await user.click(screen.getByRole("button", { name: "Close the chat" }));
    await gone();
    expect(main.closest("[aria-hidden=true], [inert]")).toBeNull();
  });

  it("is what a phone on its side gets too: 844 by 390 is wide enough but not tall enough", async () => {
    stubMedia(844, 390);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    expect(await dialog()).toHaveAttribute("data-form", "sheet");
  });

  it("closes on its close button and on Escape, and focus returns to the round button", async () => {
    stubMedia(...PHONE);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    await dialog();
    await user.click(screen.getByRole("button", { name: "Close the chat" }));
    await gone();
    await waitFor(() => expect(roundButton()).toHaveFocus());
    await user.click(roundButton());
    await dialog();
    await user.keyboard("{Escape}");
    await gone();
    await waitFor(() => expect(roundButton()).toHaveFocus());
  });

  it("closes on a press outside it", async () => {
    stubMedia(...PHONE);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    await dialog();
    await user.click(document.querySelector('[data-talk="backdrop"]')!);
    await gone();
  });

  it("closes on any change of page", async () => {
    stubMedia(...PHONE);
    const user = userEvent.setup();
    const view = render(<Page />);
    await user.click(roundButton());
    await dialog();
    go(view, "/life");
    await gone();
    expect(marks()).toBe("ready, closed");
  });

  it("stays open when a second place for the button arrives on the same page", async () => {
    // The contents page: its place under 1024px comes once the list of chapters has loaded.
    stubMedia(...PHONE);
    const user = userEvent.setup();
    const view = render(<Page />);
    await user.click(roundButton());
    await dialog();
    view.rerender(
      <Page>
        <TalkButton at="from-lg" />
      </Page>,
    );
    expect(screen.getByRole("dialog", { name: "Talk to Piso" })).toBeInTheDocument();
    expect(marks()).toBe("ready, open");
  });

  it("does not print", async () => {
    stubMedia(...PHONE);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    await dialog();
    expect(document.querySelector('[data-talk="backdrop"]')).toHaveClass("print:hidden");
    expect(document.querySelector('[data-talk="viewport"]')).toHaveClass("print:hidden");
  });
});

describe("from 768 by 480px, the small window", () => {
  it("is a dialog with the same name, description and close button, and no backdrop", async () => {
    stubMedia(...LAPTOP);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    const corner = await dialog();
    expect(corner).toHaveAttribute("data-form", "corner");
    expect(within(corner).getByRole("heading", { level: 2, name: "Talk to Piso" })).toBeInTheDocument();
    expect(corner).toHaveAttribute("aria-describedby", "talk-label");
    expect(corner).toHaveAccessibleDescription(/^Piso is an AI character that speaks as Rizal\./);
    expect(within(corner).getByRole("button", { name: "Close the chat" })).toHaveClass("size-11");
    expect(document.querySelector('[data-talk="backdrop"]')).toBeNull();
    expect(corner).toHaveClass("print:hidden", "fixed");
  });

  it("starts at exactly 768 by 480", async () => {
    stubMedia(768, 480);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    expect(await dialog()).toHaveAttribute("data-form", "corner");
    await user.click(roundButton());
    await gone();
  });

  it("leaves the page usable: nothing is hidden, and the button says it is open", async () => {
    stubMedia(...LAPTOP);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    const corner = await dialog();
    expect(document.querySelector("main")!.closest("[aria-hidden=true], [inert]")).toBeNull();
    expect(roundButton()).toHaveAttribute("aria-expanded", "true");
    expect(roundButton()).toHaveAttribute("aria-controls", corner.id);
    // A press on the page does not close it.
    await user.click(screen.getByRole("link", { name: "a link of the page" }));
    expect(screen.getByRole("dialog", { name: "Talk to Piso" })).toBeInTheDocument();
  });

  it("closes with one press on the round button, on its close button, or on Escape from anywhere, and focus returns", async () => {
    stubMedia(...LAPTOP);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    await dialog();
    await user.click(roundButton());
    await gone();
    expect(roundButton()).toHaveAttribute("aria-expanded", "false");

    await user.click(roundButton());
    await dialog();
    await user.click(screen.getByRole("button", { name: "Close the chat" }));
    await gone();
    await waitFor(() => expect(roundButton()).toHaveFocus());

    await user.click(roundButton());
    const corner = await dialog();
    await waitFor(() => expect(within(corner).getByRole("textbox", { name: "Your question" })).toHaveFocus());
    // The reader goes back to the page: the focus is there, not in the window.
    const link = screen.getByRole("link", { name: "a link of the page" });
    link.focus();
    expect(link).toHaveFocus();
    await user.keyboard("{Escape}");
    await gone();
  });

  it("is not closed by an Escape another control already used; the next Escape closes it", async () => {
    stubMedia(...LAPTOP);
    const user = userEvent.setup();
    // The language menu does this with the Escape that closes it (components/LanguagePicker.tsx).
    let menuOpen = true;
    render(
      <Page>
        <div
          onKeyDown={(event) => {
            if (event.key === "Escape" && menuOpen) {
              event.preventDefault();
              menuOpen = false;
            }
          }}
        >
          <button type="button">a menu</button>
        </div>
      </Page>,
    );
    await user.click(roundButton());
    const corner = await dialog();
    // The window takes the focus a moment after it opens; the reader then goes to the menu.
    await waitFor(() => expect(within(corner).getByRole("textbox", { name: "Your question" })).toHaveFocus());
    screen.getByRole("button", { name: "a menu" }).focus();
    await user.keyboard("{Escape}");
    expect(menuOpen).toBe(false);
    expect(screen.getByRole("dialog", { name: "Talk to Piso" })).toBeInTheDocument();
    expect(marks()).toBe("ready, open");
    await user.keyboard("{Escape}");
    await gone();
  });

  it("stays open from one page of the menu to another, and the new page's button closes it with one press", async () => {
    stubMedia(...LAPTOP);
    const user = userEvent.setup();
    const view = render(<Page />);
    await user.click(roundButton());
    const corner = await dialog();
    await user.type(within(corner).getByRole("textbox", { name: "Your question" }), "half a question");
    for (const path of ["/life", "/", "/chapters", "/quiz", "/contact"]) {
      go(view, path);
      expect(screen.getByRole("dialog", { name: "Talk to Piso" })).toBeInTheDocument();
    }
    expect(screen.getByRole("textbox", { name: "Your question" })).toHaveValue("half a question");
    expect(roundButton()).toHaveAttribute("aria-expanded", "true");
    await user.click(roundButton());
    await gone();
  });

  it.each(["/lesson/7f3c", "/practice", "/talk"])("closes when the reader opens %s, a page with no place for the button", async (path) => {
    stubMedia(...LAPTOP);
    const user = userEvent.setup();
    const view = render(<Page />);
    await user.click(roundButton());
    await dialog();
    go(view, path);
    await gone();
    expect(marks()).toBe("ready, closed");
    // Back on a page of the menu it is still closed: the reader opens it again when they want it.
    go(view, "/works");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(roundButton()).toHaveAttribute("aria-expanded", "false");
  });

  it.each([
    ["the sheet", PHONE],
    ["the small window", LAPTOP],
  ] as const)("says its element is in the page for as long as it is, and takes that back when it has gone: %s", async (_, [width, height]) => {
    stubMedia(width, height);
    function InPage() {
      return <p data-testid="in-page">{useTalkInPage() ? "in the page" : "not in the page"}</p>;
    }
    const user = userEvent.setup();
    render(
      <>
        <Page />
        <InPage />
      </>,
    );
    const inPage = () => screen.getByTestId("in-page").textContent;
    expect(inPage()).toBe("not in the page");
    await user.click(roundButton());
    await dialog();
    expect(inPage()).toBe("in the page");
    await user.click(screen.getByRole("button", { name: "Close the chat" }));
    await gone();
    // Not a moment longer than its element: the Talk page waits on this mark to draw its own chat.
    expect(inPage()).toBe("not in the page");
    expect(document.querySelector('[data-talk="window"]')).toBeNull();
  });

  it("is still marked in the page when it changes its form while open", async () => {
    const resize = stubMedia(...LAPTOP);
    function InPage() {
      return <p data-testid="in-page">{useTalkInPage() ? "in the page" : "not in the page"}</p>;
    }
    const user = userEvent.setup();
    render(
      <>
        <Page />
        <InPage />
      </>,
    );
    await user.click(roundButton());
    await dialog();
    resize(...PHONE);
    expect(await dialog()).toHaveAttribute("data-form", "sheet");
    expect(screen.getByTestId("in-page").textContent).toBe("in the page");
  });

  it("does not read the page's address", async () => {
    const { readFileSync } = await import("node:fs");
    const path = await import("node:path");
    expect(readFileSync(path.resolve(__dirname, "TalkWindow.tsx"), "utf8")).not.toMatch(/from "next\//);
  });
});

describe("Piso's coin in the window (plan 029)", () => {
  it.each([
    ["the sheet", PHONE],
    ["the small window", LAPTOP],
  ] as const)("is beside the title of %s, as a picture a screen reader passes over, and the title is still the window's name", async (_, [width, height]) => {
    stubMedia(width, height);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    const window = await dialog();
    const title = within(window).getByRole("heading", { name: "Talk to Piso" });
    const coin = title.parentElement!.querySelector("[data-piso]")!;
    expect(coin).not.toBeNull();
    expect(coin).toHaveAttribute("aria-hidden", "true");
    expect(coin.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(coin.querySelector("svg")).toBeNull();
    expect(window).toHaveAccessibleName("Talk to Piso");
  });
});

describe("the coin's flip on a press (plan 028)", () => {
  /** Gives the coin an animate() that ends only when told, and counts the flips. */
  function stubFlip() {
    const flips: { end: () => void }[] = [];
    const real = HTMLElement.prototype.animate;
    HTMLElement.prototype.animate = function animate() {
      let end = () => undefined as void;
      const finished = new Promise<void>((resolve) => (end = resolve));
      flips.push({ end });
      return { finished } as unknown as Animation;
    } as typeof real;
    return {
      flips,
      restore: () => {
        if (real) HTMLElement.prototype.animate = real;
        else delete (HTMLElement.prototype as { animate?: unknown }).animate;
      },
    };
  }

  it("on a phone the coin flips first and the sheet opens when the flip has ended; a second press meanwhile starts nothing", async () => {
    stubMedia(...PHONE);
    const { flips, restore } = stubFlip();
    try {
      const user = userEvent.setup();
      render(<Page />);
      await user.click(roundButton());
      expect(flips).toHaveLength(1);
      expect(screen.queryByRole("dialog")).toBeNull();
      await user.click(roundButton());
      expect(flips).toHaveLength(1);
      expect(screen.queryByRole("dialog")).toBeNull();
      await act(async () => flips[0].end());
      await dialog();
      expect(marks()).toBe("ready, open");
    } finally {
      restore();
    }
  });

  it("in the small window the press that closes flips the coin too, and closes without waiting", async () => {
    stubMedia(...LAPTOP);
    const { flips, restore } = stubFlip();
    try {
      const user = userEvent.setup();
      render(<Page />);
      await user.click(roundButton());
      await act(async () => flips[0].end());
      await dialog();
      await user.click(roundButton());
      expect(flips).toHaveLength(2);
      await gone();
      expect(marks()).toBe("ready, closed");
    } finally {
      restore();
    }
  });

  it("with reduced motion asked for there is no flip and the window opens at once", async () => {
    stubMedia(...PHONE);
    const size = window.matchMedia;
    vi.stubGlobal("matchMedia", (query: string) => (query.includes("prefers-reduced-motion") ? { matches: true, media: query, addEventListener: () => undefined, removeEventListener: () => undefined } : size(query)));
    const { flips, restore } = stubFlip();
    try {
      const user = userEvent.setup();
      render(<Page />);
      await user.click(roundButton());
      expect(flips).toHaveLength(0);
      await dialog();
    } finally {
      restore();
    }
  });

  it("closing by the close button or Escape flips nothing", async () => {
    stubMedia(...LAPTOP);
    const { flips, restore } = stubFlip();
    try {
      const user = userEvent.setup();
      render(<Page />);
      await user.click(roundButton());
      await act(async () => flips[0].end());
      await dialog();
      await user.click(screen.getByRole("button", { name: "Close the chat" }));
      await gone();
      expect(flips).toHaveLength(1);
    } finally {
      restore();
    }
  });
});

describe("crossing the size between the two forms", () => {
  it("keeps the window open, with what was half typed, and it still closes with one press", async () => {
    const resize = stubMedia(...LAPTOP);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    const corner = await dialog();
    await user.type(within(corner).getByRole("textbox", { name: "Your question" }), "half a question");

    resize(700, 800);
    const sheet = await dialog();
    expect(sheet).toHaveAttribute("data-form", "sheet");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(within(sheet).getByRole("textbox", { name: "Your question" })).toHaveValue("half a question");
    expect(marks()).toBe("ready, open");
    // The text box had the focus before the change, so it has it after.
    await waitFor(() => expect(within(sheet).getByRole("textbox", { name: "Your question" })).toHaveFocus());

    resize(1280, 800);
    const again = await dialog();
    expect(again).toHaveAttribute("data-form", "corner");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(roundButton()).toHaveAttribute("aria-expanded", "true");
    await user.click(roundButton());
    await gone();
  });

  it("changes nothing while the window is closed", () => {
    const resize = stubMedia(...LAPTOP);
    render(<Page />);
    resize(390, 664);
    resize(1280, 800);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(marks()).toBe("ready, closed");
  });
});

describe("where the focus goes when it opens", () => {
  it.each([
    ["the sheet", PHONE],
    ["the small window", LAPTOP],
  ] as const)("%s opened by touch: the window itself, so the on-screen keyboard stays down", async (_, size) => {
    stubMedia(size[0], size[1]);
    const user = userEvent.setup();
    render(<Page />);
    await user.pointer([{ keys: "[TouchA]", target: roundButton() }]);
    const popup = await dialog();
    await waitFor(() => expect(popup).toHaveFocus());
    expect(within(popup).getByRole("textbox", { name: "Your question" })).not.toHaveFocus();
  });

  it.each([
    ["the sheet", PHONE],
    ["the small window", LAPTOP],
  ] as const)("%s opened by keyboard: the text box", async (_, size) => {
    stubMedia(size[0], size[1]);
    const user = userEvent.setup();
    render(<Page />);
    roundButton().focus();
    await user.keyboard("{Enter}");
    const popup = await dialog();
    await waitFor(() => expect(within(popup).getByRole("textbox", { name: "Your question" })).toHaveFocus());
  });

  it("the small window opened by mouse: the text box", async () => {
    stubMedia(...LAPTOP);
    const user = userEvent.setup();
    render(<Page />);
    await user.click(roundButton());
    const popup = await dialog();
    await waitFor(() => expect(within(popup).getByRole("textbox", { name: "Your question" })).toHaveFocus());
  });
});
