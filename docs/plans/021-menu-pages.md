# Plan 021: the menu opens pages

Status: merged 2026-12-29 on the owner's word ("merge both"), PR #34; live the same day.

The owner, 2026-12-29: "I want actual pages that is mentioned at the top part of the site and not a redirection to the section of the landing page."

Until now Works, Life, Talk and Contact in the top menu scrolled to a part of the front page, and Quiz opened the chapter list.

## Phase 0: Setup

### Decided without asking, for the owner to overrule

The launch is the next day, so these were taken as the plain reading of the request and are listed in the pull request:

- Five pages: /works, /life, /talk, /quiz, /contact. Each has the same header, menu and footer as the front page.
- The front page keeps its sections. A page shows the same content as its section, under its own h1. Nothing new is written about Rizal for this plan: more biography needs sources and the owner's approval (non-negotiable 1), and is a later plan.
- /quiz is new content: the chapters, each with a way into its quiz. That also pays tech debt 62 (a quiz could only be reached by reading the story again).
- A menu at the foot of every page. The top menu is hidden below 1024px, where the bar has no room, so on a phone the pages would otherwise be unreachable.

### Behaviors

1. Given any page, when a menu entry is pressed, then its own page opens (its address changes) and that entry is marked as the current page.
2. Given /works, /life, /talk or /contact, then the page shows what the front page's section shows, with one h1.
3. Given a phone, then every page is reachable from the menu at the foot of each page, with nothing wider than the screen.
4. Given /quiz, then the published chapters are listed in order. A chapter that was read offers "Take the quiz"; the current chapter offers "Read this chapter first"; a locked chapter says it opens after the ones before it.
5. Given "Take the quiz" on /quiz, then the lesson opens directly on its first question, without the story, and finishing it works as before.
6. Given /quiz while the contents load, or when they cannot be loaded, then the page says so and offers the chapter list.
7. Given the front page, then its sections, their animation and the covers' audio are unchanged.

### Design

- The four sections move out of the front page's file into shared components that take the heading level, so a section and its page cannot drift apart.
- One page shell (header, menu, main, footer) used by the five pages.
- The menu is plain links; the current page is known from the address. The scroll code and the scroll spy are deleted.
- `/lesson/<id>?quiz=1` starts the runner's state machine in the exercise phase (plan 019's machine, one more way in).

### Dependencies

PR #33 (the sections with the synopsis audio). The Tagalog for eight new strings needs the owner's approval.

## Phase 1: Document

No new decision: the pages follow D43's picker and D48's optional quiz. Tech debt 62 is removed and 64 added. Rollback: docs/rollback.md, "Plan 021".

## Phase 2: Plan

- [x] Tests first: the menu, the footer menu, the five pages, the quiz page's rows, the quiz's direct start
- [x] The shared sections and the page shell; the five pages
- [x] The menu and the footer menu; the service worker's page list
- [x] The quiz's direct start in the state machine, the runner and the lesson page
- [x] Browser tests: each menu entry opens its page; a phone reaches every page from the foot; a quiz taken from /quiz
- [x] The contents layout baseline from the GitHub runner (two rounds)
- [x] The owner approves the Tagalog (by the owner's word to merge, 2026-12-29)
- [ ] The owner tries the preview

## Phase 3: Implement

Red first: 21 tests failed and three new test files could not be imported (the menu 7, the front page 2, the contents 2, the runner 3, the state machine 3, the lesson page 3, the service worker's page list 1; the footer, the four section pages and the quiz page had no module to import).

Said plainly: some assertions in that red run looked for a story line with a text match that can never find it (a line is split into one button per word), so they were wrong or passed for no reason. They now look for a word's button.

After the code: 508 unit tests, the type check, lint and the production build are clean (the five pages are static). Browser tests: 46 pass locally; the one failure is the contents layout baseline, where the footer menu replaces the "About RizalAI" link in the same place and the hidden top menu has a new label. No other box moved.

What changed while building:

- The front page uses the same page shell as the five pages, so the header cannot drift.
- The card's rounded foot (768px and up) moved from the contact band to the footer menu below it.
- "About RizalAI" at the foot of the contents is gone: the footer menu's Home link replaces it.
- A quiz link's name ends with the chapter's title for screen readers, so the links differ.

Looked at by eye: /quiz and /contact at 375px, /works at 375px in dark, /life and /quiz at 1366px. Nothing wider than the screen on any of them.

Skipped, and why:

- Safari on a real iPhone.
- `/lesson/<id>?quiz=1` typed by hand for a chapter that was not read starts the quiz and does not mark the chapter read. No link on the site leads there.
- A layout baseline for the new pages (tech debt 62 and 64).

## Phase 4: Review

An independent review of this plan and plan 020 on 2026-12-29 found nothing blocking and these, all fixed test first on this branch: `?quiz=1` started the quiz for a chapter that was not read (it is honored only for a chapter the contents call done, decided once per visit); the quiz page could show its error beside the list, and had no words for an empty list; book titles on /works skipped a heading level; the cover's audio could not be stopped (it is a play and stop toggle with aria-pressed now, and the badge shows a stop square while playing); a quiz opened from /quiz closes and ends at /quiz; a same-chapter navigation that changes the query starts afresh; another tab clearing all storage falls back to the default by place. Two strings were added: quizEmpty and backToQuizzes. After the fixes: 535 unit tests, the type check, lint and the build clean; 47 browser tests pass, no layout snapshot moved.

Left for the owner: retaking a quiz adds XP again each time (older than this plan, but one tap away now).


Security: no new input and no new request; the quiz page reads the same contents as the chapter list. Performance: the five pages are static HTML; the sections are shared code, not copies. Feature flag: none; the rollback is the revert. Knowledge share: the comments at the top of components/SitePage.tsx and components/landing/sections.tsx; the pull request explains the choices.

## Phase 5: Retrospective

Written 2026-12-29, after the merge.

- Went well: moving the sections into shared components meant a page and its front page section could not drift. An independent review before the merge found five things worth fixing, the most important being that a shared quiz link skipped the story for a chapter never read.
- Went badly: the contents page was left on its own older frame, and the owner saw the bar jump the same day (plan 022 fixes it). When a shared shell is introduced, move every page to it in the same change. The pages also repeated the front page with nothing new, which the owner noticed for Life at once.
- Still open: no phone menu in the header (tech debt 64); the Works, Talk and Contact pages still repeat their sections.

