# Plan 022: one bar on every page, and Rizal's full story

Status: reviewed 2026-12-29, to merge on the owner's word ("run the review first, if it approves merge it"), PR #35. Branch feat/life-page, from main after PR #34.

The owner, 2026-12-29:

- "why does the /chapters page have a slightly diofferent looking UI? it has a padding on the sides anbd the logo moves and other components"
- "the rizal section of the landing page, improve it better. Maybe add a title h1 kilalanin si [Full Name of Rizal] Jose Protacio... then a quick preview, then a button for the page where it will show rizal in full detail like his family, school, travel, love interests, etc."

## Phase 0: Setup

### Why the contents page looked different

The pages of the menu share one frame (components/SitePage.tsx). The contents page was older and drew its own: the bar sat inside the page's gutters, was not as wide as the window from 1280px, did not stay at the top while scrolling, and put the logo 16 to 40px away from where the other pages put it. Going from a page to the contents made the logo, the menu and the buttons jump.

### Decided without asking, for the owner to overrule

- The contents page keeps its three columns. Its frame changes: the bar is now the same bar as on every other page, in the same place, and the menu at its foot is the same band at the foot of the page (it was a row of links inside the middle column). On a phone the start button sits above that band.
- "Title h1": on the front page the name is set as large as a title but is an h2, because a page has one h1 and the front page's is its headline. On the life page the same name is the h1.
- The full story lives at /life, the Life entry of the menu, not at a new address.
- The front page's Rizal band no longer has a second "Start reading" button. Its button is "Read his full story". The start button stays at the top of the page and at the end of the life page.
- The full name is spelled "José Protacio Rizal Mercado y Alonso Realonda". "Protasio" is also seen in good sources.
- On a very wide screen the chapter list of the contents page is 576px wide, where it was 672px. Its three columns now sit in the same 72rem column as the bar, so the logo lines up with the parts list.

### Behaviors

1. Given a page of the menu and then /chapters, at 768, 1280 and 1920px wide, then the bar, the wordmark and the buttons are in the same place on both.
1b. Given /chapters at any width, then the menu at its foot is the same band, in the same place, as on a page of the menu, and it is the page's footer, not a part of the contents.
2. Given the front page, then the Rizal band is titled "Meet" and his full name, has a short preview, when he was born and died, and a button to /life.
3. Given /life, then the h1 is the same title, followed by the preview and links to the page's parts.
4. Given /life, then it tells his family (the eleven children in order, Rizal the seventh), schooling, travels, loves, writings and last days, each a named section, and ends in the five dates, a link for corrections and the start link.
5. Given a phone, then nothing on /life is wider than the screen and every link is at least 44px tall.
6. Given Tagalog, then every word of the above is in Tagalog.

### Facts (non-negotiable 1)

None of this text is a quotation and none of it carries a byline, so the span check does not apply. It is still about a real person, so every claim was checked by a second reader against sources on the web before it was built (Rizal's letter to Blumentritt of September 28, 1896, the Wikipedia articles on Rizal, his trial, Leonor Rivera and Josephine Bracken, and pieces in the Inquirer, Philstar and Vera Files). About 70 claims were checked. Said plainly: Britannica refused the request and no page of the National Historical Commission came up, so the check rests on those sources.

Corrected from the first draft:

- He offered to serve in Cuba in 1895, not 1896. The text now says only that the approval reached him at the end of July 1896.
- Josephine Bracken's adoptive father was blind, not going blind. She left Dapitan once and came back, and she left with Rizal in 1896; he was not taken from Dapitan.

Worded around a disagreement between sources:

- Leonor Rivera: "about ten years" (sources say eight or eleven); no year for her marriage (1890 or 1891).
- The charges: "rebellion, sedition and illegal association", the most common wording.
- The arrest in 1892: "within days" (July 6 or 7).
- Paciano "sent the money that kept him studying"; an uncle also helped.
- Suzanne Jacoby is left out: later research says the girl in Brussels was Suzanna Thil.

### Dependencies

PR #34 (the page shell). The Tagalog for 55 new strings needs the owner's approval (68 new keys; 13 are names, places or bare years, the same in both languages).

## Phase 1: Document

No new decision. Tech debt 64 is reworded (the life page now has its own content) and 65 added. Rollback: docs/rollback.md, "Plan 022".

## Phase 2: Plan

- [x] Tests first: the bar's place on the contents page, the front page's Rizal band, the life page's parts
- [x] The second reader's fact check, and the corrections
- [x] The life page and the front page's band
- [x] The contents page takes the shared bar
- [x] Second round: the contents page takes the shared foot band; a phone test for the life page
- [x] The contents layout baselines from the GitHub runner (three rounds: the wrapper box, then the foot band's boxes, then its picture)
- [x] An independent review by nine readers, and fixes for its two blockers and five more findings (third round below)
- [ ] A second review of those fixes
- [ ] The owner approves the Tagalog
- [ ] The owner tries the preview

## Phase 3: Implement

Red first. Unit: 7 tests failed (the front page's Rizal band 1, the life page 6). Browser: the bar test failed at all three widths; at 1280px the contents page's bar was 1232px wide starting at 24px instead of 1280px at 0, its wordmark 8px to the left, and it did not stay at the top; at 1920px the bar was 1600px wide and the wordmark 176px to the left.

Green: 539 unit tests pass; typecheck and lint are clean. In the browser 49 pass and 35 are skipped (each wide spec skips the widths it is not for). One fails locally as expected: the contents page's layout baseline on a phone, which has one more box around the columns and must be taken again from the GitHub runner.

What changed beyond the request, said plainly:

- The contents page's three columns now sit in the same 72rem column as the bar and every other page, so the logo still lines up with the parts list. On a very wide screen the chapter list is 576px wide where it was 672px. Three older tests that pinned the old positions were updated (the divider's place in the markup, the 600px minimum on a wide screen, and two counts of "Start reading" on the front page).
- The browser tests' own dev server failed to start twice on a font download; the suite was run against a dev server started by hand in mock mode.

### Second round, the same day: the foot of the contents page

Looking at the pages side by side after the bar was fixed, the menu at the foot of the contents page was still its own: a row of links in the middle column, where every other page has a band across the page.

Red first. Unit: 1 test failed (the menu was inside the main column). Browser: 4 failed, one per viewport (the contents page had no page footer). After the menu was moved, the three wider viewports still failed: the band sat 237, 322 and 517px above the foot of the frame, because the columns do not stretch. An auto top margin on the band fixed that.

Green: 539 unit tests pass. In the browser 55 pass and 35 are skipped. One fails locally as expected, the same phone baseline, which now also has the band at the foot.

The life page's phone test (e2e/life.spec.ts) was written after the page and passed on its first run. To show it can fail, one part's id was changed on purpose: the test failed at that part's link, and passed again once the id was restored.

Measured in a browser on the final code, not only tested:

- The bar on /, /works, /life, /talk, /quiz, /contact and /chapters at 320, 375, 768, 1024, 1280, 1440 and 1920px, in English and Tagalog: 84 comparisons against /works, 0 differences in the bar, the logo, the wordmark, the menu links or the buttons.
- The foot band on /chapters and /quiz at 375, 768 and 1440px: the same box, color and top line.
- The front page's Rizal band and the whole of /life at 320, 375, 768, 1024, 1280 and 1920px, light and dark, English and Tagalog (48 combinations): no sideways scroll, no link under 44px, one h1 and no skipped heading level, the lowest text contrast 5.12 to 1, every jump link brings its part's title onto the screen below the bar, and no part stays hidden after scrolling, jumping or scrolling back. With reduced motion nothing is hidden.
- From 1280px the two side columns of /chapters stop 32px below the bar when the page scrolls.
- An automated accessibility scan (axe 4.10: WCAG 2.1 A and AA, and best practices), run from outside the repo so no dependency was added: 40 scans of /, /life, /chapters, /works and /quiz in both themes, at 375 and 1440px, in both languages, found no violations. Two planted faults were reported, so the scan does bite. With motion on, the scanner flags only text below the screen that is waiting to slide in; none once it is shown.

Two sentences were reworded on my own reading, not from a newly opened source, so they are for the owner's reader to confirm (tech debt 65):

- "He studies in Barcelona and Madrid" became "He reaches Barcelona, then enrolls at the university in Madrid." He enrolled in Madrid, not in Barcelona.
- "a farming family" became "a prosperous farming family". The bare phrase could be read as a poor family; the biographies describe a well-off family that leased its land.

The Tagalog had no second reader, so I read all 55 drafts again as an editor and reworded 12. The kinds of fault: a pronoun that could point at the wrong person ("Nakatakda na siyang ikasal sa iba" read as if Rizal was to marry; it now names Segunda, and the same for Leonor, O-Sei-San and Josephine); "kung saan" used as English "where" (twice); "makisama" for "live with", which first means "get along with"; "inhinyerong Ingles ng tren"; "nagpatakbo ng klinika"; and a sentence that mixed "sa" and "ng" in one list. They are still drafts for the owner.

Found on the way: the project's dev script (next dev --turbopack) fails on this machine when Google serves font files from an address with several query parts, and the browser tests then report only that their server timed out. The suite was run against a server started without Turbopack. Tech debt 66.

### Third round, the same day: after the independent review

The review (Phase 4) found two faults that had to be fixed before a merge and five more worth fixing. Each fix is the one a second reviewer had tried in the running page, in Chromium and WebKit.

Red first, the tests before the fixes. Unit, 3 failed: the history entry of a jump to a part carried nothing ("expected undefined to deeply equal { __NA: true, ... }"); the fade-in still asked for 8 percent of a block's own height; the print rules did not cover the page's frame. Browser, 4 failed: a part of the contents page chosen from the parts list came to rest under the bar; after a jump to a part of the life page and a link to another page, Back showed the other page under the life page's address; a chapter row that took the keyboard's focus was under the bar; on a phone in Tagalog the front page's button to /life took the focus while its band was not drawn (opacity 0). A fifth browser test, for a link focused behind the phone's start bar, passed without any fix, because it measured against the button and not against the bar around it. Corrected, it failed by 12px without the fix and passes with it.

Green: 545 unit tests pass; typecheck and lint are clean. In the browser 63 pass and 41 are skipped (each spec skips the widths it is not for); none fails.

What changed:

- The life page's jump links. A plain link to a part makes a history entry that carries nothing, and the Next router ignores such an entry: Back to it from another page changed the address and left the other page on screen. The jump is still the browser's own; once it has happened, the new entry is given what the router keeps on the page's entries (components/life/LifeStory.tsx, keepRouterState).
- The contents page under its bars. From 1280px the bar stays on screen, new with this plan, so a part chosen from the parts list and a chapter row reached by keyboard now rest 80px down, clear of it. Below 1024px a row or the feedback link reached by keyboard now ends above the start button's bar; that fault was already on main.
- The fade-in (components/motion/Reveal.tsx) starts as soon as any part of a block is on screen. It asked for 8 percent of the block's own height, and a part of the life page is over 1400px tall on a small phone in Tagalog: up to 229px of empty band at the foot of the screen, and lines that vanished while still on screen.
- Printing. A block waiting to slide in printed as an empty band (175 of the life page's 785 words printed from the top of the page). Now every block prints, and the frame's flex columns print as plain blocks, which stops the foot band printing over the page's last lines.
- One Tagalog string, lifeWorks2: "na nilagyan niya ng mga tala" read as if Morga had annotated his own book; it now says "na nilagyan ni Rizal ng mga tala". This fault came from my own second read.
- Tests that could not fail were made to bite: the life page's jumps now check that the part is drawn, not only on screen; "nothing wider than the screen" also measures inside the page's main, which clips; the eleven siblings are checked in order, in both languages; a Tagalog reader's page is checked for left-over English.
- Left-overs: classes on the contents list that no longer did anything, and a comment that named the wrong file.

Checked outside the suite, on the fixed code: six walks (one jump; the same link twice; two parts with Back and Forward inside the page; a fresh load at a part's address; Enter from the keyboard, then Tab; a click with Ctrl held), each ending in a link to another page and Back, in Chromium and WebKit at 375px in Tagalog and 1440px in English: 24 of 24 as they should be. Printed to PDF from Chromium: the life page puts 814 words on paper in English (785 in its main) and 934 in Tagalog, on 5 sheets, with the corrections link and the start button clear of the foot band on the last; the contents page, the novels page and the front page still print.

## Phase 4: Review

Self review: every new word is in en.ts and tl.ts; the life page waits on no request; one h1 per page; the measurements and the automated accessibility scan above. Not checked: a real iPhone, and a person using a screen reader on the life page (the scan checks rules, not how the page reads aloud). The preview site is behind the owner's Vercel login, so only the owner can open it; the checks here ran on the same code in mock mode on the dev machine and on the GitHub runner.

The independent review, 2026-12-29, on the owner's word ("run the review first, if it approves merge it"). Nine readers, none of whom had seen the others' work: two fact checkers with different sources, a Tagalog editor, a code reviewer and a browser reviewer, and for each of the four a second reader who tried to disprove every finding and looked for what was missed. All nine are AI readers. None is a person, and none is a native reader of Tagalog. Its verdict on the code as it then stood: do not merge, two blockers.

- Facts: nothing on the page was contradicted. One checker weighed 48 claims against books and primary records (47 supported; the portrait's old caption could not be), the other 74 claims against institutions (72 supported, 2 contested). The second reader opened the sources again: the trial record, Rizal's memoir, Retana (1907), Craig (1913), the National Historical Institute's Filipinos in History and seven of the Commission's marker pages. The two contested claims are settled as wording: "about ten years" for Leonor Rivera sits inside what the sources say (eight to eleven), and "Philosophy and letters" is the textbooks' name for a year the university's archives file as the preparatory course in Theology and Law. Sites that refused automated reading: Britannica, the Official Gazette, the Commission's main site, the Inquirer, the University of Santo Tomas and the Ateneo's journal archive.
- Tagalog: 66 of the 68 strings were passed by both editors. One was a fault and is fixed (lifeWorks2, above). One is a small ambiguity left for the owner (lifeLove1Told, tech debt 65).
- Code: 12 findings, 11 confirmed. One was raised to a blocker by its second reader (a part's heading under the bar on the contents page, on a laptop screen).
- Browser: 9 findings, 7 confirmed, and 4 more found by the second reader. One was a blocker (Back after a jump on the life page).

Fixed before the merge: both blockers and the five findings in the third round above. Left as they are, each recorded: every page's tab title is "RizalAI" (tech debt 67, already so on main); three bands lose their card color to a class merge, which is how the front page has looked since 2026-12-27 (68, the owner's eye decides); keyboard focus under the top bar on the other pages at 1280px and wider (69, already so on main); small wraps and long lines (70); a reload in Tagalog can lose the reader's place (63).

A second, smaller review reads the fixes before the merge; its result is recorded below.

Not checked by anyone: a real iPhone, Safari before version 27, Firefox, a production build, print from Safari or Firefox, a person using a screen reader, and a person reading the page against a printed biography.

Knowledge share: a fact about Rizal is corrected in lib/i18n/en.ts and tl.ts only (keys starting with `life`); components/life/LifeStory.tsx just arranges them.

## Phase 5: Retrospective

Written 2026-12-29, before the merge.

- Went well: the independent review earned its cost. It found a fault no test of mine could see, because every test ended on the life page: Back from the next page. Having a second reader try each fix in two browsers meant the fixes that went in were already measured, and two of the first reviewers' fixes were corrected before they reached the branch (the scroll margin, and a print rule that would have replayed the title's entrance).
- Went badly: three of my tests could not fail (a part "on screen" while not drawn, a width measured outside the box that clips, and a focus test measured against the wrong box). A test is not done until it has been seen to fail. My own second read of the Tagalog put in one of the two faults the editors found: an edit to a translation needs its own second reader, however small. And the bar was made sticky on the contents page without asking what now lands under it.
- Still open: the owner has not said they tried the preview; the box stays unticked. No person has read the facts against a printed biography or the Tagalog as a native reader (tech debt 65). Tab titles (67) are worth a small change before the launch post.
