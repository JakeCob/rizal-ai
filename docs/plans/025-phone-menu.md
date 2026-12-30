# Plan 025: a menu button in the bar on a phone

Status: in build, 2026-12-30. The owner asked for it on launch day: "build the phone menu button now, add a hamburger menu for it".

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

- [ ] Unit tests first, seen failing: components/SiteMenu.test.tsx (behaviors 3 to 8), BrandHeader's slot
- [ ] Browser tests first, seen failing: e2e/menu.spec.ts on the phone (1, 3, 4, 5, 6, 7, 9), e2e/tablet-menu.spec.ts at 768, 1280 and 1920px (1, 2)
- [ ] The string in en.ts and tl.ts
- [ ] The component and the slot
- [ ] The whole suite on the Turbopack dev server, as GitHub runs it
- [ ] The contents page's layout baseline from the GitHub runner (the bar has one more box)
- [ ] An independent review
- [ ] The owner approves the Tagalog ("Menu")
- [ ] The owner looks at it on the phone
