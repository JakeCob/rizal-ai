# Plan 030: what a shared link shows

Status: built, 2026-12-30. Decision D57. Pays the first half of docs/tech-debt.md, item 67.

## Phase 0: Setup

The owner shares the site by posting its address. Asked "so what now" on the day of the launch, I offered two small fixes, this one first because it changes how the owner's post looks, and the owner said "yes pls".

What was wrong: the pages sent a title and one shared description, and no preview tags. A site that builds a card from a pasted address (Facebook, Messenger, X, LinkedIn, most chat apps) found no picture and no text.

### Behaviors

1. Given any page, when a preview reader fetches it, then the head names the site, a title, a description, the page's own full address, and one picture with its full address, its size and a line that says what it shows.
2. Given a page of the menu, or the contents page, then its preview title is the page's name and the site's name, and its description is its own and no longer than 160 characters.
3. Given the Talk page, then its description says that Piso is an AI character, that the answers are written by AI, and that they are not Rizal's own words.
4. Given a lesson or practice, which name no preview of their own, then they send the site's.
5. Given the picture's address, then it answers with a JPEG, 1200 by 630, under 300 kB.
6. Given the repository, then the picture is cut from the owner's logo by the committed script, and its checksum is recorded with the icons'.
7. Given the build, then every page that was static is still static.

### Phases and what depends on what

One phase, web only. No change to the API, the contracts, the content, or any interface string.

## Phase 1: Document

D57 in DECISIONS.md. docs/tech-debt.md, item 67 rewritten for what is left. docs/rollback.md, Plan 030. .env.example names NEXT_PUBLIC_SITE_URL.

## Phase 2: Plan

- [x] Failing unit tests of the metadata and the picture (lib/site/share.test.ts)
- [x] lib/site/share.ts: the site's address, the picture, `siteMeta` for the root layout, `pageMeta` for a page's layout
- [x] The root layout and the six page layouts use them
- [x] The picture, rendered by scripts/render-logo.cjs, with its checksum
- [x] A production build, and the tags read from the built pages
- [x] A browser-level test that reads a page the way a preview reader does (e2e/share.spec.ts)
- [x] The whole unit and browser suites
- [ ] The owner posts the link and looks at the card

## Phase 3: Implement

Red: the test file could not load, because lib/site/share.ts did not exist. Green: the numbers are under Phase 4.

How it is built, for a reader who knows Python better:

- Next.js writes a page's head from a `metadata` object that a layout file exports. A layout's object applies to every page under it, and a page's own layout can replace parts of it.
- The preview tags do not follow the page's title by themselves, and a layout that sets them replaces all of its parent's, the picture included. So one function, `pageMeta`, builds a page's whole metadata from its title, its description and its path, and each of the six page layouts calls it. The root layout spreads `siteMeta`, which a lesson and practice inherit.
- `metadataBase` is the address Next.js puts in front of "/share/rizalai.jpg" and "/life". It is the public address, written once.
- The root layout loads the fonts, which a unit test cannot run. So the metadata lives in lib/site/share.ts, where a test can import it, and the test reads the layout's text to see that it is used.
- The picture: the whole logo, scaled to the card's height, in the middle of a ground of the logo's own edge color. The logo's ground is a little darker at its corners, so the square's side edges fade into the ground over 48px. Re-running the script left the seven icons byte for byte as they were.

Descriptions. Three are lines the site already shows (the contents page uses the front page's lead, Quiz and Contact use their own first line). Three are new and say only what the pages say: the two novels with their places and years, the span of the life page, and the Talk page's line with its label.

Scope check: nothing outside the layouts' metadata, the new lib/site folder, the render script and its checksum file, one line of the logo's test, the new tests and the docs.

Self review:

- Security: no input, no request. The site's address was already public.
- Performance: nothing is added to what a visitor's browser fetches or runs. The picture is fetched by preview readers only. The head grows by about 1.5 kB of tags.
- Non-negotiable 1: the Talk page's preview carries the label, and a test holds its three statements.

## Phase 4: Review

- Tests: 82 files, 962 unit tests pass (coverage 97.09, 93.65, 96.68, 98.1), typecheck and lint clean. The whole browser suite on the Turbopack dev server passed 144 with 79 skipped, four of them new.
- Build: 14 pages, the same static and dynamic split as before. The tags were read from the built front page, life page and Talk page: full addresses, the right title and description on each.
- Not seen: the card inside any app. The tags are what those apps read, and they were checked; how each app lays the card out was not.
- No feature flag: the tags are read by other sites only.
- No independent review.
- Knowledge share: in Next.js a child layout's `openGraph` replaces the parent's whole object, so a picture set at the root is lost on any page that sets its own preview title. Build the whole object in one function.

## Phase 5: Retrospective

Written before the merge.

- What went well: the built pages were read before anything was claimed. The unit tests hold the metadata objects, but only the build shows what Next.js writes from them, and that is where a lost picture would have shown.
- What went well: putting the picture in the script that already cuts the logo. Its checksum, its source record and its test came with it, and the icons were shown not to have moved.
- What I would do differently: item 67 sat in the list since plan 021 with "the owner wants a picture on shared links" as its trigger, and the site was shared for three days of testing before anyone pasted the address somewhere. A launch checklist should have "paste the address into a chat and look" on it.
- Still open, in item 67: nobody has seen the card inside an app, a lesson's card is the site's, and the words are English.

