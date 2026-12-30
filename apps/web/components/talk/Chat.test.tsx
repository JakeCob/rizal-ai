/**
 * Behaviors (plan 023), the chat's outer shape only; the conversation is in Conversation.test.tsx and the
 * text box's sending in Ask.test.tsx.
 * - 19: the line that says Piso is an AI character that speaks as Rizal comes first, carries the id the window points
 *   at as its description, and is tied to the text box as well; the stand-in's note follows it
 * - the conversation is a log, named, polite, in the page before the first message, reachable by
 *   keyboard so that it can be scrolled, and it is the only part that scrolls
 * - the text box is named, its text is 16px or more so a phone does not zoom, and Send is 44px or more
 * - 16: what is half typed is kept when the chat is taken down and put up again (the window does
 *   that when the screen crosses the size between its two forms)
 */
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { resetThread } from "@/lib/talk/thread";
import { Chat, TALK_BOX_ID, TALK_LABEL_ID } from "./Chat";

afterEach(() => act(() => resetThread()));

describe("the chat's outer shape", () => {
  it("says first that Piso is an AI character that speaks as Rizal, then that the answers are samples", () => {
    const { container } = render(<Chat />);
    const label = document.getElementById(TALK_LABEL_ID)!;
    expect(TALK_LABEL_ID).toBe("talk-label");
    expect(label.tagName).toBe("P");
    expect(label).toHaveTextContent("Piso is an AI character that speaks as Rizal. Its answers are written by AI, not by Rizal. Only a marked quote is Rizal's own, with its source beside it.");
    const note = screen.getByText("Test version: every answer here is a sample.");
    const log = screen.getByRole("log", { name: "Conversation" });
    const box = screen.getByRole("textbox", { name: "Your question" });
    // In this order in the page: the label, the note, the conversation, the text box, Send.
    const order = [label, note, log, box, screen.getByRole("button", { name: "Send" })];
    for (let i = 1; i < order.length; i++) {
      expect(order[i - 1].compareDocumentPosition(order[i]) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
    // No title and no close button of its own: the window and the Talk page each bring theirs.
    expect(container.querySelector("h1, h2, h3")).toBeNull();
    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("has the conversation as a polite log that a keyboard can reach, and the only part that scrolls", () => {
    const { container } = render(<Chat />);
    const log = screen.getByRole("log", { name: "Conversation" });
    expect(log).toHaveAttribute("aria-live", "polite");
    expect(log).toHaveAttribute("tabindex", "0");
    expect(log).toHaveClass("overflow-y-auto", "min-h-0", "flex-1", "overscroll-contain");
    // Nothing else scrolls: no other element has a class that asks for it.
    expect([...container.querySelectorAll("*")].filter((el) => /overflow-(y-)?(auto|scroll)/.test(el.className))).toEqual([log]);
  });

  it("draws the conversation as the part it is given, so the sheet can make it its scrolling body", () => {
    function Body(props: React.ComponentProps<"div">) {
      return <section data-body="" {...props} />;
    }
    render(<Chat Body={Body} className="mine" />);
    const log = screen.getByRole("log", { name: "Conversation" });
    expect(log.tagName).toBe("SECTION");
    expect(log).toHaveAttribute("data-body");
    expect(log.parentElement).toHaveClass("mine");
  });

  it("has a text box named and tied to the label, with text of 16px, and a Send button of 44px", () => {
    render(<Chat />);
    const box = screen.getByRole("textbox", { name: "Your question" });
    expect(TALK_BOX_ID).toBe("talk-box");
    expect(box.tagName).toBe("TEXTAREA");
    expect(box).toHaveAttribute("id", TALK_BOX_ID);
    expect(box).toHaveAttribute("aria-describedby", TALK_LABEL_ID);
    expect(box).toHaveAttribute("placeholder", "Ask about Rizal's life or his books");
    expect(box).toHaveClass("text-base");
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toHaveAttribute("type", "submit");
    expect(send).toHaveClass("min-h-11", "min-w-11");
    expect(box.closest("form")).toContainElement(send);
  });

  it("keeps what is half typed when it is taken down and put up again", async () => {
    const user = userEvent.setup();
    const first = render(<Chat />);
    await user.type(screen.getByRole("textbox", { name: "Your question" }), "Sino si Maria Clara");
    expect(screen.getByRole("textbox", { name: "Your question" })).toHaveValue("Sino si Maria Clara");
    expect(screen.getByRole("log", { name: "Conversation" })).toBeEmptyDOMElement();
    first.unmount();
    render(<Chat />);
    expect(screen.getByRole("textbox", { name: "Your question" })).toHaveValue("Sino si Maria Clara");
  });
});
