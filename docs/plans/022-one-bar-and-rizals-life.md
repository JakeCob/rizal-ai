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
- [x] A second review of those fixes (three readers; not approved: one sentence of this plan and the Back fix in Firefox up to 159)
- [x] Fixes for the second review's two blockers (fourth round below)
- [x] A reader confirms that the two blockers are closed (approved on its fourth answer, at commit d67e68e; see Phase 4)
- [x] The owner approves the Tagalog (by the merge of 2026-12-29: told that a merge approves the Tagalog drafts, the owner answered "run the review first, if it approves merge it"; and the merge followed the review's approval)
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

The review (Phase 4) found two faults that had to be fixed before a merge and five more worth fixing. Each fix follows one that a second reviewer had tried in the running page in Chromium and WebKit (the print rules in Chromium only; the Tagalog string is the second editor's wording). Three differ a little from what was tried: the check on the history entry is `== null` in a React handler where `=== null` in a native listener was tried, the 5rem margin is on the part's heading as well as on the part, and the margin above the phone's start bar adds the phone's safe area to the 6rem that was tried.

Red first, the tests before the fixes. Unit, 3 failed: the history entry of a jump to a part carried nothing ("expected undefined to deeply equal { __NA: true, ... }"); the fade-in still asked for 8 percent of a block's own height; the print rules did not cover the page's frame. Browser, 4 failed: a part of the contents page chosen from the parts list came to rest under the bar; after a jump to a part of the life page and a link to another page, Back showed the other page under the life page's address; a chapter row that took the keyboard's focus was under the bar; on a phone in Tagalog the front page's button to /life took the focus while its band was not drawn (opacity 0). A fifth browser test, for a link focused behind the phone's start bar, passed without any fix, because it measured against the button and not against the bar around it. Corrected, it failed by 12px without the fix and passes with it.

Green: 545 unit tests pass; typecheck and lint are clean. In the browser 63 pass and 41 are skipped (each spec skips the widths it is not for); none fails.

What changed:

- The life page's jump links. A plain link to a part makes a history entry that carries nothing, and the Next router ignores such an entry: Back to it from another page changed the address and left the other page on screen. The jump is still the browser's own; once it has happened, the new entry is given what the router keeps on the page's entries (components/life/LifeStory.tsx, keepRouterState). This first form assumed the jump is made before a timer set in the click runs, which Firefox up to 159 does not do; the fourth round below reworks it.
- The contents page under its bars. From 1280px the bar stays on screen, new with this plan, so a part chosen from the parts list and a chapter row reached by keyboard now rest 80px down, clear of it. Below 1024px a row or the feedback link reached by keyboard now ends above the start button's bar; that fault was already on main.
- The fade-in (components/motion/Reveal.tsx) starts as soon as any part of a block is on screen. It asked for 8 percent of the block's own height, and a part of the life page is over 1400px tall on a small phone in Tagalog: up to 229px of empty band at the foot of the screen, and lines that vanished while still on screen.
- Printing. A block waiting to slide in printed as an empty band (175 of the life page's 785 words printed from the top of the page). Now every block prints, and the frame's flex columns print as plain blocks, which stops the foot band printing over the page's last lines.
- One Tagalog string, lifeWorks2: "na nilagyan niya ng mga tala" read as if Morga had annotated his own book; it now says "na nilagyan ni Rizal ng mga tala". This fault came from my own second read.
- Tests that could not fail were made to bite: the life page's jumps now check that the part is drawn, not only on screen; "nothing wider than the screen" also measures inside the page's main, which clips; the eleven siblings are checked in order, in both languages; a Tagalog reader's page is checked for left-over English.
- Left-overs: classes on the contents list that no longer did anything, and a comment that named the wrong file.

Checked outside the suite, on the fixed code, in Chromium and WebKit at 375px in Tagalog and 1440px in English: 24 checks, all as they should be. Four walks each end in a link to another page and Back (one jump; the same link twice; two parts with Back and Forward inside the page; a jump made after the address of the open page was moved to another part). The other two never leave the page: Enter on a link and then Tab goes into the part, and a click with Ctrl held leaves the entry as it was. This paragraph first said that all six ended in Back and that one began with a fresh load, which was more than my script did; the second review caught it (Phase 4) and ran all six to the end itself. Printed to PDF from Chromium: the life page puts 814 words on paper in English (785 in its main) and 934 in Tagalog, on 5 sheets, with the corrections link and the start button clear of the foot band on the last; the contents page, the novels page and the front page still print.

### Fourth round, the same day: after the second review

The second review (Phase 4) did not approve. It had two blockers: a sentence of this plan that said more was checked than was (corrected in the paragraph above), and the Back fix in Firefox.

The fault. The third round's handler read the router's state in the click and wrote it onto the new entry from a timer, on the belief that the browser has made its jump by then. Chromium, WebKit and Firefox from 160 do. Firefox up to 159, which includes the extended support release 153, makes the jump after that timer. There the timer ran on the entry being left, so the new entry stayed bare and Back from another page was as broken as before. Worse, on the next jump the timer found that bare entry and wrote an empty state onto it. Next takes a write without its own mark for a move of its own: the address bar then named the earlier part while the new one was on screen, and Back between parts loaded the whole page again. Those two faults were not on main before the third round.

Red first. Unit, 2 failed of 33 in app/menu-pages.test.tsx: with the jump held back until the click's timers had run, the new entry carried nothing ("expected undefined to deeply equal { __NA: true, ... }"), and so did an entry made with no link clicked. A third unit test, added after the closing read (Phase 4), fails on the old handler for the regression itself: on an entry found bare it wrote an empty state ("expected null to deeply equal { __NA: true, ... }"). Browser, 1 failed of 5 in e2e/life.spec.ts against the third round's code: a part's address put in the address bar of the open page, a link to the novels, Back, and the novels stayed on screen. In Firefox 153.9 ESR the third round's code failed three of the four walks named below (the same link twice came out right).

What changed (components/life/LifeStory.tsx): the page remembers what the router keeps on its entries, and gives it to any entry it finds without it. It looks when the page opens, on the click, on the browser's own hashchange event (which comes after the jump in every engine), and from two timers after the click, the second of which covers the same link clicked twice in Firefox up to 159, where no hashchange comes. It never writes a state it has not read from the router. This is the fix the second review's browser reader proposed and tried by putting its logic into the running page in six browsers (Chromium, WebKit, Playwright's Firefox 155 and stock Firefox 153.9 ESR, 159.0 and 162.0.2). Its third reader then tried it as a file change in five of them (not Firefox 155). It also closes two rarer paths the review found: a part's address typed into the address bar, and a part link clicked before the page's scripts have run.

Green: 548 unit tests pass (547 before the third test above; coverage then 95.84, 91.15, 96.07, 97.5); typecheck and lint are clean. In the browser 65 pass and 41 are skipped; none fails. Also new in this round: a browser test for a chapter row that takes the keyboard's focus under the phone's start bar, which the second review found missing (seen to fail by 78px with the rows' bottom margin removed).

Checked outside the suite, on this round's code. Firefox 153.9 ESR, 159.0 and 162.0.2 (stock builds driven with geckodriver, 1440px, English), four walks each, all right: one jump, a link to another page and Back; two jumps and Back twice inside the page with no reload; the same link twice, a link away and Back; six jumps in a row, each with its own address and the router's state. The same script on the third round's code in 153.9 ESR showed the three faults above (the novels left on screen after Back; the earlier part's address after 3 of 6 jumps; a reload on Back). Chromium and WebKit, the second review's own eight walks at 375px in Tagalog and 1440px in English: 32 of 32 right, and its early click walk is right in both. Not checked in Firefox: anything but these Back walks on /life, Firefox for Android, and a click by a person's hand (every reader used automation).

## Phase 4: Review

Self review: every new word is in en.ts and tl.ts; the life page waits on no request; one h1 per page; the measurements and the automated accessibility scan above. Not checked: a real iPhone, and a person using a screen reader on the life page (the scan checks rules, not how the page reads aloud). The preview site is behind the owner's Vercel login, so only the owner can open it; the checks here ran on the same code in mock mode on the dev machine and on the GitHub runner.

The independent review, 2026-12-29, on the owner's word ("run the review first, if it approves merge it"). Nine readers: five who did not see each other's work (two fact checkers with different sources, a Tagalog editor, a code reviewer and a browser reviewer) and, for each of the four subjects, a second reader who was given the findings, tried to disprove each one and looked for what was missed. All nine are AI readers. None is a person, and none is a native reader of Tagalog. Its verdict on the code as it then stood: do not merge, two blockers.

- Facts: nothing on the page was contradicted. One checker weighed 48 claims against books and primary records (47 supported; the portrait's old caption could not be), the other 74 claims against institutions (72 supported, 2 contested). The second reader opened the sources again: the trial record, Rizal's memoir, Retana (1907), Craig (1913), the National Historical Institute's Filipinos in History and seven of the Commission's marker pages. The two contested claims are settled as wording: "about ten years" for Leonor Rivera sits inside what the sources say (eight to eleven), and "Philosophy and letters" is the textbooks' name for a year the university's archives file as the preparatory course in Theology and Law. Sites that refused automated reading: Britannica, the Official Gazette, the Commission's main site, the Inquirer, the University of Santo Tomas and the Ateneo's journal archive.
- Tagalog: 66 of the 68 strings were passed by both editors. One was a fault and is fixed (lifeWorks2, above). One is a small ambiguity left for the owner (lifeLove1Told, tech debt 65).
- Code: 12 findings, 11 confirmed. One was raised to a blocker by its second reader (a part's heading under the bar on the contents page, on a laptop screen).
- Browser: 9 findings, 7 confirmed, and 4 more found by the second reader. One was a blocker (Back after a jump on the life page).

Fixed before the merge: both blockers and the five findings in the third round above. Left as they are, each recorded: every page's tab title is "RizalAI" (tech debt 67, already so on main); three bands lose their card color to a class merge, which is how the front page has looked since 2026-12-27 (68, the owner's eye decides); keyboard focus under the top bar on the other pages at 1280px and wider (69, already so on main); small wraps and long lines (70); a reload in Tagalog can lose the reader's place (63).

The second review, the same day, of the third round's five commits. Three AI readers: a code reader and a browser reader who did not see each other's work, then a third who was given both reports, tried to disprove each finding and gave the verdict. Its verdict: do not approve yet, two blockers.

- Code: no fault found in the code or tests of the five commits. It saw the new tests fail on the old sources (3 unit, 5 browser), ran the suites (545 unit; 63 browser passed, 41 skipped), and put faults back one at a time: 17 of 19 caught by the unit tests, 10 of 14 by the browser tests. Its blocker was in this plan: the paragraph on what was checked outside the suite said that six walks each ended in a link to another page and Back, one of them after a fresh load. My script did that for 12 of its 24 checks, and its "fresh load" was a change of address inside the open page. The reader ran all six walks to the end itself, on the dev server and on a production build: 24 of 24. The third reader added a walk from a true fresh load, also right. The sentence is corrected above. It also found two sentences that said a little more than happened (how closely each fix followed the one tried, and how independent the nine readers were), a wrong quotation of a Tagalog line in tech debt 65, and a missing test; all four are corrected.
- Browser: in Chromium and WebKit all five fixes held and nothing else moved (the same boxes and pictures before and after at four widths, except the corrected Tagalog line). It then fetched Firefox, which nobody had tried: in 153.9 ESR, 155, 158 and 159 the Back fix did not work and added two faults; 160 and 162.0.2 were right. That is the fourth round above.
- Left as they are, each recorded in tech debt 71: in Firefox a button can take the keyboard's focus while its block is not drawn yet; the dark theme's pale text reaches paper; both are older than this plan.

Fixed before the merge: both of its blockers (fourth round above).

The closing read, the same day: one more AI reader, given the three new commits and asked to show that either blocker was still open. On the Firefox blocker: closed. It walked /life fifteen ways in Firefox 153.9 ESR, 159.0 and 162.0.2 with its own script: all right on the new code in all three; on the third round's code 14 of the 15 had a wrong step in 153.9 ESR, all 15 in 159.0 and 2 (the walks with no click) in 162.0.2. In Chromium and WebKit, seventeen walks (thirteen of the same and four others): in sixteen, every step the script judged (address, page on screen, router state) was right on the new code; the seventeenth is the hand-typed walk of the nit below, which leaves the life page on screen under another page's address on both codes. Against the third round's code two things had moved: the two walks with no click went from wrong to right, and that hand-typed walk got worse. (These sentences are that reader's own wording, from its third answer. Mine said "found nothing moved in Chromium or WebKit", which was false; its own first wording counted the hand-typed walk among those that were right.) On the plan's sentence: the corrected paragraph matched my script, but the fourth round as I first wrote it held a new false statement, that the third reader had tried the fix as a file change "in six browsers". It was five; six was the browser reader's trial by injection. So its verdict was again do not approve, for that one sentence. It is corrected above. The same read found that "Firefox beyond the Back walks" in the list below left out a run the browser reader had made, that tech debt 71 called two things older than this plan that are not, and that no test in the suite failed on the regression itself; all three are corrected (the third by the unit test named in the fourth round). One nit of its own is left and recorded in tech debt 71: the state the page remembers can be written onto another page's entry, on a walk that needs an address with a "#" typed by hand on another page.

The pull request records whether that reader, shown the corrections, then approved. It did, on its fourth answer, at commit d67e68e, and the pull request was merged at that commit. (Added after the merge, with the page titles change.)

Not checked by anyone: a real iPhone, a real Safari in any version (WebKit here is Playwright's build on Linux), Firefox beyond the Back walks on /life and runs of the contents page, the keyboard's focus and the fade-in in Playwright's Firefox 155 by the second review's browser reader and third reader, the project's own Turbopack production build other than by Vercel's check (the production build the second review walked was made with webpack), print from Safari or Firefox, a person using a screen reader, and a person reading the page against a printed biography.

Knowledge share: a fact about Rizal is corrected in lib/i18n/en.ts and tl.ts only (keys starting with `life`); components/life/LifeStory.tsx just arranges them.

## Phase 5: Retrospective

Written 2026-12-29, before the merge.

- Went well: the independent review earned its cost. It found a fault no test of mine could see, because every test ended on the life page: Back from the next page. Having a second reader try each fix in two browsers meant the fixes that went in were already measured, and two of the first reviewers' fixes were corrected before they reached the branch (the scroll margin, and a print rule that would have replayed the title's entrance).
- Went badly: three of my tests could not fail (a part "on screen" while not drawn, a width measured outside the box that clips, and a focus test measured against the wrong box). A test is not done until it has been seen to fail. My own second read of the Tagalog put in one of the two faults the editors found: an edit to a translation needs its own second reader, however small. And the bar was made sticky on the contents page without asking what now lands under it.
- Added after the second review: I wrote a fix that rests on the order of two events in the browser and tried it in two engines, then wrote down more than my script had checked. The second review caught both. Then, in the fourth round's own account of the fix, I gave one reader's count of browsers to another, and in my account of the closing read I wrote "nothing moved" where two things had; the closing reader caught both. Where a reader has given its own sentence for what it did, the plan now uses that sentence. A fix that depends on timing is tried in every engine a visitor may use, and a sentence about a check is written from the script's output, not from memory of what it was meant to do.
- Still open: the owner has not said they tried the preview; the box stays unticked. No person has read the facts against a printed biography or the Tagalog as a native reader (tech debt 65). Tab titles (67) are worth a small change before the launch post.
