/**
 * Behaviors for the "In Rizal's voice" card (SPEC.md 6.4):
 * - three labeled passage layers, each collapsible
 * - the reflection shows Tagalog by default and the toggle swaps to English
 *   with no network call
 * - quoted spans are visually distinct and carry their passage id
 * - a fallback payload shows only the passages
 * - the header states that the reflection is generated from cited passages
 * - plan 013 E: the header is stacked. Row one holds the title with its
 *   caption on the left and the portrait plate on the right (alt "Jose
 *   Rizal, 1890s", the decade the source records and no place, with that
 *   printed caption under it, hidden from screen readers since the alt
 *   already says it); row two holds the language tabs, on their own
 *   full-width row
 */
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ReflectionCard } from "./ReflectionCard";
import { ES_PASSAGE_ID, MOCK_REFLECTION, MOCK_REFLECTION_FALLBACK } from "@/lib/api/fixtures.reflection";

const fetchSpy = vi.fn();
beforeEach(() => vi.stubGlobal("fetch", fetchSpy));
afterEach(() => {
  vi.unstubAllGlobals();
  fetchSpy.mockReset();
});

describe("ReflectionCard", () => {
  it("renders three labeled layers that expand to show the passage", async () => {
    const user = userEvent.setup();
    render(<ReflectionCard data={MOCK_REFLECTION} />);
    const buttons = screen.getAllByRole("button", { name: /Spanish|Tagalog|English/ });
    expect(buttons).toHaveLength(3);
    expect(buttons[1]).toHaveAccessibleName(/1909/);
    await user.click(buttons[0]);
    expect(await screen.findByText(/daba una cena\.$/)).toBeInTheDocument();
  });

  it("shows Tagalog first and toggles to English without fetching", async () => {
    const user = userEvent.setup();
    render(<ReflectionCard data={MOCK_REFLECTION} />);
    const block = screen.getByRole("region", { name: /in rizal's voice/i });
    expect(block).toHaveTextContent(/Isang hapunan lang iyon/);
    await user.click(screen.getByRole("tab", { name: /english/i }));
    expect(block).toHaveTextContent(/It was only a dinner/);
    expect(block).not.toHaveTextContent(/Isang hapunan/);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("marks quoted spans distinctly with their passage id", () => {
    render(<ReflectionCard data={MOCK_REFLECTION} />);
    const block = screen.getByRole("region", { name: /in rizal's voice/i });
    const quotes = within(block).getAllByRole("mark");
    expect(quotes).toHaveLength(1);
    expect(quotes[0]).toHaveTextContent("daba una cena");
    expect(quotes[0]).toHaveAttribute("data-passage-id", ES_PASSAGE_ID);
  });

  it("states that the reflection is generated from cited passages", () => {
    render(<ReflectionCard data={MOCK_REFLECTION} />);
    expect(screen.getByText(/generated from the cited passages/i)).toBeInTheDocument();
  });

  it("shows only the passages for a fallback payload", () => {
    render(<ReflectionCard data={MOCK_REFLECTION_FALLBACK} />);
    expect(screen.queryByRole("region", { name: /in rizal's voice/i })).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Spanish|Tagalog|English/ })).toHaveLength(3);
  });

  it("stacks the header: the title and the plate, then the tabs on their own row", () => {
    render(<ReflectionCard data={MOCK_REFLECTION} />);
    const card = screen.getByRole("region", { name: "In Rizal's voice" });
    const title = within(card).getByRole("heading", { name: "In Rizal's voice" });
    const plate = within(card).getByRole("img", { name: "Jose Rizal, 1890s" });
    expect(plate).toHaveAttribute("src", "/rizal/plate-240.png");
    expect(plate.getAttribute("srcset")).toMatch(/\/rizal\/plate-240\.png 1x,\s*\/rizal\/plate-480\.png 2x/);
    const figure = plate.closest("figure")!;
    expect(figure).not.toBeNull();
    const caption = figure.querySelector("figcaption")!;
    expect(caption).toHaveTextContent("Jose Rizal, 1890s");
    expect(caption).toHaveAttribute("aria-hidden", "true");
    expect(caption).toHaveClass("text-xs");
    // Row one: the title's block and the plate share a row.
    const row = figure.parentElement!;
    expect(row.contains(title)).toBe(true);
    // Row two: the tabs are not in that row, and come after it.
    const tabs = within(card).getByRole("tablist", { name: "Reflection language" });
    expect(row.contains(tabs)).toBe(false);
    expect(row.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(card).getAllByRole("img")).toHaveLength(1);
  });

  it("draws the dark card's border in the warm border token, not the blue (plan 013 G2)", () => {
    render(<ReflectionCard data={MOCK_REFLECTION} />);
    const card = screen.getByRole("region", { name: "In Rizal's voice" });
    expect(card).toHaveClass("border-primary/30", "dark:border-border");
  });
});
