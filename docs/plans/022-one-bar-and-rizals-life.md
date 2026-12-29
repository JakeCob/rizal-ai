# Plan 022: one bar on every page, and Rizal's full story

Status: in progress, 2026-12-29. Branch feat/life-page, from main after PR #34.

The owner, 2026-12-29:

- "why does the /chapters page have a slightly diofferent looking UI? it has a padding on the sides anbd the logo moves and other components"
- "the rizal section of the landing page, improve it better. Maybe add a title h1 kilalanin si [Full Name of Rizal] Jose Protacio... then a quick preview, then a button for the page where it will show rizal in full detail like his family, school, travel, love interests, etc."

## Phase 0: Setup

### Why the contents page looked different

The pages of the menu share one frame (components/SitePage.tsx). The contents page was older and drew its own: the bar sat inside the page's gutters, was not as wide as the window from 1280px, did not stay at the top while scrolling, and put the logo 16 to 40px away from where the other pages put it. Going from a page to the contents made the logo, the menu and the buttons jump.

### Decided without asking, for the owner to overrule

- The contents page keeps its three columns. Only its bar changes: it is now the same bar as on every other page, in the same place.
- "Title h1": on the front page the name is set as large as a title but is an h2, because a page has one h1 and the front page's is its headline. On the life page the same name is the h1.
- The full story lives at /life, the Life entry of the menu, not at a new address.
- The front page's Rizal band no longer has a second "Start reading" button. Its button is "Read his full story". The start button stays at the top of the page and at the end of the life page.
- The full name is spelled "José Protacio Rizal Mercado y Alonso Realonda". "Protasio" is also seen in good sources.

### Behaviors

1. Given a page of the menu and then /chapters, at 768, 1280 and 1920px wide, then the bar, the wordmark and the buttons are in the same place on both.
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

PR #34 (the page shell). The Tagalog for about 70 new strings needs the owner's approval.

## Phase 1: Document

No new decision. Tech debt 64 is reworded (the life page now has its own content) and 65 added. Rollback: docs/rollback.md, "Plan 022".

## Phase 2: Plan

- [x] Tests first: the bar's place on the contents page, the front page's Rizal band, the life page's parts
- [x] The second reader's fact check, and the corrections
- [x] The life page and the front page's band
- [x] The contents page takes the shared bar
- [ ] The contents layout baselines from the GitHub runner
- [ ] The owner approves the Tagalog
- [ ] The owner tries the preview

## Phase 3: Implement

Red first. Unit: 7 tests failed (the front page's Rizal band 1, the life page 6). Browser: the bar test failed at all three widths; at 1280px the contents page's bar was 1232px wide starting at 24px instead of 1280px at 0, its wordmark 8px to the left, and it did not stay at the top; at 1920px the bar was 1600px wide and the wordmark 176px to the left.

Green: 539 unit tests pass; typecheck and lint are clean. In the browser 49 pass and 35 are skipped (each wide spec skips the widths it is not for). One fails locally as expected: the contents page's layout baseline on a phone, which has one more box around the columns and must be taken again from the GitHub runner.

What changed beyond the request, said plainly:

- The contents page's three columns now sit in the same 72rem column as the bar and every other page, so the logo still lines up with the parts list. On a very wide screen the chapter list is 576px wide where it was 672px. Three older tests that pinned the old positions were updated (the divider's place in the markup, the 600px minimum on a wide screen, and two counts of "Start reading" on the front page).
- The browser tests' own dev server failed to start twice on a font download; the suite was run against a dev server started by hand in mock mode.

## Phase 4: Review

Self review: every new word is in en.ts and tl.ts; the life page waits on no request; one h1 per page; links are 44px tall; no sideways scroll at 375px or 1440px in either language. Not checked: a real iPhone, and a screen reader's reading of the life page.

Knowledge share: a fact about Rizal is corrected in lib/i18n/en.ts and tl.ts only (keys starting with `life`); components/life/LifeStory.tsx just arranges them.

## Phase 5: Retrospective

To be written after the owner has seen the preview.
