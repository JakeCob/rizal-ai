/**
 * Behaviors (plan 029): Piso's coin wherever it is drawn.
 * - on the round button it carries the small speech mark; beside the window's title and beside an
 *   answer it is the coin alone (the mark's dots would be under a pixel there)
 * - while Piso is writing an answer the coin is marked as talking, which is what rocks it
 * - it is always a picture that a screen reader passes over, from the same three files
 */
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PisoCoin } from "./PisoCoin";

const coin = (el: HTMLElement) => el.querySelector<HTMLElement>("[data-piso]")!;

describe("Piso's coin", () => {
  it("carries the speech mark by default, as on the round button", () => {
    const { container } = render(<PisoCoin />);
    expect(coin(container).querySelector("[data-piso-speaks]")).not.toBeNull();
    expect(coin(container)).not.toHaveAttribute("data-piso-talks");
  });

  it("is the coin alone when asked for no mark, from the same files, and hidden from screen readers", () => {
    const { container } = render(<PisoCoin mark={false} className="size-7" />);
    expect(coin(container).querySelector("svg")).toBeNull();
    expect(coin(container)).toHaveAttribute("aria-hidden", "true");
    expect(coin(container)).toHaveClass("size-7");
    const photo = coin(container).querySelector("img")!;
    expect(photo).toHaveAttribute("srcset", "/piso/coin-56.webp 1x, /piso/coin-112.webp 2x, /piso/coin-168.webp 3x");
    expect(photo).toHaveAttribute("alt", "");
  });

  it("is marked as talking only when told so", () => {
    const { container, rerender } = render(<PisoCoin mark={false} talking />);
    expect(coin(container)).toHaveAttribute("data-piso-talks", "");
    expect(coin(container)).toHaveClass("piso-talks");
    // "once": an answer has just come in, and the coin rocks a few times more and comes to rest.
    rerender(<PisoCoin mark={false} talking="once" />);
    expect(coin(container)).toHaveAttribute("data-piso-talks", "once");
    expect(coin(container)).toHaveClass("piso-says");
    expect(coin(container)).not.toHaveClass("piso-talks");
    rerender(<PisoCoin mark={false} />);
    expect(coin(container)).not.toHaveAttribute("data-piso-talks");
    expect(coin(container)).not.toHaveClass("piso-talks");
  });
});
