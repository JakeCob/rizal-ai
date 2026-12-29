/**
 * Behaviors (plan 023): what the round button and the chat window tell each other.
 * - 5: "ready" and "open", the two marks the window sets, start down and are read live
 * - 7, 16: each place of the round button says it is in the page for as long as it is mounted, so
 *   the window can tell a page with no place for the button (it closes there) and a page that has
 *   gone (the sheet closes); a place that arrives beside another is not a change of page
 * - 20: "in the page", the mark that is up while the window's element is in the page, open or still
 *   fading out, so the Talk page can wait for it to leave before it draws its own chat
 * - the server knows none of it
 * - the reset puts everything back, so one test cannot leak into the next
 */
import { StrictMode } from "react";
import { act, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { resetMarks, setTalkInPage, setTalkOpen, setTalkReady, useTalkInPage, useTalkOpen, useTalkPlace, useTalkPlaces, useTalkReady } from "./marks";

function Probe() {
  const ready = useTalkReady();
  const open = useTalkOpen();
  const places = useTalkPlaces();
  return <p>{[ready ? "ready" : "not ready", open ? "open" : "closed", `${places.size} in the page`].join(", ")}</p>;
}

/** A place of the round button, as TalkButton.tsx has one. */
function Place() {
  useTalkPlace();
  return null;
}

/** Every set of places the window was handed, in order. */
const handed: ReadonlySet<object>[] = [];
function Window() {
  const places = useTalkPlaces();
  if (handed.at(-1) !== places) handed.push(places);
  return null;
}

afterEach(() => {
  act(() => resetMarks());
  handed.length = 0;
});

describe("the marks the chat window sets", () => {
  it("start down, and a reader of them hears each change", () => {
    render(<Probe />);
    expect(screen.getByText("not ready, closed, 0 in the page")).toBeInTheDocument();
    act(() => setTalkReady(true));
    expect(screen.getByText("ready, closed, 0 in the page")).toBeInTheDocument();
    act(() => setTalkOpen(true));
    expect(screen.getByText("ready, open, 0 in the page")).toBeInTheDocument();
    act(() => setTalkOpen(false));
    act(() => setTalkReady(false));
    expect(screen.getByText("not ready, closed, 0 in the page")).toBeInTheDocument();
  });

  it("go back down with the reset", () => {
    render(
      <>
        <Place />
        <Probe />
      </>,
    );
    act(() => {
      setTalkReady(true);
      setTalkOpen(true);
    });
    expect(screen.getByText("ready, open, 1 in the page")).toBeInTheDocument();
    act(() => resetMarks());
    expect(screen.getByText("not ready, closed, 0 in the page")).toBeInTheDocument();
  });

  it("are down in what the server sends", () => {
    setTalkReady(true);
    setTalkOpen(true);
    expect(renderToString(<Probe />)).toContain("not ready, closed, 0 in the page");
  });
});

describe("the mark that says the window's element is in the page", () => {
  function InPage() {
    return <p>{useTalkInPage() ? "the window is in the page" : "no window in the page"}</p>;
  }

  it("starts down, is read live, and goes down with the reset", () => {
    render(<InPage />);
    expect(screen.getByText("no window in the page")).toBeInTheDocument();
    act(() => setTalkInPage(true));
    expect(screen.getByText("the window is in the page")).toBeInTheDocument();
    act(() => setTalkInPage(false));
    expect(screen.getByText("no window in the page")).toBeInTheDocument();
    act(() => setTalkInPage(true));
    act(() => resetMarks());
    expect(screen.getByText("no window in the page")).toBeInTheDocument();
  });

  it("is down in what the server sends", () => {
    setTalkInPage(true);
    expect(renderToString(<InPage />)).toContain("no window in the page");
  });
});

describe("the places of the round button", () => {
  it("are counted for as long as they are mounted", () => {
    const view = render(
      <>
        <Probe />
        <Place key="one" />
      </>,
    );
    expect(screen.getByText("not ready, closed, 1 in the page")).toBeInTheDocument();
    // The contents page has two places, one for each side of 1024px.
    view.rerender(
      <>
        <Probe />
        <Place key="one" />
        <Place key="two" />
      </>,
    );
    expect(screen.getByText("not ready, closed, 2 in the page")).toBeInTheDocument();
    view.rerender(<Probe />);
    expect(screen.getByText("not ready, closed, 0 in the page")).toBeInTheDocument();
  });

  it("a change of page takes the old page's place out and puts the new page's in, and the window sees only the end of it", () => {
    const view = render(
      <>
        <Window />
        <Place key="/works" />
      </>,
    );
    const [before] = handed.slice(-1);
    expect(before.size).toBe(1);
    const sofar = handed.length;

    view.rerender(
      <>
        <Window />
        <Place key="/life" />
      </>,
    );
    // One new set, with one place, which is not the old page's: never the empty moment between the two.
    const since = handed.slice(sofar);
    expect(since).toHaveLength(1);
    expect(since[0].size).toBe(1);
    expect([...before].some((place) => since[0].has(place))).toBe(false);
  });

  it("a place that arrives beside another leaves the first one where it was", () => {
    const view = render(
      <>
        <Window />
        <Place key="one" />
      </>,
    );
    const [before] = handed.slice(-1);
    view.rerender(
      <>
        <Window />
        <Place key="one" />
        <Place key="two" />
      </>,
    );
    const [after] = handed.slice(-1);
    expect(after.size).toBe(2);
    expect([...before].every((place) => after.has(place))).toBe(true);
  });

  it("stays one place when React mounts a part twice to check it, as it does in development", () => {
    render(
      <StrictMode>
        <Window />
        <Place />
      </StrictMode>,
    );
    const sizes = handed.map((places) => places.size);
    expect(sizes.at(-1)).toBe(1);
    // The same place from its first mount to its second: to the window the page never changed.
    const withOne = handed.filter((places) => places.size === 1);
    expect(new Set(withOne.flatMap((places) => [...places])).size).toBe(1);
  });
});
