# Plan 025: a menu button in the bar on a phone

Status: merged and live, 2026-12-30 (pull request 38). On the live site at 390px, in Chromium and WebKit, the button is on all seven pages and an entry changes pages. Whether the owner has looked at it on a phone is not recorded. The owner asked for it on launch day: "build the phone menu button now, add a hamburger menu for it".

## Phase 0: Setup

### Why

Plan 021 hid the top menu below 1024px, because the bar has no room for five entries, and left a phone with the menu at the foot of each page only (tech debt 64). The owner opened /works on a phone and asked where the tabs were. A reader should not have to scroll to the end of a page to find the other pages.

### What changes

- Below 1024px the bar gets one more button at its right end: three lines, 44px, named "Menu". From 1024px it is not there, since the top menu is.
- Pressing it opens a short list right under it: Home, Works, Life, Talk, Quiz, Contact. The entry for the page being read is marked. Pressing an entry goes to its page.
- The list closes on a second press of the button, on Escape (focus goes back to the button), on a press anywhere else, when the focus leaves it, and when an entry is pressed.
- The menu at the foot stays as it is.
- A lesson has no bar and does not change.

### How it is built

- components/SiteMenu.tsx, drawn by BrandHeader after the theme button (a new `end` slot that SiteHeader fills), so the order on the screen is the order of the Tab key: logo, language, theme, menu.
- It is a button with a list that opens under it, the same construction as the language picker (components/LanguagePicker.tsx), and it looks the same: a small box on the page's colors with a rule around it. No dialog, no dimmed page, no new package: nothing has to be held still behind it, and no page loads more than about one small component.
- The list is a navigation landmark with the top menu's name ("Pages of the site"): the top menu is hidden whenever this one can be opened, so a screen reader meets the name once.
- Escape is marked as used (preventDefault), as the language picker's is in plan 023, so a window that also listens for Escape leaves it alone.
- One new string, navMenu: "Menu" in English and, as a draft, "Menu" in Tagalog (the foot's menu is already "Menu ng site").

### Behaviors

1. Given a window narrower than 1024px, when a page with the bar is open (the front page, the five pages of the menu, the contents), then the bar has a button named "Menu" at its right end, at least 44 by 44px, that says it is closed.
2. Given a window 1024px wide or more, then there is no such button, and the top menu is there as before.
3. Given the button, when it is pressed, then a list of six links opens: Home, Works, Life, Talk, Quiz, Contact, each to its page, inside a navigation landmark, and the button says it is open.
4. Given the open list on the page of one entry, then that entry alone is marked as the current page; on the front page it is Home.
5. Given the open list, when an entry is pressed, then its page opens and the list is closed there.
6. Given the open list, when Escape is pressed, then the list closes and the focus is on the button. The Escape is marked as used.
7. Given the open list, when something outside it is pressed, or the focus leaves it, or the button is pressed again, then the list closes.
8. Given Tagalog, then the button is named "Menu" and the entries are the Tagalog names.
9. Given a window 320px or 375px wide, then the bar's parts do not overlap or leave the bar, the open list is inside the window, and the page has no sideways scroll, in both languages.
10. Given a lesson, then nothing changes.

### Dependencies

None. PR #37 (the chat, not merged) also touches components/SitePage.tsx; whichever merges second rebases.

## Phase 1: Document

docs/tech-debt.md item 64 keeps only what is left of it (three pages repeat their front page sections). docs/rollback.md, "Plan 025". docs/architecture.md lists folders, not single components, so it does not change.

## Phase 2: Plan

- [x] Unit tests first, seen failing: components/SiteMenu.test.tsx (behaviors 3 to 8), BrandHeader's slot
- [x] Browser tests first, seen failing: e2e/menu.spec.ts on the phone (1, 3, 4, 5, 6, 7, 9), e2e/tablet-menu.spec.ts at 768, 1280 and 1920px (1, 2)
- [x] The string in en.ts and tl.ts
- [x] The component and the slot
- [x] The whole suite on the Turbopack dev server, as GitHub runs it
- [x] The contents page's layout baseline from the GitHub runner (two rounds: the boxes, then the picture)
- [x] An independent review, and its fixes
- [x] The owner approves the Tagalog ("Menu"): on 2026-12-30 the owner answered yes to merging pull request 38 with "Menu" as its Tagalog name
- [ ] The owner looks at it on the phone

## Phase 3: Implement

### Red first

- Unit, against a stub that draws nothing: 19 failed of 19 ("Unable to find an accessible element with the role "button" and name "Menu"").
- Browser, before the build: 10 failed, 3 passed, 4 skipped. The three that passed say what must not change (no button at 1280 and 1920px, none in a lesson), so they pass before and after.

### Green

- Unit: 569 pass (coverage 95.96, 91.36, 96.19, 97.57); typecheck and lint clean. One existing test needed a word: "are all translated" holds every Tagalog string to differ from the English, and "Menu" is the same, so navMenu joins that test's short list of such words.
- Browser, on the Turbopack dev server: 79 passed, 45 skipped, 1 failed as expected, the contents page's layout baseline.
- The baseline came from GitHub's runner in two rounds. Boxes: the language picker and the theme button each sit 44px further left, the Menu button takes the place the theme button had (x 330, 44 by 44), and no other box moved. Picture: 182 pixels differ, all of them the language picker's letters in their new place (the picture hides icons). The third run on GitHub was green on all six checks.
- I looked at it at 390, 320 and 768px, in both languages, light and dark, closed and open: no error in the console.

### Scope check

As planned, with one addition from the review (below): the list scrolls inside itself in a very short window. Nothing else was touched: the top menu, the foot menu and the language picker are as they were.

## Phase 4: Review

Self review: no word is written in the component; the list's colors are the page's own tokens; the listener for a press outside is removed when the list closes; no em dash.

An independent review, 2026-12-30: one AI reader who had not seen the build, with the branch and a running server, in Chromium and WebKit with touch. Verdict: no blocker.

What it checked and found right: a tap opens, an entry changes pages and the list is closed there, a tap outside closes (a tap outside on a link closes and follows the link, as with the language picker); the list is closed after the logo, a foot link and Back; the Tab order is logo, language, theme, Menu, then the entries and out, which closes it; the language picker and the menu are never both open; a hit test over the whole list on seven pages at 320, 390, 768 and 1023px in both themes found nothing covering it, also over the contents page's start bar; contrast of the entries 12.2 to 1 light and 12.98 to 1 dark, of the button on the bar 8.44 and 7.98 to 1; from 1024px the 28 boxes of the bar are the same with the menu's element removed; no console error on seven pages in two languages; the accessibility tree has the button's name and state, aria-controls only while open, one landmark name at a time.

Fixed, tests first:
- Pressing the entry of the page being read closed the list and left the focus on the page's body. The focus now goes to the button. Unit, 1 failed before ("Expected element with focus").
- In a window too short for six entries (568 by 260, a phone on its side) the last entry was below the window. The list now has the window's height as its limit and scrolls inside itself. Browser, failed before ("Expected: <= 260, Received: 323"); passes at 568 by 260 and 900 by 300.
- A comment in the component said the bar keeps its state across pages. It does not: each page draws its own bar. The comment now says what is true.
- Two holes in the tests closed: aria-controls is absent while the list is closed (unit), and the Tagalog runs in the browser now check that Tagalog took.

After the fixes: 571 unit tests pass (coverage 95.97, 91.38, 96.19, 97.57), typecheck and lint clean, and the whole browser suite on Turbopack gives 82 passed, 45 skipped, none failed.

Left, recorded as tech debt 81: Escape after opening by a mouse click in Safari on a Mac (the reviewer's reading of the code, not seen); the list reappearing open after a window is widened past 1024px and narrowed again; no browser test of the list's colors, of a real tap, or in WebKit.

Not checked by anyone: a real iPhone or Android phone, a screen reader heard by a person, Firefox, paper.

## Phase 5: Retrospective

- What went well: building it like the language picker. No dialog meant no dimmed page, no scroll lock and no new package, which are the parts that go wrong on a phone, and the review found nothing to block.
- What the review caught that I had not thought of: the focus after pressing the current page's entry, and a phone on its side. Both were cheap once seen.
- What I got wrong: a comment that stated how the router treats the bar without my having looked. The reviewer looked. And I ran a formatter the repo does not use, which rewrapped two files; I undid it before committing.
- Kept from plan 023: the browser suite was run on Turbopack before the push, so GitHub's first run failed only where it was meant to, on the baseline.
- Process note: a layout baseline takes two rounds on GitHub when boxes and picture both change, because the picture is compared only once the boxes match. About four minutes a round.
