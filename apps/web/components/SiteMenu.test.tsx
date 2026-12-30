/**
 * Behaviors (plan 025): the menu button in the bar, for windows too narrow for the top menu.
 * - 3: pressing it opens six links (Home, then the five pages) in a navigation landmark, and the button says so
 * - 4: the entry for the page being read is the only one marked as current; on the front page it is Home
 * - 5: pressing an entry closes the list
 * - 6: Escape closes it, puts the focus back on the button, and is marked as used
 * - 7: a press outside, the focus leaving, and a second press of the button each close it
 * - 8: in Tagalog the entries have their Tagalog names
 * - the bar draws it after the theme button, so the Tab key meets it last
 */
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BrandHeader } from "@/components/BrandHeader";
import { SiteHeader } from "@/components/SitePage";
import { setLang } from "@/lib/i18n";
import { SiteMenu } from "./SiteMenu";

const nav = vi.hoisted(() => ({ pathname: "/" as string | null }));
vi.mock("next/navigation", () => ({ usePathname: () => nav.pathname }));

beforeEach(() => {
  localStorage.clear();
  setLang("en");
  nav.pathname = "/";
});

/** The list's links, as [name, address]. jsdom cannot change pages, so a click on one is kept from trying. */
function entries() {
  const list = screen.getByRole("navigation", { name: "Pages of the site" });
  return within(list).getAllByRole("link");
}

async function open() {
  const user = userEvent.setup();
  const button = screen.getByRole("button", { name: "Menu" });
  await user.click(button);
  return { user, button };
}

describe("the menu button of the bar", () => {
  it("is closed at first: a button of 44px that says so, and no list", () => {
    render(<SiteMenu />);
    const button = screen.getByRole("button", { name: "Menu" });
    expect(button).toHaveAttribute("aria-expanded", "false");
    expect(button).toHaveClass("h-11", "w-11");
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("opens six links, Home first, in a navigation landmark that the button points to", async () => {
    render(<SiteMenu />);
    const { button } = await open();
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(entries().map((l) => [l.textContent, l.getAttribute("href")])).toEqual([
      ["Home", "/"],
      ["Works", "/works"],
      ["Life", "/life"],
      ["Talk", "/talk"],
      ["Quiz", "/quiz"],
      ["Contact", "/contact"],
    ]);
    const list = screen.getByRole("navigation", { name: "Pages of the site" });
    expect(button.getAttribute("aria-controls")).toBe(list.id);
    expect(list.id).not.toBe("");
    for (const link of entries()) expect(link).toHaveClass("min-h-11");
  });

  it.each([
    ["/", "/"],
    ["/works", "/works"],
    ["/life", "/life"],
    ["/talk", "/talk"],
    ["/quiz", "/quiz"],
    ["/contact", "/contact"],
  ])("on %s marks only the entry for %s as the current page", async (path, href) => {
    nav.pathname = path;
    render(<SiteMenu />);
    await open();
    const current = entries().filter((l) => l.getAttribute("aria-current") === "page");
    expect(current.map((l) => l.getAttribute("href"))).toEqual([href]);
  });

  it("marks no entry on a page that is not in the menu", async () => {
    nav.pathname = "/chapters";
    render(<SiteMenu />);
    await open();
    for (const link of entries()) expect(link).not.toHaveAttribute("aria-current");
  });

  it("closes when an entry is pressed", async () => {
    render(<SiteMenu />);
    const { user, button } = await open();
    const life = entries()[2];
    life.addEventListener("click", (event) => event.preventDefault());
    await user.click(life);
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("puts the focus on the button when the entry pressed is the page being read, since no page comes to take it", async () => {
    nav.pathname = "/life";
    render(<SiteMenu />);
    const { user, button } = await open();
    const life = entries()[2];
    life.addEventListener("click", (event) => event.preventDefault());
    await user.click(life);
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("points to its list only while the list is there", async () => {
    render(<SiteMenu />);
    const button = screen.getByRole("button", { name: "Menu" });
    expect(button).not.toHaveAttribute("aria-controls");
    const { user } = await open();
    expect(button).toHaveAttribute("aria-controls");
    await user.click(button);
    expect(button).not.toHaveAttribute("aria-controls");
  });

  it("closes on Escape with the focus back on the button, and marks the Escape as used", async () => {
    render(<SiteMenu />);
    const { button } = await open();
    entries()[1].focus();
    // fireEvent answers false when the event's default was prevented.
    expect(fireEvent.keyDown(entries()[1], { key: "Escape" })).toBe(false);
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(button).toHaveFocus();
  });

  it("leaves an Escape alone while it is closed", () => {
    render(<SiteMenu />);
    expect(fireEvent.keyDown(screen.getByRole("button", { name: "Menu" }), { key: "Escape" })).toBe(true);
  });

  it("closes on a press outside, and not on a press inside", async () => {
    render(
      <>
        <SiteMenu />
        <p>outside</p>
      </>,
    );
    const { button } = await open();
    fireEvent.pointerDown(entries()[0]);
    expect(screen.getByRole("navigation", { name: "Pages of the site" })).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByText("outside"));
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("closes when the focus leaves it, and stays open while the focus moves inside it", async () => {
    render(
      <>
        <SiteMenu />
        <button type="button">after</button>
      </>,
    );
    const { user } = await open();
    // The button, then the six entries.
    for (let i = 0; i < 6; i++) await user.tab();
    expect(entries()[5]).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("button", { name: "after" })).toHaveFocus();
    expect(screen.queryByRole("navigation")).toBeNull();
  });

  it("closes on a second press of the button", async () => {
    render(<SiteMenu />);
    const { user, button } = await open();
    await user.click(button);
    expect(screen.queryByRole("navigation")).toBeNull();
    expect(button).toHaveAttribute("aria-expanded", "false");
  });

  it("names its entries in Tagalog once Tagalog is picked", async () => {
    setLang("tl");
    render(<SiteMenu />);
    await userEvent.setup().click(screen.getByRole("button", { name: "Menu" }));
    const list = screen.getByRole("navigation", { name: "Mga pahina ng site" });
    expect(within(list).getAllByRole("link").map((l) => l.textContent)).toEqual([
      "Unang pahina",
      "Mga akda",
      "Buhay",
      "Kausapin",
      "Pagsusulit",
      "Makipag-ugnayan",
    ]);
  });

  it("is hidden from 1024px, where the top menu is shown", () => {
    const { container } = render(<SiteMenu />);
    expect(container.firstElementChild).toHaveClass("lg:hidden");
  });
});

describe("the bar", () => {
  it("draws what it is given for its end after the theme button", () => {
    render(<BrandHeader end={<button type="button">last</button>} />);
    const buttons = within(screen.getByRole("banner")).getAllByRole("button");
    expect(buttons.at(-1)).toHaveTextContent("last");
    expect(buttons).toHaveLength(3);
  });

  it("has the menu button as its last button on every page", () => {
    render(<SiteHeader />);
    const buttons = within(screen.getByRole("banner")).getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label") ?? b.textContent)).toEqual(["Language: English", "Switch to dark mode", "Menu"]);
  });
});
