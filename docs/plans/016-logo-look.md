# Plan 016: the logo's look (navy and gold)

Workflow phases 0 to 5. Status: built, waiting on the owner to see the preview. Opened 2026-12-27. Decision D46.

Scope: the owner made a logo (Rizal in front of a gold eight-ray sun on deep navy, the words "RIZAL AI" in gold) and chose, of three sizes of change, "icon plus colours": the logo becomes the icon set and the header mark, and the palette moves to the logo's navy and gold. The book layout, the serif type and the cream reading page stay.

Not in scope: a navy page in light mode (option 3, rejected for reading comfort), a change of wordmark (the script "RizalAI" stays, now in gold; the owner was asked and has not answered), new layout, the plate beside "In Rizal's voice" (still the public domain photograph).

## Phase 0: Setup

Behaviors:

- Given any screen with a header (home, lesson, review), when it loads, then the header is a navy bar with a 2px gold rule under it, and everything in it (wordmark, language and theme buttons, close button, progress) reads on navy at 4.5:1 for text and 3:1 for the rest.
- Given the language menu opens inside the bar, then it looks like any other page menu (paper, ink, the page's focus ring), not like the bar.
- Given light mode, then buttons, links, focus rings and progress fills are the logo's navy (#12284A), and accents (the sun, the rule) its gold (#E0BF7A). The red stays only for errors and wrong answers.
- Given dark mode, then the page is the logo's navy and the primary button is gold with navy words.
- Given the current chapter row, then its bookmark ribbon is navy stitched in gold (gold stitched in navy in dark).
- Given a phone installs the app or a browser shows the tab, then the icon is cut from the logo: the whole tile for install icons, the portrait and sun without the words for the 96px tab icon, the face and sun's disc for the 32px header mark.
- Given the logo source changes, then one script re-cuts every asset, and a test fails if a committed asset no longer matches what the script wrote.

Dependencies: none on the API. The phone layout does not move; only colors and two images change.

## Phase 1: Document

D46 in DECISIONS.md. Tech debt 55 and 56. Rollback: docs/rollback.md, "Plan 016".

## Phase 2: Plan

- [x] Contrast tests first: the logo colors, the bar pairs, the ribbon pairs, a navy dark page (18 failing, then green)
- [x] Tokens in app/globals.css: light primary and accent, the whole dark set, the bar and ribbon tokens, the brand-bar and page-tokens utilities
- [x] The three headers use brand-bar; the home bar bleeds through the side padding from md
- [x] scripts/render-logo.cjs, brand/SOURCE.md, brand/CHECKSUMS.md, lib/theme/logo.test.ts
- [x] scripts/render-rizal.cjs keeps the plates only; app/icon.svg and the round portraits are removed
- [x] Browser theme colors, manifest theme_color, service worker cache v9 with the new files
- [x] Browser tests: the rule is gold, the header's content edge, not its box, lines up with the columns
- [x] Layout baseline from the GitHub runner: only the home screenshot changes, and only in the 32px square of the header mark; the gate draws boxes, not colors, so the other five are identical
- [x] Owner looked at the preview page and approved the merge (2026-12-27)

## Phase 3: Implement

Red: `lib/theme/contrast.test.ts` failed 18 tests (the four logo color checks, thirteen bar and ribbon pairs, the navy dark page) before any token changed. Green after the tokens. Unit tests: 388 pass. Browser tests locally: 27 pass, the layout check fails on its screenshots until the runner's baselines land.

How the bar works, for a reader new to CSS variables: every color in the app is a named variable (a "token") such as `--foreground`. The `brand-bar` class gives those names new values inside the header only, so a button written for the page turns cream on navy without any change to the button. A menu that opens inside the bar takes the page's values back with `page-tokens`.

## Phase 4: Review

Self review: the phone geometry is unchanged (the box snapshots pass without an update); only the screenshots differ. The 512px icons are full color PNGs (about 0.5 MB and 0.4 MB), read only at install time.

## Phase 5: Retrospective

To be written after the owner has seen it live.
