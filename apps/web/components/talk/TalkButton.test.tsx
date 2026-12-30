/**
 * Behaviors (plan 023): the round button and the place it rests in.
 * - 5: a button element named "Talk to Piso", 56px and round, with the one id every page's button
 *   carries; nothing at all before the window can hear a press
 * - the place: a strip 88px tall in the page's flow, then a holder with no height that sticks to
 *   the foot of the screen and carries the button, so nothing but the button lies over the page
 * - 9: only the button takes presses; the holder lets them through
 * - before the foot menu the strip is in the menu's color with its top line, and the menu's own
 *   line and auto margin go; before the contents page's start bar the strip is the page's own and
 *   the holder sticks as high as the bar is tall
 * - the contents page has a spot on each side of 1024px, and only the one for the screen's side draws
 * - 6 (changed by plan 032): on the front page the button is there at once, and stays away only
 *   while it would lie on the first screen's start button or the link under it, with 8px to spare.
 *   If the window was open while it would, the round button stays until its place is clear, since
 *   focus returns to it
 * - 12: nothing of it prints. A long press on it selects nothing and opens no menu
 */
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { resetMarks, setTalkOpen, setTalkReady } from "./marks";
import TalkButton from "./TalkButton";

/** A screen of a given width for matchMedia; the returned call tells listeners after a change. */
const screenSize = { width: 390, height: 664 };
function stubMedia() {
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
  return (width: number, height = screenSize.height) => {
    Object.assign(screenSize, { width, height });
    act(() => listeners.forEach((listener) => listener()));
  };
}

const strip = () => document.querySelector('[data-talk="strip"]');
const holder = () => document.querySelector('[data-talk="holder"]');
const button = () => screen.queryByRole("button", { name: "Talk to Piso" });

beforeEach(() => {
  Object.assign(screenSize, { width: 390, height: 664 });
  resetMarks();
  setTalkReady(true);
});
afterEach(() => {
  act(() => resetMarks());
  vi.unstubAllGlobals();
});

describe("the round button", () => {
  it("is nothing at all until the window can hear a press", () => {
    act(() => setTalkReady(false));
    const { container } = render(<TalkButton />);
    expect(container.innerHTML).toBe("");
    act(() => setTalkReady(true));
    expect(button()).toBeInTheDocument();
  });

  it("shows Piso, the photograph of the one peso coin, as a picture that a screen reader passes over (D52)", () => {
    render(<TalkButton />);
    const coin = button()!.querySelector("[data-piso]");
    expect(coin).not.toBeNull();
    expect(coin).toHaveAttribute("aria-hidden", "true");
    expect(coin).toHaveClass("size-full");
    // The photograph: one file per screen density, prerendered at the button's 56px, with no words of its own.
    const photo = coin!.querySelector("img");
    expect(photo).toHaveAttribute("src", "/piso/coin-112.webp");
    expect(photo).toHaveAttribute("srcset", "/piso/coin-56.webp 1x, /piso/coin-112.webp 2x, /piso/coin-168.webp 3x");
    expect(photo).toHaveAttribute("alt", "");
    expect(photo).toHaveAttribute("width", "56");
    expect(photo).toHaveAttribute("height", "56");
    // A press goes to the button, and a long press or a drag does not pick the picture up.
    expect(photo).toHaveAttribute("draggable", "false");
    expect(photo).toHaveClass("pointer-events-none", "rounded-full");
    // Its edge on paper is a line in the rim's color, which contrast.test.ts holds to 3 to 1.
    expect(photo).toHaveClass("border", "border-(--coin-rim)");
    // This coin talks: one small speech mark at the button's corner, in the bar's navy and gold, off the portrait.
    const marks = button()!.querySelectorAll("svg");
    expect(marks).toHaveLength(1);
    expect(marks[0]).toHaveAttribute("data-piso-speaks", "");
    expect(marks[0].querySelector('[fill="var(--bar)"]')).not.toBeNull();
    expect(marks[0].querySelector('[fill="var(--bar-gold)"]')).not.toBeNull();
    expect(marks[0]).toHaveClass("absolute", "-top-1", "-right-1");
    // The drawn portrait of plan 026's first build is gone.
    expect(button()!.querySelector('[fill="var(--coin-skin)"]')).toBeNull();
  });

  it("is a round button of 56px named Talk to Piso, with the id every page's button carries", () => {
    render(<TalkButton />);
    const b = button()!;
    expect(b.tagName).toBe("BUTTON");
    expect(b).toHaveAttribute("type", "button");
    expect(b).toHaveAttribute("id", "talk-button");
    expect(b).toHaveAttribute("aria-haspopup", "dialog");
    expect(b).toHaveAttribute("aria-expanded", "false");
    expect(b).toHaveClass("size-14", "rounded-full");
    // What is inside is a picture, not text: a screen reader hears the name once.
    expect(b.firstElementChild).toHaveAttribute("aria-hidden", "true");
    expect(b.children).toHaveLength(1);
    expect(b).toHaveTextContent("");
  });

  it("rests in a strip of 88px in the flow, on a holder with no height that sticks to the foot of the screen", () => {
    const { container } = render(<TalkButton />);
    expect([...container.children]).toEqual([strip(), holder()]);
    expect(strip()).toHaveClass("h-22", "shrink-0");
    expect(strip()).toBeEmptyDOMElement();
    expect(holder()).toHaveClass("sticky", "h-0", "z-20");
    expect(holder()).toContainElement(button());
    expect(button()).toHaveClass("absolute", "bottom-4");
  });

  it("lets a press through everywhere but on the button itself", () => {
    render(<TalkButton />);
    expect(holder()).toHaveClass("pointer-events-none");
    expect(button()).toHaveClass("pointer-events-auto");
  });

  it("keeps the button the safe area or 1rem above the foot of the screen, and clear of a notch at the side", () => {
    render(<TalkButton />);
    // The button is 1rem above the holder's line, so the holder sticks at the safe area less 1rem, never below 0.
    expect(holder()).toHaveClass("bottom-[max(0px,calc(env(safe-area-inset-bottom)-1rem))]");
    expect(button()).toHaveClass("right-[max(1rem,env(safe-area-inset-right))]");
  });

  it("before the foot menu: the strip is the menu's color with its top line, and the menu's own line and margin go", () => {
    render(<TalkButton />);
    expect(strip()).toHaveClass("bg-desk", "border-t", "border-border", "mt-auto");
    expect(holder()).toHaveClass("[&+footer]:mt-0", "[&+footer]:border-t-0");
  });

  it("before the start bar: the strip is the page's own, and the holder sticks as high as the bar is tall", () => {
    // The contents page hands over ON_READING_BAR (app/talk-button.test.tsx). Here any word will do, and a made-up
    // one is used on purpose: the stylesheet is built from every class-like word in the source, tests included.
    render(<TalkButton where="bar" stick="as-high-as-the-bar" />);
    expect(strip()).not.toHaveClass("bg-desk");
    expect(strip()).not.toHaveClass("border-t");
    expect(holder()).toHaveClass("as-high-as-the-bar");
    expect(holder()).not.toHaveClass("bottom-[max(0px,calc(env(safe-area-inset-bottom)-1rem))]");
    expect(holder()).not.toHaveClass("[&+footer]:mt-0");
    // The holder is inside the contents page's column and crosses its side padding (1rem, and 2.5rem on the
    // right from 768px), so the button is 1rem from the page's edge as on every other page. The browser
    // measures it: e2e/talk.spec.ts on a phone, e2e/desktop-talk.spec.ts on a tablet.
    expect(holder()).toHaveClass("-mx-4", "md:ml-0", "md:-mr-10");
    expect(button()).toHaveClass("right-[max(1rem,env(safe-area-inset-right))]");
    // No class of the button's own moves it at 768px: the holder alone does.
    expect([...button()!.classList].filter((name) => name.startsWith("md:"))).toEqual([]);
  });

  it("before the start bar with no bar there, sticks at the foot of the screen like everywhere else", () => {
    render(<TalkButton where="bar" />);
    expect(holder()).toHaveClass("bottom-[max(0px,calc(env(safe-area-inset-bottom)-1rem))]");
  });

  it("does not print, and a long press selects nothing and opens no menu", () => {
    render(<TalkButton />);
    expect(strip()).toHaveClass("print:hidden");
    expect(holder()).toHaveClass("print:hidden");
    expect(button()).toHaveClass("select-none", "touch-manipulation", "[-webkit-touch-callout:none]", "[-webkit-tap-highlight-color:transparent]");
  });

  it("has a focus ring of two tones, gold inside and navy outside, and no drop shadow", () => {
    render(<TalkButton />);
    const classes = button()!.className;
    expect(classes).toContain("focus-visible:outline-(--bar-gold)");
    expect(classes).toMatch(/focus-visible:shadow-\[[^\]]*0_0_0_6px_var\(--bar\)\]/);
    // The coin is the whole button (plan 026): no border, background or inner lines of the button's own.
    expect(classes).not.toMatch(/(^|\s)(border|bg-)|shadow-\[[^\]]*inset/);
    expect(classes).not.toMatch(/(^|\s)shadow-(sm|md|lg|xl)/);
  });
});

describe("the contents page's two spots", () => {
  it("draws only the one for the screen's side of 1024px, also across a resize", () => {
    const resize = stubMedia();
    render(
      <>
        <div data-testid="under">
          <TalkButton where="bar" at="under-lg" />
        </div>
        <div data-testid="from">
          <TalkButton at="from-lg" />
        </div>
      </>,
    );
    const under = screen.getByTestId("under");
    const from = screen.getByTestId("from");
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(under).toContainElement(button());
    expect(from).toBeEmptyDOMElement();
    resize(1024);
    expect(screen.getAllByRole("button")).toHaveLength(1);
    expect(from).toContainElement(button());
    expect(under).toBeEmptyDOMElement();
    resize(1023);
    expect(under).toContainElement(button());
    expect(from).toBeEmptyDOMElement();
  });
});

describe("on the front page", () => {
  // jsdom lays nothing out, so each test says where things are: [left, top, right, bottom] on a phone 375 by 667.
  // The coin's place is what the holder's marker measures; a marked link is wherever the test puts it.
  const COIN = [303, 595, 359, 651];
  const CLEAR = [16, 372, 359, 424];
  const UNDER = [16, 600, 359, 652];
  const where = new Map<string, number[]>();
  function stubLayout() {
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const [left, top, right, bottom] = this.dataset.talk === "place" ? COIN : (where.get(this.id) ?? [0, 0, 0, 0]);
      return { left, top, right, bottom, x: left, y: top, width: right - left, height: bottom - top, toJSON: () => ({}) };
    });
    // The measuring waits for the next frame; here the next frame is at once.
    vi.stubGlobal("requestAnimationFrame", (run: FrameRequestCallback) => (run(0), 1));
  }
  const put = (id: string, box: number[], tell: "scroll" | "resize" = "scroll") => {
    where.set(id, box);
    act(() => void window.dispatchEvent(new Event(tell)));
  };
  function FrontPage() {
    return (
      <>
        <a id="start" href="#start" data-talk-waits="">
          Start reading
        </a>
        <a id="all" href="#all" data-talk-waits="">
          See all the chapters
        </a>
        <TalkButton />
      </>
    );
  }
  beforeEach(() => {
    where.clear();
    where.set("start", CLEAR);
    where.set("all", [130, 428, 245, 472]);
    stubLayout();
  });
  afterEach(() => vi.restoreAllMocks());

  it("is there at once when no marked link is where the coin rests (plan 032)", () => {
    render(<FrontPage />);
    expect(button()).toBeInTheDocument();
    // The marker that says where the coin rests is in the holder all along, takes no presses and is not read out.
    const place = holder()!.querySelector('[data-talk="place"]')!;
    expect(place).toHaveAttribute("aria-hidden", "true");
    expect(place).toHaveClass("pointer-events-none", "size-14");
  });

  it("stays away while the coin would lie on the start button, and comes once the page has been scrolled past it", () => {
    where.set("start", UNDER);
    render(<FrontPage />);
    expect(button()).toBeNull();
    // The strip and the holder are there all along, so the page's height does not change under the reader.
    expect(strip()).toBeInTheDocument();
    expect(holder()).toBeInTheDocument();
    put("start", [16, 500, 359, 552]);
    expect(button()).toBeInTheDocument();
    put("start", UNDER);
    expect(button()).toBeNull();
  });

  it("keeps 8px between the coin and a marked link", () => {
    // The link ends 5px above the coin: too close.
    where.set("start", [16, 538, 359, 590]);
    render(<FrontPage />);
    expect(button()).toBeNull();
    // It ends 9px above: clear.
    put("start", [16, 534, 359, 586]);
    expect(button()).toBeInTheDocument();
    // Beside the coin, 5px to its left, at the coin's height.
    put("start", [16, 600, 298, 652]);
    expect(button()).toBeNull();
    put("start", [16, 600, 294, 652]);
    expect(button()).toBeInTheDocument();
  });

  it("measures against every marked link, and again when the window changes size", () => {
    render(<FrontPage />);
    expect(button()).toBeInTheDocument();
    put("all", [250, 600, 365, 644]);
    expect(button()).toBeNull();
    put("all", [130, 428, 245, 472], "resize");
    expect(button()).toBeInTheDocument();
  });

  it("stays while the window is open, and after it closes until the coin's place is clear", () => {
    where.set("start", UNDER);
    render(<FrontPage />);
    expect(button()).toBeNull();
    // A reader on a wider screen arrives with the window open.
    act(() => setTalkOpen(true));
    expect(button()).toBeInTheDocument();
    // Closing returns focus to the button, so it must still be there.
    act(() => setTalkOpen(false));
    expect(button()).toBeInTheDocument();
    put("start", CLEAR);
    expect(button()).toBeInTheDocument();
    // Back over the link with the window closed: the rule holds again.
    put("start", UNDER);
    expect(button()).toBeNull();
  });

  it("opened where the coin's place is clear, the window changes nothing once it is closed", () => {
    render(<FrontPage />);
    act(() => setTalkOpen(true));
    act(() => setTalkOpen(false));
    put("start", UNDER);
    expect(button()).toBeNull();
  });

  it("is simply there on a page with no marked link, and listens to no scrolling there", () => {
    const listen = vi.spyOn(window, "addEventListener");
    render(<TalkButton />);
    expect(button()).toBeInTheDocument();
    expect(listen.mock.calls.filter(([type]) => type === "scroll")).toEqual([]);
  });

  it("stops listening when the page is left", () => {
    const listen = vi.spyOn(window, "addEventListener");
    const unlisten = vi.spyOn(window, "removeEventListener");
    const { unmount } = render(<FrontPage />);
    const kinds = (calls: unknown[][]) => calls.map(([type]) => type).filter((type) => type === "scroll" || type === "resize").sort();
    expect(kinds(listen.mock.calls)).toEqual(["resize", "scroll"]);
    unmount();
    expect(kinds(unlisten.mock.calls)).toEqual(["resize", "scroll"]);
  });
});
