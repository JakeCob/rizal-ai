# Plan 013: the old book, exact flag colors, a theme toggle, Philippine symbols and Rizal as the logo

Workflow phases 0 to 5. Status: complete. Opened and closed 2026-09-26. Same setup as plan 012 (architect, builder, reviewer, tester as Claude Code agents).

Scope, grilled with the owner on 2026-09-26, in the order asked: a sun and moon button in the header that switches light and dark and is remembered on the device; the palette moves from the tempered set (D39) to the exact flag values (blue #0038A8, red #CE1126, yellow #FCD116) sitting on aged paper beige pages with sepia ink text, a thin red brand stripe under the header, and a lamplight dark mode (deep brown pages, paper cream text); old-book typography (Old Standard TT, a face modeled on late 19th-century book printing like the 1887 Berlin Noli, for headings, vignette lines and the passage and reflection cards; Pinyon Script, Spencerian penmanship close to Rizal's hand, for the wordmark, unit titles, speaker names and the "In Rizal's voice" header only; UI labels, buttons, options and tiles stay in the sans), printed double rules, a drop cap on the vignette opening; Philippine symbols as engraving line art in the ink color: sampaguita garland dividers (under the tree header, between the vignette and the exercises, above the passage card on completion), the barong's calado embroidery lattice as the tablet and desktop page texture in place of the banig, a barong and baro't saya pair beside "Lesson complete", and a unit badge per unit banner (sun, sampaguita, barong); and Rizal as the logo: the circa 1890s studio photograph (public domain, source and license recorded in the repo) in an engraved sepia treatment as the app icon and favicon in a round frame on the flag blue, a small round portrait beside the wordmark, and a portrait plate beside "In Rizal's voice". The sun stays on active nodes and behind the completion score. Layout changes only where a new element lands (the header button, the stripe, the dividers, the badges, the plates); everything else is a color, type and asset change under the layout gate.

## Phase 0: Setup

### Analysis

From the reader's map (scratchpad map-013.md): dark mode is a media-query custom variant with the dark tokens in one media block, no inline script and no theme attribute; the tree, runner and practice pages each write their own header; the contrast test parses only `:root`, `.dark` and the media block, so a `data-theme` scheme needs the parser taught first; the layout gate emulates the media query and asserts dark equals light, so a manual override must leave the system path intact when no choice is stored; the no-hardcoded-colors scan allows hex only on the layout's theme-color lines; the manifest test ties theme_color to the light primary and background_color to the light page; the icons and manifest carry the tempered blue; Nunito and Source Serif 4 already load through next/font, with the serif used only on the reflection card; lucide's Sun and Moon are unused and the motif Sun shares the name.

Contrast facts that shape the tokens (computed in the scratchpad): white on the flag blue 9.85, white on the flag red 5.63, navy on the flag yellow 12.08, the flag yellow on paper about 1.1 (so a yellow fill always carries its darker lip ring, which is what the test's accent-lip pair asserts), the flag blue on a dark page under 2 (so dark keeps a lighter blue for fills as today), the flag yellow on a dark page above 12.

Lead calls: the theme choice is a `data-theme` attribute on `html` set by an inline script before paint from localStorage key `rizalai.theme`, with the system setting as the default when nothing is stored; the Tailwind dark variant fires for both the stored dark choice and the system dark with no choice; the button shows the icon of the mode it switches to, with an aria-label that says so, and updates the theme-color meta; the theme is per device (tech debt 32). The flag colors are exact for fills and the stripe; text on paper uses sepia ink and a darker gold, since the exact yellow can never be text on paper. The dark set is lamplight: deep brown pages, cream text, the exact yellow, a lighter blue and red for fills. The book face is Old Standard TT through next/font, replacing Source Serif 4 on the same variable; the script is Pinyon Script on a new --font-script variable, never on text a learner reads for meaning (the owner asked for the font of the Noli itself; the printed book used a standard type of its day and Rizal's cursive lives in the manuscript, so a custom font traced from the manuscript scans is logged as tech debt 34 and Pinyon Script stands in). No AI-generated art: the symbols are drawn as SVG and the portrait comes from the public domain photograph. Symbols are single-color SVG components in `currentColor`, `aria-hidden`, `data-motif`, drawn on a 24 or 48 grid; the calado lattice is a data-URL utility like the banig. The Rizal portrait is a raster processed once with sharp from the committed public domain source (sepia, halftone, vignette edge), shipped at the sizes the icon set and the header need, with the source file, its Commons URL and its public domain statement in `apps/web/public/rizal/SOURCE.md`. The layout baselines are regenerated once per task that adds an element, and the reviewer verifies the JSON diff is only the new boxes.

### Behaviors

Toggle (Task A):
- Given no stored choice and a dark system, when the app loads, then the dark tokens apply, the button offers light, and no light frame paints first.
- Given a stored choice of dark and a light system, when the app loads, then the dark tokens apply before the first paint and the theme-color meta is the dark value.
- Given the button, when tapped, then the scheme switches within the same frame, the choice is stored, the aria-label flips, and a reload keeps the choice.
- Given a blocked localStorage, when the button is tapped, then the scheme still switches for the session and nothing throws.
- Given the header on the tree, the runner and practice, when rendered, then the button is reachable by keyboard with a visible focus ring and a 44px target.
- Given globals.css, when the contrast test parses it, then the light set, the system dark set and the stored dark set are all found and equal where they should be.

Palette (Task B):
- Given the light scheme, when the app renders, then pages are aged paper, text is sepia ink, the primary button is the exact flag blue, hearts and the stripe are the exact flag red, active nodes and the sun are the exact flag yellow with the darker lip ring, XP and streak text are the darker gold, and every named pair meets 4.5 or 3.
- Given the dark scheme, when the app renders, then pages are deep brown, text is paper cream, fills use the lighter blue and red, the yellow is exact, and the same pairs hold.
- Given the manifest, the theme-color meta and the icon set, when fetched, then their hex values match the new light primary and page within one step.
- Given the vignette history lines, when dimmed, then the dim comes from a scheme-aware token that reads at least 3:1 in both schemes (closes tech debt 31).

Type and ornaments (Task C):
- Given headings, vignette lines, the passage card and the reflection card, when rendered, then they use Old Standard TT; buttons, labels, options and tiles stay in the sans.
- Given the wordmark, the unit titles, the vignette speaker names and the "In Rizal's voice" header, when rendered, then they use Pinyon Script at a size that stays legible (at least 20px for the script), and no vignette line, option or button uses it.
- Given the first vignette line of a lesson, when revealed, then its first letter is a two-line drop cap in the ink color; later lines have none.
- Given section headings on the tree and the completion screen, when rendered, then a thin double rule sits under them.

Symbols (Task D):
- Given the tree header, the vignette-to-exercise boundary and the completion passage card, when rendered, then a sampaguita garland divider (a sprig between two thin rules) sits there in the ink color, aria-hidden and data-motif.
- Given a tablet or desktop viewport, when the page renders, then the body texture is the calado lattice at under 1.15:1, never on phones and never on the column.
- Given the completion screen, when rendered, then a barong and baro't saya pair sits beside "Lesson complete", and not on the out-of-hearts screen.
- Given a unit banner, when rendered, then it carries its badge: the sun for Unit 1, a sampaguita for Unit 2, a barong for Unit 3.

Rizal (Task E):
- Given the committed source photograph and SOURCE.md, when the render script runs, then it produces the icon set (favicon svg wrapper, 192, 512, maskable 512, Apple 180) with the portrait in a round frame on the flag blue, plus the header and plate sizes, all reproducible from the source.
- Given the tree header, when rendered, then a round portrait sits beside the wordmark at 32px, aria-hidden (the wordmark is the accessible name).
- Given the reflection card, when rendered, then a portrait plate sits beside "In Rizal's voice" with a printed caption "Jose Rizal, 1890s", exactly what the source records (the first brief said "Madrid, 1890"; the builder and then the reviewer caught it against the no-hallucinated-Rizal rule).
- Given the manifest and the service worker, when fetched, then the icons are the portrait set and the cache name is bumped.

### Phases of work and parallelism

- A. Toggle mechanism (builder): contrast parser for the new selectors (red first), custom variant, data-theme blocks carrying today's tokens unchanged, inline no-flash script, ThemeToggle in the three headers, meta theme-color update, unit tests, e2e toggle spec, layout baselines regenerated for the button. Reviewer reviews.
- B. Tokens (builder, after A): the old-book light set and the lamplight dark set with the exact flag values, the red stripe, the dim token, manifest and theme-color hex, sw bump. Reviewer reviews with the contrast test and the gate.
- C. Type and ornaments (builder, after B): Old Standard TT and Pinyon Script through next/font, their application, drop cap, double rules. Reviewer reviews.
- D. Symbols (builder, after C): Sampaguita, Calado, BarongPair, UnitBadge components, the divider, the texture utility, placements. Reviewer reviews.
- E. Rizal (builder, after D; the architect fetches the source photograph and writes SOURCE.md first): the render script, the icon set, the header portrait, the plate, manifest. Reviewer reviews.
- F. Architect: verify each task, docs (this plan, D40, tech debt 31 closed and 32 added, README, ui-references), commits, push and deploy with the owner's go, tester's production run in both schemes at three widths with the toggle.

### File ownership

| Worker | Files |
|---|---|
| builder (A) | apps/web/lib/theme/contrast.ts and contrast.test.ts (parser), app/globals.css (variant and blocks only), app/layout.tsx (script, html attribute, suppressHydrationWarning), components/theme/ThemeToggle.tsx and test, components/theme/theme.ts (read, store, apply) and test, app/page.tsx, components/runner/Runner.tsx and app/practice/page.tsx (header button only), e2e/theme.spec.ts (new), e2e/layout.spec.ts-snapshots (regenerated), e2e/desktop-tree.spec.ts if the header assertions move |
| builder (B) | app/globals.css (tokens), app/page.tsx (stripe), components/runner/VignettePlayer.tsx (dim token), public/manifest.json, app/layout.tsx (theme colors), public/sw.js, lib/theme/contrast.test.ts (pairs) |
| builder (C) | app/layout.tsx (font), app/globals.css (font variable, drop cap and rule utilities), app/page.tsx, components/runner/Runner.tsx, VignettePlayer.tsx, components/card/ReflectionCard.tsx, components/tree/UnitNav.tsx (class changes) |
| builder (D) | components/motif/Sampaguita.tsx, Calado.tsx or the calado utility in globals.css, BarongPair.tsx, UnitBadge.tsx and tests, components/motif/Divider.tsx, app/layout.tsx (texture class), app/page.tsx, components/runner/Runner.tsx, components/tree/SkillTree.tsx (placements) |
| builder (E) | apps/web/public/rizal/ (source, SOURCE.md, rendered sizes), scripts/render-rizal.cjs (new, committed this time), app/icon.svg, app/apple-icon.png, public/icon-*.png, public/manifest.json, app/page.tsx (header portrait), components/card/ReflectionCard.tsx (plate), public/sw.js |
| reviewer | reads everything, edits nothing |
| architect | this plan, DECISIONS.md, docs/tech-debt.md, docs/rollback.md, apps/web/README.md, docs/ui-references.md, the portrait source fetch |

## Phase 1: Document

Tech debt: closes 31 (dim token). New: 32, the theme choice lives in localStorage on one device and is not part of the learner's profile, so a second device follows its own system setting until account linking exists. New: 34, a font traced from Rizal's Noli manuscript is wanted and is a separate project; Pinyon Script stands in. New: 33, the layout baselines are regenerated in tasks A, C, D and E, so the gate proves nothing about the rows those tasks touch until the next round; the reviewer's JSON diff check stands in. Rollback: revert the commits and redeploy; the service worker's network-first cache picks the old shell on the next load, and a stored `rizalai.theme` key is ignored by the old code.

## Phase 2: TDD plan

A: the parser test is red on a `[data-theme]` fixture; the ThemeToggle test is red on the label flip and the stored key; the e2e theme spec is red on the missing button; the layout gate runs with `--update-snapshots` once, and the reviewer diffs the JSON against the previous baselines. B: the contrast test is red on the exact yellow as text anywhere and green on the full set; the manifest test is red until the hex follows. C: a Vitest asserts the serif class on the named elements and the drop cap on the first line only. D: motif tests (svg, aria-hidden, data-motif, currentColor) and placement tests. E: a test reads SOURCE.md for the Commons URL and the public domain statement, the manifest test covers the new icons.

### Checklist

- [x] A. Toggle mechanism: builder, reviewer
- [x] B. Old-book tokens with the exact flag values, stripe, dim token: builder, reviewer
- [x] C. Serif type, drop cap, printed rules: builder, reviewer
- [x] D. Sampaguita dividers, calado texture, barong pair, unit badges: builder, reviewer
- [x] E. Rizal portrait: icons, header, plate: builder, reviewer
- [x] F. Architect: verify, docs, D40, commits, push and deploy with the owner's go, tester production run

## Phase 3 record

Task A (toggle): red on the parser fixture, the missing theme module and the missing button; green with 230 Vitest and 22 Playwright. The button's accessible name is a visually hidden span rather than an aria-label, because the layout gate records aria-labels and asserts the dark snapshot equals the light one; the reviewer judged the span the cleaner design. The inline script sits in head before any body content, proven on a production build. Baselines regenerated once for the header button; the reviewer's own diff matched the builder's (three added boxes per state, header siblings displaced, nothing else). Review: MERGE with two should-fixes carried into Task B (a test for a stored light choice on a dark system, and dropping the script's meta edit that made React insert a duplicate theme-color meta).

Task B (tokens): red on the flag hex test against the tempered values, on the manifest test once the tokens moved, and on the stripe assertions; green with 241 Vitest (90 contrast cases) and 24 Playwright. The three flag values render exactly in light and the yellow in dark, both dark blocks are written from one table, the dim token closes tech debt 31 at 3.88 light and 4.61 dark, the stripe rises the header children by one pixel (baselines regenerated once, the reviewer's structural diff confirmed y minus 1 only). Task A's two should-fixes landed first: the inline script leaves the theme-color metas to the toggle's mount effect (exactly two metas after a reload, proven on a production build), the stored-light-on-dark case is tested, and a storage listener now syncs tabs. Review: MERGE; one should-fix (the dark selected-answer outline at 2.71:1 on the card) and the visual calls (an ink-wash tint instead of the cool blue tint cards, spacing and full-bleed for the stripe, a lower-chroma dark blue) routed to Task C.

Task C (type and ornaments): red on the type test (8 of 9), the tint chroma test, the chosen-option classes, the halo class and the stripe geometry; green with 255 Vitest and 24 Playwright, no element added or removed in any baseline (03 to 05 byte-identical). Old Standard TT and Pinyon Script are self-hosted through next/font (no external request in a production build). Task B's fixes landed first: the dark chosen outline at 7.85, an ink-wash slate tint in both schemes, the tree header full-bleed on phones with a 16px clearance from md, the dark blue at 0.13 chroma, the halo at /60 (3.34). Review: FIX on two points: the dark banner label passed AA by 0.002 (the label's 90 percent opacity goes), and Pinyon Script's capital I reads as a J, so character names misread; the owner chose to move speaker names and the nav titles to italic serif and keep the script on the wordmark, the banner titles and the reflection header. The reviewer also rendered the drop cap's untested cases: a line opening with a glossed word gets no cap (a button is atomic to first-letter), logged as a follow-up (tech debt 35). C2 applied both: the label reads 5.13 in dark, the speaker names and nav titles are italic serif; review MERGE.

Task D (symbols): red on the motif contract tests, the placements and the calado token; green with 275 Vitest and 24 Playwright, baselines with only added boxes and their knock-on moves. Review: FIX on the drawings, with exact notes: the sampaguita read as a generic five-petal flower (jasmine is known by its closed teardrop buds and pointed star petals, and the garland strand is its most recognized image), the man read as wearing a jacket (a barong has a band collar, two embroidered bands from collar to hem, and side slits), the runner garland under beat 2 read as a section ending mid-story (moved to the vignette's final beat), badges top-aligned, and the calado trellis replaced by floral cutwork units. The reviewer also found that dev and e2e servers fetch the Google fonts at startup and once timed out (tech debt 36). D2 redrew all four: the garland is a strand of buds with a star blossom and a tassel, the man has a band collar and two embroidered pechera bands with side slits, the woman's panuelo has its fold, the badges lead the first line, the calado is floral cutwork in a half-drop; review MERGE, with the buds filled in E3 so they read as buds rather than leaves at 40px.

Task E (Rizal): red on the missing script, assets, header portrait, stacked card header and the service worker version; green with 294 Vitest and 24 Playwright. The engraved sepia treatment (grayscale, an ink-to-paper duotone, a fine line screen on the larger sizes, a vignette) is rendered by a committed script from the public domain source and re-renders byte-identical; the reviewer deleted the renders and reproduced them from source.jpg alone. The portrait is unreadable at 16px, so the sun stays the favicon and the portrait is the icon from 180 up; the manifest drops its SVG entry so installs use the portrait. The reflection card header is stacked (title and plate, then the tabs) and the title no longer wraps. The builder caught the brief's unsupported caption; the reviewer tightened it to the source's own words. Review: FIX on the caption and on a 320px header overflow, both in E3 with checksum and token-constant assertions; E3 also filled the garland's buds so they read as buds at 40px. Re-check: MERGE.

Results at the end of the plan: 297 Vitest tests (contrast 90 cases, the type map, the motif contract and placements, the calado, the portrait provenance), lint and typecheck clean, 25 Playwright specs across the iPhone, tablet, desktop and wide projects including the theme, stripe and 320px cases, the layout gate green on the plan 013 baselines.

## Phase 4: Review

One web commit and one docs commit, pushed and deployed from the CLI on the owner's go; the tester's production run at three widths in both schemes with the toggle, the fonts, the colors, the motifs, the portrait and the stripe is recorded in its report, with the reflection plate checked on a local mock build since production reflections are fallbacks until an LLM key exists. Docs: this plan, D40, tech debt 31 closed and 32 to 36 added, the web README, ui-references, SOURCE.md and CHECKSUMS.md under public/rizal.

## Phase 5: Retrospective

Five builder tasks and eight review rounds in one day, each review finding what tests could not: a meta duplicated by React, a 2.7:1 outline, a script capital that turned Isabel into Jsabel, a garland that ended the story mid-vignette, a man in a jacket rather than a barong, a caption that said more than its source. Two brief errors were the architect's own (a font the plan named and the brief replaced, and a caption date the source does not support); the builder caught one and the reviewer the other, which is the review chain working. What to keep: symbols get named data-motif values from the first draft, contrast pairs that matter on screen but are not tokens (a selected outline, a label at reduced opacity) go into the test before the palette moves, and the owner judges recognizability of cultural symbols, not the agents. What to fix next: the dev servers' Google font fetch (tech debt 36) and the six-way baseline regeneration this round needed (tech debt 33).
