# Plan 024: each page names itself in the browser's tab

Status: built 2026-12-29 on the owner's word ("prepare the page titles PR"); to merge on the owner's word.

Asked on 2026-12-29: "do you want me to prepare the page-titles change as its own small pull request before the launch post? Today every tab says "RizalAI"." The owner: "yes, approve both and prepare the page titles PR".

The number is 024 because DECISIONS.md D50, approved in the same message, names the chat bubble's plan 023.

Until now every page sent the same title, "RizalAI". Two tabs, two bookmarks or two search results could not be told apart, and a screen reader's first words on every page were the same (WCAG 2.4.2, page titled). The independent review of plan 022 found it, noted that main had it too, and filed it as tech debt 67.

## Phase 0: Setup

### Decided without asking, for the owner to overrule

- The names are the words each page already uses, with the site's name after them: "Noli Me Tángere | RizalAI" (the contents page), "Works | RizalAI", "José Rizal, 1861 to 1896 | RizalAI", "Talk to Rizal | RizalAI", "Quizzes | RizalAI", "Contact | RizalAI". No new words.
- The front page keeps "RizalAI" alone. So do a lesson and practice: a lesson's name is known only after the browser has fetched it, and a title set late is a change of its own.
- The titles are English in Tagalog too. The server sends one page to everyone and the language is chosen in the browser (tech debt 63).
- The description under a search result, and the picture and text of a shared link, are unchanged: one shared description, no preview tags. They need copy and a picture the owner should choose (tech debt 67, reworded).

### Behaviors

1. Given /works, /life, /talk, /quiz, /contact or /chapters, when the page loads, then the tab says the page's own name and then the site's, and no two pages say the same.
2. Given the front page, a lesson or practice, when it loads, then the tab says "RizalAI".
3. Given a move through the menu without a reload, or the browser's Back, then the tab says the name of the page now shown.
4. Given a page added to the menu later with no title, then a unit test fails.
5. Given the production build, then every page is still static and holds one title.

### Design

Next.js sends a page's title from its `metadata`, which only a server file can export. The pages are client components (they read the chosen language), so each page gets a layout.tsx beside its page.tsx that exports the title and renders the page unchanged. The root layout's title becomes a default with a template, which puts the site's name after a page's own. The layouts add no element and no JavaScript.

### Dependencies

PR #35: /life is a page of its own only there.

## Phase 1: Document

No new decision. Tech debt 67 is reworded to what is left. Rollback: docs/rollback.md, "Plan 024".

## Phase 2: Plan

- [x] Tests first: a unit test over the six titles and the menu's pages; a browser test over nine addresses, a move through the menu and Back
- [x] A layout with a title for each of the six pages, and the template in the root layout
- [x] A production build: the pages are static and each holds one title
- [ ] The owner looks at the tabs on the preview

## Phase 3: Implement

Red first. The unit test could not be imported: no page had a layout to read a title from ("Failed to resolve import ./chapters/layout"). Both browser tests failed: `Expected: "Works | RizalAI"`, `Received: "RizalAI"`.

Green: 547 unit tests pass (two new), typecheck and lint are clean. The two browser tests pass, and the whole phone project ran with them once: 34 passed, the layout gate among them, so the six layouts change nothing a baseline records.

The production build (`next build --turbopack`) prerenders the same fourteen routes as static, with the lesson alone served on demand, as before. Read from the built files: one title element in each, "RizalAI" on the front page and practice, and the six names above on their pages.

Scope check against this plan: nothing else was changed.

## Phase 4: Review

The change was drafted and tested by the code verifier of plan 022's independent review, who confirmed the finding, and was rebuilt here test first. No further review was run on six one-line layouts and one line of the root layout: the browser test reads the real tab on every address, and the build was read file by file.

Knowledge share: a client page cannot export `metadata`. A layout.tsx that only returns its children is the smallest server file that can, and it costs nothing in the browser.

## Phase 5: Retrospective

Written 2026-12-29, before the merge.

- What went well: the review that found the fault also left a tested patch, so the change took minutes.
- What to keep: when a browser test is picked by a word on the command line, check the word is not also in the folder's path. "titles" matched every test under a folder named wt-titles, and the whole phone suite ran by accident (a useful accident this time).
- Still open: a picture and text for shared links, and a name for each lesson's tab (tech debt 67).
