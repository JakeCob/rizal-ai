/**
 * A part of the chat that is fetched on demand (plan 023, behaviors 1 and 4).
 * - nothing is asked for until a component uses the part and says it is wanted (the chat is on)
 * - the file is asked for once, however many components use it
 * - a component that mounts after the file arrived draws the part at once, with no empty moment
 * - a file that fails gives nothing, for good, and nothing is thrown: React's error path is not
 *   used, since an error thrown while a page change is on its way makes React drop that change
 *   (measured in the browser: e2e/talk.spec.ts, "a file of the chat that fails to load")
 */
import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { part } from "./part";

function Hello({ name }: { name: string }) {
  return <p>hello {name}</p>;
}

/** A file whose arrival the test decides. */
function file() {
  let arrive!: () => void;
  let fail!: () => void;
  const load = vi.fn(
    () =>
      new Promise<{ default: typeof Hello }>((resolve, reject) => {
        arrive = () => resolve({ default: Hello });
        fail = () => reject(new Error("the file did not load"));
      }),
  );
  return { load, arrive: () => act(async () => arrive()), fail: () => act(async () => fail()) };
}

afterEach(() => vi.restoreAllMocks());

describe("a part of the chat fetched on demand", () => {
  it("asks for nothing until a component wants it, and then asks once", async () => {
    const { load, arrive } = file();
    const useHello = part(load);
    function User({ name, wanted = true }: { name: string; wanted?: boolean }) {
      const Part = useHello(wanted);
      return Part ? <Part name={name} /> : <p>nothing yet for {name}</p>;
    }
    expect(load).not.toHaveBeenCalled();

    // Used, but not wanted: this is every page while the chat is off.
    const view = render(<User name="one" wanted={false} />);
    await act(async () => {
      await new Promise((done) => setTimeout(done, 10));
    });
    expect(load).not.toHaveBeenCalled();

    view.rerender(
      <>
        <User name="one" />
        <User name="two" />
      </>,
    );
    expect(load).toHaveBeenCalledTimes(1);
    expect(screen.getByText("nothing yet for one")).toBeInTheDocument();
    expect(screen.getByText("nothing yet for two")).toBeInTheDocument();

    await arrive();
    expect(screen.getByText("hello one")).toBeInTheDocument();
    expect(screen.getByText("hello two")).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("a component that mounts after the file arrived draws the part at once", async () => {
    const { load, arrive } = file();
    const useHello = part(load);
    function User({ name }: { name: string }) {
      const Part = useHello(true);
      return Part ? <Part name={name} /> : null;
    }
    const first = render(<User name="one" />);
    await arrive();
    first.unmount();

    // No waiting here: the first drawing already has it, as on the next page of the site.
    render(<User name="two" />);
    expect(screen.getByText("hello two")).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("a file that fails gives nothing, for good, and throws nothing", async () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const { load, fail } = file();
    const useHello = part(load);
    function User() {
      const Part = useHello(true);
      return Part ? <Part name="one" /> : <p>nothing</p>;
    }
    const first = render(<User />);
    await fail();
    expect(screen.getByText("nothing")).toBeInTheDocument();
    // Nothing reached React's error path, so nothing was reported by it.
    expect(logged).not.toHaveBeenCalled();

    first.unmount();
    render(<User />);
    expect(screen.getByText("nothing")).toBeInTheDocument();
    expect(load).toHaveBeenCalledTimes(1);
  });

  it("on the server it is nothing", async () => {
    const { renderToString } = await import("react-dom/server");
    const { load } = file();
    const useHello = part(load);
    function User() {
      const Part = useHello(true);
      return Part ? <Part name="one" /> : <p>nothing</p>;
    }
    expect(renderToString(<User />)).toBe("<p>nothing</p>");
    expect(load).not.toHaveBeenCalled();
  });
});
