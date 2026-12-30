/**
 * Shared by menu.spec.ts (a phone) and tablet-menu.spec.ts (wider windows): the
 * menu button of the bar and the list it opens (plan 025).
 */
import { type Page } from "@playwright/test";

/** Every page that has the bar: the front page, the five pages of the menu and the contents. */
export const BAR_PAGES = ["/", "/works", "/life", "/talk", "/quiz", "/contact", "/chapters"];

export const menuButton = (page: Page) => page.getByRole("banner").getByRole("button", { name: "Menu" });

/** The open list. The top menu has the same name, and is hidden wherever this one can be opened. */
export const menuList = (page: Page) => page.getByRole("banner").getByRole("navigation");
