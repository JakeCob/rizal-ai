/**
 * Plan 024, behavior 1 (WCAG 2.4.2, page titled): every page of the menu, and
 * the contents page, sends a title of its own, so two tabs, two bookmarks or
 * two search results never read the same. A page added to the menu without a
 * title fails here.
 */
import { describe, expect, it } from "vitest";
import { PAGES } from "@/components/SiteNav";
import { metadata as chapters } from "./chapters/layout";
import { metadata as contact } from "./contact/layout";
import { metadata as life } from "./life/layout";
import { metadata as privacy } from "./privacy/layout";
import { metadata as quiz } from "./quiz/layout";
import { metadata as talk } from "./talk/layout";
import { metadata as works } from "./works/layout";

const titles: Record<string, unknown> = {
  "/chapters": chapters.title,
  "/works": works.title,
  "/life": life.title,
  "/talk": talk.title,
  "/quiz": quiz.title,
  "/contact": contact.title,
  "/privacy": privacy.title,
};

describe("page titles", () => {
  it("gives every page of the menu, and the contents page, a title of its own", () => {
    for (const { href } of PAGES) expect(titles[href], href).toEqual(expect.stringMatching(/\S/));
    expect(titles["/chapters"]).toEqual(expect.stringMatching(/\S/));
    expect(new Set(Object.values(titles)).size).toBe(Object.keys(titles).length);
  });

  it("names each page as the page names itself", () => {
    expect(titles).toEqual({
      "/chapters": "Noli Me Tángere",
      "/works": "Works",
      "/life": "José Rizal, 1861 to 1896",
      "/talk": "Talk to Piso",
      "/quiz": "Quizzes",
      "/contact": "Contact",
      "/privacy": "Privacy",
    });
  });
});
