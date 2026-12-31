# Decisions

Architecture decision log for RizalAI. One entry per decision, newest at the bottom. A decision is changed by adding a new entry that supersedes it, never by editing the old one. Status is one of proposed, accepted, superseded.

Format: context (what forced the choice), decision, consequences (what we now have to live with).

Grilling session: 2026-09-17. Architecture doc approved by the owner: 2026-09-17.

---

## D01. Learners drill modern Tagalog written by us, not the 1909 translation

Status: accepted, 2026-09-17

Context: the only public-domain Tagalog Noli is Pascual Poblete's 1909 translation, which uses pre-reform orthography ("manga", "nang") and period syntax. Learners drilling it would learn spellings that are wrong today.

Decision: authored vignettes and exercises are our own modern-Tagalog adaptation of each scene. Poblete's text appears only on the "In Rizal's voice" card, labeled as a 1909 translation, next to Rizal's Spanish and Derbyshire's English.

Consequences: the drilled text never carries Rizal's byline, so it is not bound by the no-hallucination rule. We never present modernized Poblete as Rizal's text. Any future normalized variant gets its own text_variant and its own label.

## D02. The reflection is bilingual, Tagalog first, one structured call

Status: accepted, 2026-09-17

Context: a lesson-one learner cannot read a Tagalog paragraph, but the product's identity is Tagalog. Two calls would double cost and let the versions drift. English-first would produce translated-English Tagalog, which the owner defined as a failure.

Decision: one structured LLM call returns {tl, en, quoted_spans}. The Tagalog is written first with retrieved Rizal-era passages as style context, then the English rendering. The card shows a toggle.

Consequences: prompt design must enforce Tagalog-first ordering. The judge scores the Tagalog, not the English.

## D03. A byline attaches to spans, and every span must be verbatim

Status: accepted, 2026-09-17

Context: the non-negotiable is no hallucinated Rizal, but the reflection is generated prose in Rizal's persona.

Decision: the card header reads "In Rizal's voice" with a visible note that the reflection is generated from cited passages. Inside it, only quoted spans carry the byline. A validator confirms each quoted span is a verbatim substring of its cited source_passages row before the row can be published.

Consequences: a failed validation regenerates once, then falls back to a passage-only card. The rule is enforced by code, not by the prompt.

## D04. Reflection is prefetched at lesson start and cached per lesson version

Status: accepted, 2026-09-17

Context: the card is the end-of-lesson reward. A skeleton at that moment breaks the experience. Personalized reflections would kill the cache.

Decision: the client requests the reflection when the lesson opens. Cache key is sha256 of (kind, lesson_id, lesson_version, prompt_version, model). Every learner sees the same reflection for a lesson version.

Consequences: reflections are reviewable and cost is a one-time event per lesson version. Personalization is a later feature with a separate cache scope.

## D05. Corpus MVP is Noli only, schema built for all four works

Status: accepted, 2026-09-17

Context: a public-domain Tagalog Fili is doubtful and the 20th-century Tagalog translations of the essays and letters are almost certainly still under copyright.

Decision: ingest Noli in Spanish, Poblete Tagalog, and Derbyshire English. source_passages carries work, language, translator, and license_note so the other works slot in later. A passage may exist with no Tagalog variant.

Consequences: licensing is checked per work before ingest, never after. The retriever must handle missing language variants.

## D06. Supabase Auth with anonymous sign-in from day one

Status: accepted, 2026-09-17

Context: progress must persist from the first lesson, and a sign-up wall before the first lesson kills conversion.

Decision: the first tap creates an anonymous auth.users row. Email or Google linking later keeps everything.

Consequences: users.id equals auth.users.id. Row Level Security works from day one. No homegrown device-ID scheme to migrate.

## D07. Authored spine lives as YAML in the repo, seeded to Postgres

Status: accepted, 2026-09-17

Context: content needs diff-based review and history like code, and progress rows need stable exercise IDs to point at.

Decision: one YAML file per lesson under content/, validated by Pydantic, seeded to units, lessons, and exercises tables. lesson_version is a content hash.

Consequences: the DB copy is what the API serves. Editing content is a PR. Exercise IDs are stable across seeds by being declared in the YAML.

## D08. Monorepo

Status: accepted, 2026-09-17

Context: one person, one product, two runtimes.

Decision: apps/api, apps/web, content/, packages/contracts, evals/, docs/. Pydantic models export JSON Schema; the web app generates TypeScript types from it.

Consequences: one PR per feature across both sides. Railway and Vercel each deploy a subfolder.

## D09. LLM default is Claude Opus 5 behind an interface, with an open-model eval harness

Status: accepted, 2026-09-17

Context: the owner wants open-source options explored, and Tagalog prose quality is non-negotiable. Open models lag on 19th-century register and have not been sampled.

Decision: claude-opus-5 via the Anthropic Python SDK is the default, behind an LLMClient protocol. evals/reflection holds 5 Noli passages and a rubric. A script runs Claude, SEA-LION v3, and Qwen 3 through a hosted provider; the owner grades blind. Provider is a config value.

Consequences: switching is an env var and a cache bust. The decision is made with samples in hand.

## D10. Embeddings are bge-m3, hosted, dense plus sparse

Status: accepted, 2026-09-17, supersedes the Voyage choice made earlier in the same session

Context: this is the layer where open source costs nothing to choose. bge-m3 has real Tagalog coverage and produces dense and sparse vectors in one pass, replacing a bolted-on full-text search hybrid.

Decision: bge-m3 through a hosted inference API. Dense vector in pgvector, sparse weights in jsonb, model name and dimension stored per row.

Consequences: re-indexing to another model is a script. The API process carries no model weights.

## D11. Web on Vercel, API on Railway, Postgres on Supabase

Status: accepted, 2026-09-17

Context: Supabase is required for Auth, RLS, and pgvector, so a Railway Postgres would be a second database. Vercel is the zero-config path for Next.js and gives PR preview URLs for phone review.

Decision: three vendors, each doing the one thing it is best at.

Consequences: three dashboards. Preview URLs per PR for reviewing a mobile UI.

## D12. TTS is pre-rendered at seed time, engine chosen by a bake-off

Status: accepted, 2026-09-17

Context: every vignette line needs audio, lines are known at seed time, and the 200ms transition budget cannot absorb a TTS call.

Decision: a seed script renders each line once into Supabase Storage keyed by content hash. A TTSClient protocol has adapters for MMS-TTS Tagalog, XTTS v2, and Google fil-PH. A bake-off script renders 3 lines with each; the owner picks by ear on a phone.

Consequences: no TTS in the request path. Re-rendering after the bake-off is cheap because of hash keying.

## D13. Exercise types at MVP: sentence_assembly, translate_line, listen_tap, comprehension_mc

Status: accepted, 2026-09-17

Context: word-picture matching needs an illustration per vocab item, a pipeline that does not exist.

Decision: four text and audio types. The exercise payload is a discriminated union on type.

Consequences: word_picture is a new variant later, not a schema change.

## D14. Thin client: the browser calls FastAPI, the whole lesson is fetched at start

Status: accepted, 2026-09-17

Context: the 200ms transition budget, the owner's depth in Python over Next.js, and the risk of business logic in two languages.

Decision: Next.js is a static shell. Client components use TanStack Query to call FastAPI with the Supabase JWT. The runner fetches the entire lesson once; every transition is local state. The browser never queries tables.

Consequences: Next.js server features go mostly unused. FastAPI is the only thing that touches Postgres.

## D15. Server-authoritative progress with per-attempt events and a transactional completion

Status: accepted, 2026-09-17

Context: XP must be trustworthy and a refresh mid-lesson must not lose everything, but every tap cannot wait on a round trip.

Decision: each answer POSTs an exercise_attempts row, fire and forget. Grading is local against the shipped answer key. Lesson completion is one transaction that re-grades attempts, awards XP, updates streak and hearts, upserts user_progress, and seeds review_queue.

Consequences: the client never persists a number it computed. The answer key ships to the client.

## D16. Hearts: 5, minus 1 per wrong answer, lazy regen 1 per 4 hours, zero ends the lesson

Status: accepted, 2026-09-17

Decision: regen is computed on read from hearts and hearts_updated_at. At zero the runner exits to a practice-to-refill screen that plays a review_queue session and refills to full.

Consequences: no cron. The practice flow reuses the SRS.

## D17. Streak extends on the first completion of the learner's local day

Status: accepted, 2026-09-17

Decision: users.timezone is captured from the browser on first session. The server computes the local date at completion. Increment if last_activity_date is yesterday, reset if older, no-op if today. Freezes and repair are out of scope.

Consequences: a Manila learner at 11pm keeps their streak.

## D18. Spaced repetition is FSRS

Status: accepted, 2026-09-17

Decision: py-fsrs with default parameters. review_queue rows carry stability, difficulty, last_review, reps, lapses, state.

Consequences: better retention modeling than SM-2 at the cost of a few more columns.

## D19. Passage alignment is one row per language paragraph with an optional group id, aligned manually where pinned

Status: accepted, 2026-09-17

Context: Poblete's paragraphs do not map 1:1 to Rizal's or Derbyshire's. Automated alignment errors would put the wrong Spanish under a Tagalog line on the byline card.

Decision: source_passages rows are (work, language, chapter, paragraph_index). passage_group_id links aligned rows. Only passages a lesson pins are hand-aligned at MVP.

Consequences: automated alignment is a later script that fills group ids, never a blocker.

## D20. Character tags are LLM-generated at ingest, marked by source, hand-corrected where pinned

Status: accepted, 2026-09-17

Decision: ingest tags each passage (characters, setting, speaker) against a fixed character list per work, stored in tags jsonb with tag_source. Pinned passages get reviewed and set to human.

Consequences: retrieval filters can use tags without trusting them for the byline.

## D21. Quality gate: citation validator (hard), judge score (threshold), one-command reject

Status: accepted, 2026-09-17

Decision: after generation, the validator runs (D03), then a judge call scores register and naturalness, stored on the cache row. Below threshold falls back to passage-only. A CLI lists rows with scores and rejects one, busting the cache.

Consequences: the first deliverable is fully automated with a human lever. Threshold is set after the first 10 generations are hand-reviewed.

## D22. FastAPI uses the service role with explicit user scoping; RLS stays on for the browser client

Status: accepted, 2026-09-17

Decision: FastAPI verifies the Supabase JWT, extracts user_id, and scopes every progress query in code. Connection pool via asyncpg and SQLAlchemy. RLS policies still exist so the browser's Supabase client (auth and Storage only) cannot read another user's rows.

Consequences: one rule, the browser never queries tables. A missed scope in code is a bug the tests must catch.

## D23. Tests from day one: pytest, Vitest, one Playwright play-through at 375px, GitHub Actions

Status: accepted, 2026-09-17

Decision: pytest against a Postgres service container with pgvector. Vitest with Testing Library for the runner state machine. One Playwright test in an iPhone viewport plays the lesson against a mock API and asserts XP and streak. 80 percent coverage gate on both sides. LLM and TTS mocked in CI; nightly real eval.

Consequences: the first deliverable's definition of done is an executable test.

## D24. Migrations are Alembic, owned by the API, run on Railway deploy

Status: accepted, 2026-09-17

Decision: Alembic autogenerates from SQLAlchemy models. The Railway start command runs upgrade head before uvicorn. RLS policies are plain SQL inside Alembic migrations. Supabase Auth's schema is untouched.

Consequences: one migration history.

## D25. PWA at MVP is an installable shell only

Status: accepted, 2026-09-17

Decision: manifest, icons, app-shell service worker. No offline lessons.

Consequences: Add to Home Screen works. Offline sync of attempts against server-authoritative state is a later feature.

## D26. Minor conventions

Status: accepted, 2026-09-17

UI chrome is English. Placeholder locked lessons are real rows with published false. uv for Python, pnpm for the web app. No em dashes in user-facing copy, comments, or docs.

## D27. Frontend stays Next.js App Router in apps/web

Status: accepted, 2026-09-17

Context: a later message asked for "just React" in a web/ folder. Asked directly, the owner confirmed the Next.js decision stands.

Decision: D08 and D14 unchanged.

## D28. UI references studied; design direction proposed

Status: proposed, 2026-09-17

Context: the owner asked for a study of Duolingo, LingQ, 80 Days, Brilliant, Bunpro, and Memrise. Findings are in docs/ui-references.md.

Decision: borrow generic patterns only (progress bar, bottom call to action, feedback sheet, vertical path, line-by-line reveal, tap-word gloss, tile bank). No assets, mascots, brand colors, or commercial fonts. Proposed direction: Nunito for UI, a serif for historical passage layers, deep indigo primary, ochre accent, paper cream card surface.

Consequences: the direction is the working default for the scaffold until the owner approves or changes it.

## D29. Corpus availability corrected: more of Rizal is public domain than D05 assumed

Status: accepted, 2026-09-17, amends D05

Context: during the ingest work, a search of Project Gutenberg found public-domain editions that the grilling session assumed did not exist. Verified ids: Noli in Spanish 47584, Tagalog (Poblete) 20228, English (Derbyshire) 6737. Fili in Spanish 30903, Tagalog 47629, English (Derbyshire, The Reign of Greed) 10676. Essays: Filipinas dentro de cien años in Spanish 14839 and English 35899, The Indolence of the Filipino in English 6885. Letter to the women of Malolos in Tagalog 17116.

Decision: the MVP corpus stays Noli only (the scaffold ingests all three languages), but the licensing check in D05 is already answered for the Fili and those essays: they are public domain on Gutenberg and can be ingested in a later plan by adding EditionSpec entries. Modern Tagalog translations of the essays and letters remain out of scope for copyright reasons.

Consequences: a Tagalog Fili lane is possible without a licensing question. Chapter counts differ between editions (docs/tech-debt.md item 10), so cross-language alignment stays manual for pinned passages.

## D30. Dev environment facts

Status: accepted, 2026-09-17

Docker is unavailable on the dev machine and pnpm 11 refuses Node 20. Postgres 16 with pgvector 0.8.6 was installed through apt and runs on localhost:5432. Node 22 LTS is installed under /opt/node22 and linked into /usr/local/bin; pnpm 9.15 is activated through corepack. CI uses a pgvector service container and Node 22, so local and CI match.

## D31. Review sessions and the practice-to-refill rule

Status: accepted, 2026-09-17

Context: D16 says zero hearts ends the lesson into a practice-to-refill flow, but did not define a session.

Decision: a practice session is the run of review answers within a 30 minute window. Every tenth answer in a session refills hearts to five. Review answers are recorded as exercise_attempts rows with kind = review, which is what the count reads. Completion of a lesson only counts attempts made after the previous completion, so a lesson cannot be re-completed for XP without playing it again.

Consequences: the refill is server-side and cannot be triggered by the client alone. The 30 minute window is a constant in progress/review.py, easy to tune.

## D32. LLM calls go through OpenRouter

Status: accepted, 2026-09-17, amends D09

Context: the owner chose OpenRouter as the gateway. Its live catalog (checked 2026-09-17) serves anthropic/claude-opus-5 with structured outputs at the same per-token price as the direct API, plus the Qwen 3.x family. It does not list SEA-LION and it has no embedding models.

Decision: LLM_PROVIDER=openrouter is the production setting, with LLM_MODEL defaulting to anthropic/claude-opus-5. The adapter is OpenAI-compatible chat completions over httpx with a strict JSON schema response_format built from the Pydantic model, so the same client runs any model for the blind eval by changing one string. The direct Anthropic adapter stays as an alternative. Embeddings stay on DeepInfra (D10). SEA-LION drops out of the eval unless a host for it appears; the first eval compares Claude and Qwen.

Consequences: one key for every LLM call. Prompt caching and refusal fallbacks of the direct API are not used; if reflection cost ever matters, the cache in generated_content_cache already makes each lesson version a one-time call.

## D33. Railway Postgres, API-issued sessions, bucket audio: Supabase leaves the stack

Status: accepted, 2026-09-17, supersedes D06 and D11 in part, amends D12 and D22

Context: the owner asked whether a Postgres service in the Railway project is better than Supabase. Reviewing what Supabase was actually doing: pgvector (Railway has it), Row Level Security (unused, the browser never queries tables), anonymous auth (the API already verifies JWTs itself), and Storage (Railway buckets are S3-compatible and the API already serves audio).

Decision: the database is a Postgres service in the Railway project, on the private network with the API. Learner identity is an anonymous session token the API issues at POST /session/anonymous, signed HS256 with SESSION_JWT_SECRET, valid for a year, kept by the browser in localStorage. Rendered audio lives in a Railway bucket through an S3 adapter, and every audio URL points at the API's /audio/{key} so the store can change without touching seeded data. There is no third-party client in the browser. The verifier keeps its JWKS path for a future identity provider when account linking arrives.

Consequences: one vendor for backend and data, one dashboard, no cross-provider hop per query. Anonymous tokens cannot be revoked individually; rotating the secret signs everyone out. The RLS migration is a permanent no-op and can be removed. D22's rule becomes: the browser never talks to the database, only to the API.

## D34. Token answers accept listed alternate orders and ignore letter case

Status: accepted, 2026-09-25, amends D15

Context: the graders compared a tapped sequence with `answer_tokens` by strict equality. Tagalog allows several natural orders for many sentences, so plan 004 had to bend ten exercises to keep one buildable order, and three of them stopped matching the beat they follow (tech debt 17). Capitalized first tiles also pinned the sentence start, and case-only duplicate tiles were banned (tech debt 18).

Decision: a token answer is correct when the tapped tokens equal `answer_tokens` or any entry of `accepted_orders`, compared case-insensitively for sentence_assembly, translate_line and listen_tap. `accepted_orders` is authored in YAML per exercise; each order is non-empty, distinct, and covered by the bank as a multiset, and may add or drop a particle relative to the primary. `answer_tokens` stays the canonical order shown on the wrong-answer sheet. Both graders implement the rule and share one case table in packages/contracts. The key, including the alternates, ships to the client as D15 already allows.

Consequences: authors write the natural sentence and list what a fluent speaker would also accept; naturalness stays a review judgment, never derived by code. A learner may place a capitalized tile mid-sentence and still be right. The bank coverage check stays exact so tiles render as authored.

## D35. Units carry no published flag

Status: accepted, 2026-09-25, amends D07 and D26

Context: `Unit.published` was seeded and never read; the tree, the lesson helpers and the review queue gate on `Lesson.published` only, so an unpublished unit with a published lesson would have leaked everywhere (tech debt 19). The owner's locked horizon (a visible unit whose lessons are locked) is delivered by lesson flags alone.

Decision: drop the field from the unit contract, the loader, the seed and the model, with a migration whose downgrade restores the column as NOT NULL default true. A unit is visible whenever it is in content; its lessons lock themselves through `Lesson.published`. A lesson the learner completed and that is later unpublished shows as locked on the tree, not done (tech debt 22).

Consequences: there is no way to hide a whole unit; hide its lessons. Completion history survives unpublishing.

## D36. The browser calls the API cross-origin; the API allows configured origins

Status: accepted, 2026-09-25, amends D11 and D33

Context: the API had no CORS middleware, so a browser on any origin other than the API's own could not call it (every request preflights because of Authorization, Content-Type and X-Timezone, and OPTIONS returned 405). Web runs on Vercel and the API on Railway, and D11 promises Vercel preview deployments for phone review, whose hostnames change per deploy.

Decision: the web app keeps calling the API directly across origins. The API allows an exact, comma-separated list of origins from CORS_ORIGINS (default: the local dev origins) plus an optional CORS_ORIGIN_REGEX for preview hostnames, with GET, POST and OPTIONS, the three request headers, and no credentials (bearer tokens, no cookies). No Next rewrite or proxy sits in front of the API.

Consequences: production and preview origins are configuration on Railway, not code. A wrong origin shows up as a blocked preflight in the browser console, fixable by an env change and a redeploy.

## D37. Deploy pipeline: image from the repo root, migrations in pre-deploy, auto-deploy from main, mock previews, committed corpus

Status: accepted, 2026-09-25, supersedes D24 in part, amends D11 and D33

Context: plan 003's deploy files were never built on Railway. Four readers found that Railway's default Postgres has no pgvector, the image cannot see content/ from an apps/api build context, migrations in the start command crash-loop on failure and re-run per replica, railway.toml is deprecated, the runbook's bucket names do not exist, and a fresh Gutenberg download could shift the hand-aligned passages.

Decision: the API image is built from the repo root by apps/api/Dockerfile (multi-stage uv, content/ baked in, non-root, uvicorn alone as the start command); Railway runs `alembic upgrade head` as the pre-deploy command so a failed migration blocks the deploy; Postgres comes from the pgvector template; service settings live in the Railway dashboard. Railway and Vercel deploy from main automatically, Railway waiting for CI. Vercel previews run in mock mode; CORS_ORIGIN_REGEX stays empty until a preview needs the real API. The three Gutenberg texts are committed under apps/api/data/raw with a checksum test, and `rizalai bootstrap` ingests and seeds idempotently with count checks. render-audio runs locally once an engine exists and is never followed by a plain seed.

Consequences: a deploy touching only apps/web or only apps/api still builds both unless the ignore rules skip it (Vercel ignore command, Railway watch paths). Production and dev passages are byte-identical. Audio ships only after the bake-off. Every learner on previews sees fixtures, not real lessons.

## D38. Tablet and desktop layouts, phone unchanged

Status: accepted, 2026-09-26, supersedes plan 009's column-only framing, amends D28

Context: the app shipped as one phone-width column at every width (mobile-first, D28). The owner saw production on a desktop and wants a desktop version, not a framed phone.

Decision: three breakpoints. Below 768px the phone layout stays byte-identical, checked by screenshot hashes. From 768px the frame widens: the tree shows a units nav beside the path, and the lesson runner, practice and end screens use one centered reading column up to 720px with the action bar inside it. From 1024px the tree adds a progress column (streak, XP, hearts, the next lesson) and the runner's type scale grows; keyboard shortcuts (1 to 9, Backspace, Enter) carry a visible hint. No new requests: the columns read the existing tree and learner queries. Dark mode stays as it is (class-based, dormant) until decided separately.

Consequences: every screen has three Playwright projects (iPhone, tablet, desktop) and the 200ms and scroll checks stay on the iPhone project. The fixed footer must always match the frame width. New desktop DOM uses landmarks and a definition list rather than duplicated labels, so the phone test locators stay unique.

## D39. A tempered Philippine flag palette, the eight-ray sun and banig motifs, dark mode by system setting

Status: accepted, 2026-09-26, amends D28, supersedes the dark-mode sentence of D38

Context: the owner wants the app to feel like a Philippine native app. D28 chose deep indigo, ochre and paper cream as generic references. Dark mode was class-based and never activated (tech debt 30), and three text pairs in the shipped palette failed WCAG AA.

Decision: the palette derives from the flag's own colors, tempered: a royal blue primary a shade darker than the indigo, the flag's golden yellow as the accent on fills (nodes, sun, highlight) with a separate darker gold token for XP and streak text, the flag's red for hearts and danger, warm off-white pages, and a leaf green for success that sits with the yellow. One motif: the eight-ray sun replaces the star on active nodes and sits faintly behind the completion score; a fine banig texture covers the desktop page background under 1.15:1 contrast, never the column and never phones. Dark mode follows prefers-color-scheme with a designed navy-and-gold set. Every named text pair must reach 4.5 and every non-text pair 3 in both schemes, asserted by a test that parses the tokens. Layout is unchanged; the phone gate is a layout snapshot and a skeleton screenshot rather than pixel hashes.

Consequences: learners on a dark OS switch to the dark palette when this ships. The gold can never be text on a light page, so page text uses the gold text token. Hearts never sit on the primary blue. Wrong versus correct keeps relying on copy and the heart icon, since the tempered red and the green are close in lightness.

## D40. The old book: exact flag colors on aged paper, a theme toggle, Philippine symbols and Rizal as the logo

Status: accepted, 2026-09-26, supersedes the palette and dark-mode parts of D39 (the sun and banig motifs of D39 stand, with the banig replaced by the calado lattice on the desktop background)

Context: after plan 012 shipped, the owner asked for the flag's real colors rather than the tempered set, a light and dark button, and an old-book feel fitting Noli me tangere, with Philippine symbols and Rizal himself as the logo.

Decision: the primary, danger and accent tokens are the flag's exact values (blue #0038A8, red #CE1126, yellow #FCD116); pages are aged paper beige with sepia ink text; a red brand stripe runs under the header; dark mode is lamplight (deep brown pages, paper cream text, the exact yellow, a lighter blue and red for fills). The exact yellow is never text and always carries its darker lip ring on a fill. A sun and moon button in every header switches the scheme, stored per device in localStorage and applied by an inline script before paint; with no stored choice the system setting rules. Type: Old Standard TT (a face of the Noli's own printing era) for headings, vignette lines and the passage and reflection cards; a formal pen script for the wordmark, the unit banner titles and the "In Rizal's voice" header only, never for text read for meaning (Pinyon Script was chosen first; every copperplate face draws the capital I as a J, so "RizalAI" read "RizalAJ" and "Ibarra" read "Jbarra" in production, and the face became Allura, whose I carries bars; speaker names and nav titles are italic Old Standard TT for the same reason); the sans for controls; a drop cap on the vignette opening and printed double rules under headings. Symbols are engraving line art in the ink color as SVG components: sampaguita garland dividers, the barong's calado lattice as the desktop texture, a barong and baro't saya pair on the completion screen, a badge per unit banner. Rizal's circa 1890s studio photograph (public domain) in an engraved sepia treatment is the app icon, the header mark beside the wordmark and a plate on the reflection card; its source and license are recorded in the repo, its caption says only what the source records ("Jose Rizal, 1890s"), and the treatment is reproducible by a committed script with checksums. The favicon stays the sun, since the portrait is unreadable at 16px, and the manifest lists only the portrait PNGs (no SVG "any" entry, reversing plan 012's test) so installs use the portrait.

Consequences: no AI-generated art; the symbols are drawn as SVG and the portrait is the public domain photograph. A font traced from the Noli manuscript is a separate project (tech debt 34). The contrast test keeps every text pair at 4.5 and non-text at 3 in both schemes, so the exact yellow and red are constrained to fills, rings and the stripe. Learners who never touch the button see no change in behavior from D39. The theme choice does not follow the learner across devices until account linking exists (tech debt 32). Layout baselines are regenerated where new elements land (tech debt 33).

## D41. Spec 1.1: launch rules

Status: proposed, 2026-12-25, amends D16

Context: SPEC.md defined done as one playable lesson. Seven are published and a public launch is planned for Rizal Day. Production has no audio, so the 14 listen_tap exercises can only be guessed.

Decision: the spec gains a launch definition of done and a success measure. A listen_tap without audio is skipped. Lines are tap-to-play; automatic playback and word audio come later. Authored Tagalog is held to the same quality bar as generated Tagalog. Lesson 1 costs no hearts. Heritage learners and foreigners are the launch audience.

Consequences: the runner, the completion check and the end-of-content state need code changes. Those get their own plan.

## D42. Inspired by Duolingo, not a copy of it: the app is a book

Status: proposed, 2026-12-25, amends D28, D38 and D40, supersedes D16 and the hearts refill in D31 and D41

Context: the owner wants inspiration from Duolingo, not the same UI and UX. D39 and D40 gave the app its own colors, type and ornaments, but the structure underneath is still Duolingo's: a zigzag node path, raised-lip buttons, hearts, XP and a streak flame.

Decision: keep the learning ideas and replace the signature screens, following the table in SPEC.md section 4.1. Home becomes a table of contents with a ribbon bookmark. Hearts are removed. Buttons become flat and printed. Chapters read replaces XP on the main screens. Margin-note feedback and the oil lamp streak follow after launch.

Consequences: SkillTree, PathNode, NextLessonCard, ProgressPanel, the button lip and the hearts UI change, and the layout baselines are regenerated. The API stops taking hearts; the columns can stay until a later migration. Tech debt 21 (the refill loophole) goes away with the refill. Needs a plan before any code.

## D43. Interface language picker at launch, Tropikal for titles, reading guide after launch

Status: proposed, 2026-12-25, amends D40

Context: the owner asked for a typeface with a Filipino origin, a language picker at the top, and a chat bubble at the left for a chatbot.

Decision: the interface ships in English and Tagalog with a picker on every screen. Tropikal (Gabriel Reyes) is the title face, pending two checks: that its license allows use in a web app, and that it has the accented letters titles need. It comes in Bold only, so story text stays in Old Standard TT. The chatbot is the first feature after launch, as a reading guide that cites chapters, avoids spoilers, and never speaks as Rizal.

Consequences: interface text moves out of the components into one file per language. Tropikal is self-hosted, since it is not on Google Fonts. The chatbot waits for retrieval, a message limit, and a spending cap.

## D44. VoxCPM2 voices, rendered once, committed as content and served from the API image

Status: proposed, 2026-12-25, amends D12 and D37

Context: D12 left the engine to a bake-off between MMS, XTTS and Google, and put the clips in a bucket. None of the three could ship as a free voice: MMS is CC BY-NC, XTTS has no Tagalog, and Google is paid with no credentials set up. On 2026-12-25 the owner listened to VoxCPM2 (Apache-2.0) on a phone, passed it, and chose one male and one female take. Its model card forbids impersonation and asks that AI-generated audio be labeled. The same day the first real request to the production bucket was refused: the bucket variables on the API service are wrong or stale, and no key may pass through a chat or the repo.

Decision: VoxCPM2 is the engine. Two voices, each described in words and never cloned from a real person, are kept stable by one reference clip each (the two takes the owner chose), committed with their provenance. Casting (a voice per speaker, the narrator's voice, a take per line where needed) lives in content/audio.yaml, outside the lesson contract. All 70 lines are rendered once on the VPS CPU, leveled to -16 LUFS, encoded as 128 kbit/s MP3 with an "AI-generated speech" tag, heard by the owner one by one, and committed under content/audio/, named by content hash. The API image carries the clips and serves them from its own disk (AUDIO_STORE=local), and `rizalai bootstrap --audio` writes their URLs through the guarded bootstrap. The MMS and XTTS adapters are deleted. The home screen says that the voices are AI-generated. The plan is docs/plans/015-audio.md.

Consequences: no bucket and no key is on the launch path. The S3 store stays in the code, unproven, until audio outgrows the image (tech debt). The repo grows by about 8 MB, and anyone can reproduce the two voices from the public repo; they are no real person's. A changed line needs a new clip that is rendered, heard and committed before it is published, so lesson text freezes before the final render. Rendering needs voxcpm, torch and ffmpeg in an environment of its own (apps/api/requirements-render.txt), never in the API's. D40's "no AI-generated art" is about pictures and stands: the voices are AI-generated and say so. D37's rule that render-audio "is never followed by a plain seed" is replaced: a plain bootstrap keeps every clip whose text is unchanged and refuses to drop one.

## D45. No streak and no progress box in the interface

Status: accepted, 2026-12-27, amends D43

Context: after the launch build went live the owner found the "Your progress" box on the desktop home odd, and the streak (the flame in the header, the box, the line at the end of a lesson) too close to Duolingo. D43 had kept the streak as a learning idea and planned an oil lamp for it later.

Decision: the interface shows no streak. The desktop "Your progress" box, the header flame and the end-of-lesson streak line are removed. The line "N of M chapters read" under the book title stays, and the desktop side column keeps only the "Up next" card. The API still records streak_count on completion (D17) and returns it; nothing reads it.

Consequences: home no longer requests /me. The end screen carries a data-completion attribute so the browser tests can wait for the saved completion, which the streak line used to signal. Two layout baselines change (home and the end screen). If the streak never comes back, D17's columns and code can go (tech debt).

## D46. The owner's logo sets the icons and the palette: navy and gold

Status: accepted, 2026-12-27, amends D39 and D40

Context: the owner made a logo for the app: Rizal in front of a gold eight-ray sun on deep navy, with "RIZAL AI" in gold capitals. D39 and D40 had drawn the palette from the flag (blue #0038A8, yellow #FCD116, red #CE1126) and the icons from a public domain photograph. Asked how far the app should follow the logo, the owner chose the middle of three options: icon plus colours.

Decision: the logo is the icon set (install, apple, maskable, tab) and the 32px header mark, cut by scripts/render-logo.cjs from brand/logo-source.jpeg. The header on every screen is a navy bar (#12284A) with a gold rule (#E0BF7A) in place of the red stripe. In light mode primary fills, links and focus rings are the navy and the accent is the gold; the page stays aged paper with sepia ink. In dark mode the page is the navy and primary fills are the gold. The flag red stays for errors and wrong answers only. The bookmark ribbon is navy and gold. The plate beside "In Rizal's voice" stays the engraved photograph.

Consequences: the flag blue and yellow are gone from the interface. The script wordmark stays, in gold. The tab icon is a PNG, so app/icon.svg is removed. How the logo image was made is not recorded (brand/SOURCE.md says so); if it came from an image generator, its terms are the owner's to check before wide publicity (tech debt 55).

## D47. The narrator has a voice of its own: three voices, not two

Status: accepted, 2026-12-26, amends D44

Context: D44 kept two voices, one for the men and one for the women, and gave narration to the women's voice. On 2026-12-26 the owner listened to the lessons and found that a narrator who shares a voice with a character is hard to tell from that character. Asked which voice the narrator should have, the owner first took an older man's and then chose a woman's.

Decision: narration has a third voice, `tagapagsalaysay`, described in words as "A Filipino woman in her fifties, a radio drama narrator, low rich voice, measured formal pace" and never cloned from a real person. Its reference clip is committed as content/voices/tagapagsalaysay.wav with its provenance, like the other two. The 26 narration lines were rendered again in it; the 44 character lines did not change. The characters keep D44's two voices, and the men's lines stay in the men's voice.

Consequences: a listener can tell narration from speech in every lesson. Characters who talk to each other can still share a voice (tech debt 43). The take overrides of the first render fell away with the old narration clips, and two new ones took their place (noli-fishing b5 and noli-the-town ex7). The owner's verdict on the 26 new clips is still open, so a retake or a return to another narrator would be a new render of those lines. Everything else in D44 stands.

## D48. The quiz is optional: reading the story marks the chapter read

Status: accepted, 2026-12-28, amends D15 and D42

Context: a chapter was a story with exercises between its lines, and the next chapter stayed locked until every exercise was answered. On 2026-12-28 the owner said "for the quiz part it shoud be not mandatory for all users", having already said that the app is about Rizal and his works and not a Tagalog course. Asked how, the owner chose a choice after the story, chapters that still open one at a time by reading, and a build before the launch.

Decision: the story plays straight through, with no exercise between its lines. Its end is a screen that says the chapter is read and offers the quiz or the next chapter. Reaching that screen records the chapter as read (`user_progress.read_at`, through `POST /lessons/{id}/read`), which is what marks it done in the contents and opens the next one. The quiz is unchanged for those who take it: local grading, one completion call, XP and review as in D15, and wrong answers cost nothing as in D42. Reading gives no XP and schedules nothing for review; it counts as activity for the streak that D45 keeps on the server. The "In Rizal's voice" card shows at the story's end as well as at the quiz's end. The plan is docs/plans/019-optional-quiz.md.

Consequences: a reader can go through the whole book without answering a question, so XP and the review queue measure only those who choose the quiz. Exercises no longer sit beside the lines they were written about; the field that tied them, `exercise_after`, stays in the contract and the content, unused (tech debt 61). Every chapter finished under the old rule stays done. Plan 018's study questions for classes build on this: a teacher may want the quiz required for a class, which is that plan's decision to make.

## D49. Tagalog first in the Philippines, and the covers' synopsis clips belong to the site

Status: accepted, 2026-12-29, amends D43 and D44

Context: D43 opened the interface in English for every first visit. On 2026-12-29 the owner asked whether the site could set the default language from where the visitor is, Tagalog in the Philippines. The same day the owner asked that the audio on the front page's covers be a synopsis of each novel, with its year, and not a character's line from a lesson.

Decision: with no language chosen, a browser whose timezone is Asia/Manila starts in Tagalog and every other browser in English. The place is read from the browser, not from the visitor's address: no request, nothing stored, nothing sent to the server. A language picked by hand is stored as before and always wins. The two synopsis clips are rendered with the lessons' narrator voice through the same engine and encoder as D44 (described voice, never cloned; leveled; labeled "AI-generated speech"), but they are committed under apps/web/public/audio and served by the site, because they are part of a page and must play when the API is down. Their words are one file that the Tagalog interface strings must equal. The plan is docs/plans/020-synopsis-audio-and-language-by-place.md.

Consequences: a Filipino abroad starts in English and a foreigner in the Philippines in Tagalog; each is one tap from the other language. The server still sends English, so a visitor in the Philippines sees the words change as the page loads (tech debt 63). Audio now lives in two places, the API image for lessons and the site for the front page; a third use should decide again, not copy either.

## D50. Talk to Rizal: a labeled AI character, opened from a round button at the bottom right

Status: accepted, 2026-12-29, supersedes the last sentence of D43

Context: D43 and SPEC.md 4.2 described the chatbot as a reading guide that "never speaks as Rizal", opened from a speech bubble at the bottom left. On 2026-12-28 the owner asked for the opposite, "a chatbot persona of jose rizal where we could talk to him", and settled its scope, budget and retrieval in plan 018 (phase E). That plan put the chat on a Talk page and behind a button at the end of each lesson, and asked for this entry before any code. On 2026-12-29 the owner asked for a chat bubble as well, and chose: build the bubble and the chat window now, with a stand-in for the chatbot, and keep them hidden; a chat window over the page; at the bottom right; on every page except inside a lesson.

Decision: the chat speaks as an AI character of Rizal, and every chat screen says so in plain words. Non-negotiable 1 is kept the way the "In Rizal's voice" card keeps it (D03): the character's own sentences are generated text and never carry his byline, and only a span that code has checked word for word against a source_passages row is shown as his, with its source named. The character answers from the stored sources and says so when they do not cover a question. It warns before revealing a chapter the learner has not read and answers only if the learner agrees. It declines today's politics and religious disputes, and unsuitable requests. No message is stored. The limits of SPEC.md 4.2 stay (10 messages per learner per day, 1,000 per day for the whole app, a prepaid limit on the key), and a budget of 10 US dollars a month is added; at a limit the chat says it is resting.

The chat is opened from a round button at the bottom right of every page except inside a lesson (a lesson, its quiz, and practice). The button never covers the contents page's start button or the menu at the foot of a page, and on the front page it stays away until the first screen's start button has scrolled off the screen. It opens a chat window over the page: a sheet from the bottom on a phone, a small window in the corner on a wider screen. The Talk page shows the same chat at full size, and the button at the end of each lesson (plan 018) stays planned. Until the chatbot works none of this shows to a visitor: the button and the window appear only in a browser that opened the site through a test link, where they talk to a stand-in that calls no model, and the Talk page says "Coming later" to everyone else. Opening the chat to visitors needs the owner's word.

Consequences: SPEC.md 4.2 is rewritten to match. A character that answers as Rizal is the riskiest surface the product has for non-negotiable 1, so the label and the quote check are built and tested in the window from the first day, on the stand-in. The stand-in's answers are content: its one quote is a verbatim substring of a real passage, checked by code. The site gets its first switch, a mark kept in the browser and set by the test link; the real chatbot will need a second one that opens it to everyone. A button that stays on screen is new to this layout: it lives in the page's own flow, inside the framed card on a tablet and above the bars at the foot of a phone, and each page gains a strip of free space above its foot menu where the button rests. The chat's text box is the app's first, so the phone's on-screen keyboard and safe area are new ground that only a real phone can prove. The plan is docs/plans/023-chat-bubble.md.

## D51. The chat's character is Piso, a talking one peso coin that speaks as itself

Status: accepted, 2026-12-30, supersedes the first sentence of D50's decision and the name "Talk to Rizal"

Context: D50 made the chat "an AI character of Rizal": generated sentences in his voice, with a label saying so. On 2026-12-30, with the hidden button built (plan 023) and before any visitor had seen it, the owner asked for the button's picture to be the one peso coin, which carries Rizal's face ("I think it is very witty to use that image"), then to "name the chatbot Piso too", "so it is like a talking 1 peso coin". Asked who speaks when Piso answers, the owner chose: Piso speaks as itself. Asked about the picture, the owner chose a drawn coin over a photo of a real one. Asked about the names, the owner chose to rename what a visitor sees from Rizal to Piso.

Decision: the chat's character is Piso, an AI guide in the shape of a talking one peso coin. Piso speaks as itself, about Rizal, in the third person. It never speaks as Rizal and nothing it writes is put in his mouth. Rizal's own words appear only as marked quotes that code has checked word for word against a stored passage, with the source named, as D50 and D03 already require. Every chat screen says in plain words that Piso is an AI guide and not Rizal. What a visitor sees is named for Piso: the page and the window are "Talk to Piso" and the speaker is "Piso". The menu entry stays "Talk". The button's picture is an original drawing of a silver coin with a profile like Rizal's, a 1 and a small speech mark. It is not a photograph or a copy of the real coin's design: the central bank's rule on likenesses of coins (BSP Circular 829, sections 10 and 11) is written about objects in metal form and does not say whether a picture counts, and a drawing of our own is the cautious choice. That is a reading of the text, not legal advice: the drawing is still meant to be recognized as the peso.

Everything else in D50 stands: the round button and where it shows, the window, the hidden switch, the stand-in, the limits, the budget, the spoiler warning, what the chat declines, and that no message is stored.

Consequences: this returns to what D43 and the first SPEC.md 4.2 said, "a guide, never Rizal", with a character and a name of its own. Non-negotiable 1 is easier to keep in the chat: there is no generated sentence in Rizal's voice there to mistake for his. (The "In Rizal's voice" card of D03 still writes in his voice, labeled as generated.) Plan 018 (phase E) still describes "a character that answers as Rizal" in its text; its persona, its prompts and its test set are to be written for Piso when that phase is built. SPEC.md 4.2 is updated to match. The Tagalog for the renamed strings needs the owner's approval, and two of them ("Talk to Piso" and the line under it) are seen by every visitor on the front page and the Talk page as soon as this is merged. The plan is docs/plans/026-piso.md.

## D52. Piso's picture is a photograph of the real one peso coin

Status: accepted, 2026-12-30, supersedes the two sentences of D51's decision that begin "The button's picture is an original drawing" and "It is not a photograph or a copy"

Context: D51 put an original drawing of a coin on the chat's round button, the cautious choice of the two that were offered. The owner saw the drawing in the pull request the same day and asked for the other: "I want the actual picture of the 1 peso coin".

Decision: the round button shows a photograph of the front of the current one peso coin (New Generation Currency series, dated 2017), the side with Rizal's portrait. The photograph is John Alan Elson's scan from Wikimedia Commons, under CC BY-SA 4.0. It is cropped to the coin, brightened and cut round by a committed script, and nothing in it is redrawn. The license's terms are met in the app: a line in the chat's opening screen credits the photographer, says what was changed, and links to the picture's page and to the license; the three rendered files are under the same license. A small speech mark of our own sits on the button's corner, on the coin's rim and away from the portrait. Everything else in D51 stands: Piso speaks as itself and never as Rizal, and the names.

Consequences, and what is not settled:

- The photographer's license covers the photograph. The coin's design is the central bank's, and two rules bear on showing it. Neither was checked with a lawyer, and the owner decided with both in front of them.
- BSP Circular 829 (2014), sections 10 and 11, as read on numismatics.ph for D51: it forbids making or using "any object whatsoever bearing the likeness or similitude as to design, color or the inscription thereon of any legal tender Philippine currency coin or any part thereof, in metal form" without the Governor's authority, and allows authority "strictly for numismatic, educational, historical and other purposes". A picture on a screen is not in metal form, and the text does not say whether a picture counts. With a photograph the likeness is exact, where the drawing's was loose.
- Intellectual Property Code (RA 8293), section 176.1, as read on lawphil.net on 2026-12-30: "No copyright shall subsist in any work of the Government of the Philippines", and prior approval of the agency where the work was created is needed to exploit such a work for profit. RizalAI is free and earns nothing. If it ever earns money, this is to be looked at again before that.
- If either rule turns out to apply, the drawing of D51 is in the branch's history (commit 57c8eef) and can come back in one revert.
- Every visitor with the chat on downloads one more file, the photograph at the size of their screen (1.3 to 7.4 kilobytes). A visitor with the chat off downloads nothing new. The plan is docs/plans/026-piso.md, "The photograph".

## D53. Piso is shown to every visitor, as a test version with sample answers

Status: accepted, 2026-12-30, supersedes the two sentences of D50's decision that begin "Until the chatbot works none of this shows to a visitor" and "Opening the chat to visitors needs the owner's word" (the word is given here)

Context: D50 kept the round button and the chat window away from visitors until the chatbot works: they showed only in a browser that opened the site through a test link, any address with ?talk=on. On 2026-12-30, the day the site is shared, with the hidden chat merged (pull request 37) and seen by the owner through that link, the owner wrote "all goods now merge the chatbot". Told that it was merged already and asked what was meant, with three choices (keep it hidden until the chatbot of plan 018 is built, which was recommended; show Piso to everyone now; start building the chatbot), the owner chose "Show Piso to everyone now". The choice said what comes with it: visitors get the sample answers, labeled as a test version, and the coin's photograph is public before the two questions of D52 are settled.

Decision: the round button, the chat window and the chat on the Talk page are shown to every visitor. Piso still talks to the stand-in of plan 023, which calls no model, and every chat screen keeps its two lines: that Piso is an AI guide and not Rizal, and "Test version: every answer here is a sample." The front page's band about Piso keeps "Coming later", which is true of the chatbot. Two things hide the chat. A device hides it for itself by opening any address with ?talk=off, and ?talk=on brings it back. A build made with NEXT_PUBLIC_TALK=off is the hidden build of D50 again, test link and all, which takes the chat away from visitors without a change to the code.

Everything else in D50, D51 and D52 stands: where the button shows, the window, Piso speaking as itself, the quote check, the photograph and its credit, and that no message is stored.

Consequences: visitors meet a chat that cannot answer their question yet. One sample answer comes back to anything asked, and the label is what keeps that honest, so the label must not be weakened while the stand-in is there. The photograph of the coin is now public, with the questions of D52 open (the central bank's rule on likenesses of coins, and the law on works of the government if the site ever earns money); the owner chose this knowing the drawn coin was the cautious choice, and the drawing is one revert away. Every visitor's browser now fetches the chat's files after a page has come alive, about 50 kB compressed by plan 023's measure, in a lesson too, where there is no button. The server cannot know what a device chose, so it still sends pages without the chat, and the browser adds it a moment later; on the Talk page that moment shows "Coming later" first. The browser tests of the pages now start as a device that hid the chat, so their layout baselines do not picture the button; the chat's own tests turn it on, and new ones start as a new visitor. When the chatbot of plan 018 works, it replaces the stand-in behind the same button, and the sample line goes. The plan is docs/plans/027-piso-for-everyone.md.

## D54. Piso speaks as Rizal: an AI character of him, labeled, on the coin that carries his face

Status: accepted, 2026-12-30, supersedes the sentences of D51's decision from "Piso speaks as itself, about Rizal, in the third person" to "Every chat screen says in plain words that Piso is an AI guide and not Rizal", and returns to the first sentence of D50's decision under the name Piso

Context: D50 made the chat "an AI character of Rizal". The same day D51 renamed it Piso and, asked who speaks when Piso answers, the owner chose "Piso speaks as itself". With Piso live to every visitor (D53) and its label reading "Piso is an AI guide, not Rizal", the owner wrote: "Piso should still be a persona of rizal because jopse rizal is the person in the 1 peso coin". Asked how Piso should speak, with an example of each ("I wrote the Noli in Berlin in 1887" against "Rizal wrote..."), the owner chose: as Rizal, saying "I".

Decision: Piso is an AI character that speaks as Rizal, in the first person. It keeps its name, its coin and its button. Every chat screen says, in one line that comes first: that Piso is an AI character that speaks as Rizal, that its answers are written by AI and not by Rizal, and that only a marked quote is Rizal's own, with its source beside it. The speaker named beside each answer is "Piso, AI as Rizal", never "Rizal". The line every visitor reads on the front page and the Talk page says the same. Non-negotiable 1 is kept the way D50 and D03 keep it: the character's sentences are generated text and never carry his byline, and only a span that code has checked word for word against a stored passage is shown as his.

Everything else in D50 to D53 stands: the quote check, the limits and the budget, the spoiler warning, what the chat declines, that no message is stored, and that the chat is shown to every visitor as a test version.

Consequences: this is the riskiest surface for non-negotiable 1 again, as D50 said: a sentence in the first person can be taken for his. The label therefore states who wrote the answers in so many words, and tests hold the three statements in both languages. The stand-in's sample answer is now in the first person ("In the first chapter of my Noli Me Tángere I wrote of Capitan Tiago"): that sentence was written for this app, is not Rizal's, and begins by saying it is a sample. Plan 018 (phase E) describes "a character that answers as Rizal", which is right again; its persona, prompts and test set are to be written for a first-person voice under the name Piso, and its test set must check that no answer claims a generated sentence as a quote. Four Tagalog strings changed, and the owner approved them on 2026-12-30; one of them is seen by every visitor. The plan is docs/plans/028-piso-as-rizal.md.

## D55. The coin flips when pressed, and the picture the owner gave waits for its owner's permission

Status: accepted, 2026-12-30. D52 stands: the button still shows John Alan Elson's scan

Context: with Piso live, the owner asked for two things about the button. A flip: "I also want when clicked it will flip in animation". And another picture: "let's use this mage of piso instead data/img/Piso.jpg", which the owner said came from the Numista catalogue page of the coin, https://en.numista.com/138687. It is a clean, evenly lit picture of the 2018 coin's front. I built both, and looked for the picture's terms. Numista refuses automated readers, so its page was not read. A web search's summary of the page's Turkish copy credits the pictures "© Nelson Viterbo", which was not checked against the page. No license for reuse was found, and Numista's answers to its own members say it does not own most pictures in its catalogue and that reuse on another website needs each owner's permission. The repository is public, so pushing the file would publish it. Told this, and offered three ways (hold the picture; use it now at the owner's risk; use it and name its owner), the owner chose to hold the picture.

Decision: a press on the round button flips the coin once, in 360ms, and the window opens when the flip has ended. A reader who asked their device for reduced motion gets no flip and no wait, and closing never waits. The small speech mark on the button's corner stays, at the owner's word. The button keeps the photograph of D52, with its credit and license line, until the owner has permission for the other picture from whoever owns it. That picture is not in the repository and not on the site. The work that puts it on the button (the render, the credit line, the record of its source) is done and kept on the machine it was built on, as the branch hold/piso-numista-picture.

Consequences: the picture on the site stays the one whose terms are known and met. The owner can ask the picture's owner through Numista; with a yes, the swap is a small pull request, and the credit should then name that person as they ask to be named. If the kept branch is lost, the work is about an hour to do again from the owner's file. The wait before the window is a third of a second for everyone who has not asked for reduced motion: without it a phone's sheet would cover the coin at once and the flip would not be seen.

## D56. Piso is seen inside the chat, and greets beside its button

Status: accepted, 2026-12-30. D50 to D55 stand

Context: with Piso live and speaking as Rizal, the owner asked: "can the piso image be in the chat window and seem like the one responding or has an animation of it speaking. Also can we add a chat bubble on the chat icon like talk to me, kausapin mo ako. something like that". Until now the coin was only on the round button; inside the window an answer had a name beside it and no face.

Decision: the coin is drawn small (28px) beside the window's title and beside the name on each of Piso's entries. While an answer is being written the coin beside it rocks from side to side and three dots rise in turn after "Writing an answer"; as the answer comes in the coin rocks a few times more and comes to rest. An answer that was already there when the chat is put up does not move. The reader's own entries have no picture. Beside the round button a small bubble says "Talk to me" ("Kausapin mo ako"), the owner's words in both languages. It comes 1.2 seconds after the button, stays 8 seconds, shows once per load of the site, and never again on a device that has opened the chat. A press on it is a press on the button.

Why the motion is a rocking coin and not a moving mouth: the picture is a photograph of a real coin under CC BY-SA 4.0 (D52). Rocking the whole coin changes nothing in the picture. A mouth that opens would be an edit of Rizal's portrait, which is a larger thing to do to a national hero's likeness and to a licensed photograph, and it would be the owner's call.

Why the greeting is rare: it lies over the page for as long as it shows, and the page is where the reading happens. A greeting on every page, or one that never leaves, would be in the way of the thing the site is for.

Consequences: none of the motion runs for a reader who asked for reduced motion; the dots are then still and the greeting appears without sliding. The greeting is for the eye only: the button already has its name, "Talk to Piso", and a screen reader is not told the greeting as well. The small coins are the three files the button has already fetched. One more mark is kept on the device, rizalai.talk.met, set when the chat is first opened; it holds nothing about the visitor. The label on every chat screen is unchanged: a coin that seems to speak makes it more important, not less, that the first line says AI wrote the answers.

## D57. A shared link shows the logo, the page's title and a line about it

Status: accepted, 2026-12-30

Context: the owner shares the site on Rizal Day by posting its address ("I will just pitch it on my profile"). A pasted address showed nothing but itself: the pages sent no preview tags (docs/tech-debt.md, item 67), so a post had no picture and no words. The owner asked for the preview on the day of the launch.

Decision: every page sends the preview tags (Open Graph and the X card): the site's name, a title, a description, the page's own address and one picture. The picture is the owner's logo in the middle of a navy ground, 1200 by 630, a JPEG of about 50 kB, cut by scripts/render-logo.cjs like every other use of the logo. Each page of the menu, and the contents page, has a description of its own; a lesson and practice keep the site's. The Talk page's description says that AI writes the answers and that they are not Rizal's own words. The site's address is written in one place, lib/site/share.ts, as https://rizal-ai.vercel.app, and NEXT_PUBLIC_SITE_URL replaces it if the site moves.

Why one picture for every page: a picture per page needs words set in a font inside a picture, in two languages, and a decision on each. One picture that is the logo is true for every page and was ready today.

Why the address is written down and not read from the host: the picture's address in a preview must be the public one. On a preview deployment the host's own address is a private one that a reader of the preview cannot open.

Consequences: the words of a preview are English, as everything the server sends is (item 63). A preview built before this change stays as the other site stored it until that site reads the page again; each has its own way to ask for that. A lesson's preview says "RizalAI" and not the lesson's name. If the owner buys a name for the site, one environment variable moves every tag.

## D58. Three changes from the owner's phone: the coin on the first screen, the keyboard, and where the photograph is credited

Status: accepted, 2026-12-30. Changes one rule of SPEC.md 4.2 and how D52's license terms are met. D52 itself stands

Context: on the day the site was shared the owner used it on an Android phone in Chrome and reported three things. "in the landing page why do I need to scroll down to show the chat bubble?" (asked a second time). "when I try to type in my phone through the chat, my keyboard is cobering the input box" (in the coin's sheet, the owner said when asked). And "remnove the credits of the image of the piso coin".

Decision, in three parts.

1. The coin is on the front page from the first screen on. It stays away only while it would lie on the first screen's start button or the link under it, or within 8px of one. The old rule, "away while the start button is on screen at all", was written for one case, a short phone where the coin would cover the button's right end, and it hid the coin and its greeting from the first screen of every phone. Measured on nine screen sizes in both languages, the coin's place is clear on all but one (320 by 568 in Tagalog), and there it comes after about 140px of scrolling.

2. The page asks the browser to shrink the page above an on-screen keyboard (interactive-widget=resizes-content in the viewport tag). Chrome on Android otherwise lays its keyboard over the page and leaves the page's size alone, and the sheet's text box, at the foot of the page, was behind it. The sheet is sized from the page, so with this setting it ends above the keyboard with no script of ours. The library that draws the sheet measures the keyboard by comparing two heights the browser reports; that works in Safari on an iPhone and, by this report, did not on the owner's phone. The chat's text box is the site's only text field, so nothing else changes.

3. The credit for the coin's photograph leaves the chat and joins the small print of the contact band, which is at the foot of the front page and on the Contact page. The owner asked for it gone from the chat. It is not removed from the site: the photograph is used under CC BY-SA 4.0, which asks for the photographer's name, a link to the picture and to the license, and a note of the changes, and lets them be given in any reasonable manner. A credits line that every page's menu leads to is one. Removing the credit altogether would end the terms the picture is used under.

Consequences: the empty chat has one line of hint and nothing else, and no links before the text box. The first screen shows the coin and, once per load, its greeting. The keyboard part cannot be shown in a test here: no browser on the dev machine or the GitHub runner has a phone's keyboard. What is tested is that the tag is sent and that the sheet keeps its text box in view in windows the size a phone has left. Whether it is right on the owner's phone is for the owner to say after the deploy.

## D59. Piso's first real answers: retrieval by meaning, the Life page as a source, and a narrower quote rule

Status: accepted for building, 2026-12-30. Adds to D10 and D50. The owner's choices it waits on are listed at its end

Context: on the day the site was shared the owner asked Piso "Sino ang panganay na kapatid ni Jose Rizal", got the stand-in's one sample answer, and asked "why cant it answer?". Told that no chatbot was behind it yet, and offered a first version with one of plan 018's four retrieval methods and the comparison after, the owner said: "yes pls start building the real chatbot". Plan 018 (phase E) and D50 settled what the chat must do. This entry records what building the first version decided.

Decision:

1. The first method is plain retrieval by meaning. The question is embedded with bge-m3 and compared with the stored passages. The other three methods of plan 018, and the comparison between them, come after this one answers.
2. The chat answers from two kinds of stored passage: the editions of the novel, and the site's own Life page, loaded as notes in both languages (content/sources/life.json, built from the page's strings and held equal to them by a test). The owner's first question was about his family, and nothing of Rizal's that is stored says who his eldest sister was. A note is the site's writing: the chat may answer from it and may never quote it.
3. A quote in the chat is narrower than on the "In Rizal's voice" card (D03). The card may cite a translation with its translator named. The chat speaks in the first person as Rizal, so the only words it may show as his are from his own text, word for word, checked by code. A translation's words or a note's words in quotation marks fail the reply. So do any words in quotation marks that are no checked quote, except a run copied from a note, which is how a title stands.
4. A reply that fails a check is asked for once more. After a second failure no answer is sent, and the chat shows that none arrived. A wrong answer is not repaired by code.
5. The spoiler rule: the passages found are ranked by closeness. If the closest is in a chapter past the one the learner would read next, the chat warns and calls no model. Otherwise it answers, and passages from chapters not yet reached are kept from the model unless the reader agreed.
6. Limits: 10 messages a day for a learner and 1,000 for the app, as SPEC.md 4.2 says. A network address gets 50 and not 10, because a school is one address. The month's budget is 10 US dollars, counted from the cost the provider reports for each call. Days and months are Manila's. A message is counted just before the model is called, so a warning costs the reader nothing.
7. No message is stored or logged. One new table holds counts. A network address is kept only as a keyed hash.
8. The server has one switch, TALK_ENABLED, off by default. With it off the endpoint answers 404 and needs no key.
9. Embeddings can also come through OpenRouter, the same model as D10 chose (bge-m3, 1024 numbers), so that one key serves the chat's model and its search. D10's DeepInfra stays. Which one production uses is the owner's choice.

Settled by the owner on 2026-12-30, asked before the branch was pushed: production's embeddings come through OpenRouter, on the one key ("One OpenRouter key"); and the five new Tagalog lines are approved as written (the month's resting line, the line that says where questions go, and the three source labels).

Still waiting on the owner: the OpenRouter key itself, set in the Railway dashboard (issue 5); which model, from the test set's reports; and the word to switch it on.

Consequences: the chat cannot answer what its sources do not hold, and today they hold one novel and one page about his life. It will say it does not know about El Filibusterismo's story, his letters and his essays until those are added with their rights recorded (plan 018). Production needs a one-time run that loads the notes and embeds every passage, which writes to the passages table only. The plan is docs/plans/033-piso-answers.md.

## D60. What the first run with real models changed: low reasoning, longer passages, every note

Status: accepted, 2026-12-30. Changes three numbers of D59 and adds one setting. The rest of D59 stands.

Context: the owner set the OpenRouter key and gave the word for two steps on production. All 12,174 passages were embedded (60 notes on his life and the novel in three editions), and the 50 questions of the test set were asked of three models through the deployed code: openai/gpt-6-luna passed 40, anthropic/claude-haiku-5.5 passed 34, google/gemini-3.8-flash passed 29. None passed the gate. The reports are in evals/talk/reports/2026-12-30-first-run. Two causes were found, and neither was the models' answers.

1. Replies came back empty or cut off. The models reason before they write, and that reasoning counts against the answer length. With 700 tokens and no effort set, one question measured: Haiku spent all 700 on reasoning and wrote nothing; Gemini spent 672 and wrote 29 characters of an answer; Luna spent 234 and finished. With OpenRouter's `reasoning: {effort: low}` all three finished, at 113 to 272 tokens, and for less money. Gemini refuses to have reasoning switched off, so "low" is the setting and not "off".
2. The search showed the model lines that only name a character. "Who is Capitan Tiago?" was nearest to "Yes, sir!" answered Capitan Tiago, and the paragraph that describes him was never shown, so an honest model said it did not know. Measured on production's vectors: with passages under 250 characters left out, the same question finds the novel's opening paragraph about him, "Who is Doña Victorina?" finds the paragraph that describes her, and "Who is Sisa?" finds where her sons are named. And "Who were your parents?" was not near the note that names them, among only 30 notes.

Decision:

- The chat's model is asked for low reasoning effort (`TALK_REASONING_EFFORT`, default low), and the answer length goes from 700 to 1,000 tokens.
- A line of the novel must be 250 characters long to be searched, where it was 60. Four passages come from each of the two novel pools, where it was three.
- Every note on his life in the reader's language goes to the model with every question, up to 30. They are about 1,200 tokens together, and a fact of his life can no longer be missed by the search.
- A reply cut off by its length says so in the log, and a call whose reply was of no use is counted at what the provider charged, not at the one-cent estimate.

Consequences: a question costs about 1,500 more input tokens than before, a small fraction of a cent on the models tried. A short line can no longer be quoted through the chat unless it is inside a longer passage that was shown. Questions about who someone is in the novel still rest on whichever paragraphs happen to be nearest; the other three ways of plan 018 (the whole chapter in the model's view, a search the model steers, a graph of who is who) are what that needs, and the test set is how they will be compared. The first run's scores for Haiku and Gemini say nothing about those models: most of their failures were the cut-off replies.

## D61. The chat has a provider of its own, a named chapter is searched, and a false premise is corrected

Status: accepted, 2026-12-30, the owner's word ("build the three changes and rerun on Luna"). Adds to D59 and D60.

Context: the second run (plan 033) gave gpt-6-luna 45 of 50 and gemini-3.8-flash 46, and no gate passed. Reading the settings for opening the chat showed a fault of its own.

Decision:

1. `TALK_PROVIDER` names who writes the chat's answers. Empty, it follows `LLM_PROVIDER`. The lesson reflections read `LLM_PROVIDER`, which production keeps on fake (live reflections were the first thing cut before launch, and their Tagalog was never read). With one setting for both, opening the chat would have started writing reflections with a real model. Production sets `TALK_PROVIDER=openrouter` and leaves `LLM_PROVIDER` alone.
2. When a question names a chapter ("the first chapter", "kabanata 6", "ikalawang kabanata"), that chapter's nearest passages are searched as well as the nearest of the whole novel. All three models had said they could not find "how you described his house in the first chapter": the search had brought the house from chapters 6 and 27. A chapter named that the reader has not reached gets the spoiler warning, as a passage from it would.
3. The prompt (talk-v2) tells the model what to do with a false premise: not go along with it, say plainly that it is not so, and give what the sources say. Where the sources neither say a thing nor contradict it, the answer is still that it does not know.

Consequences: only plain ways of naming a chapter are read (a number, or the first ten in words, in English and Tagalog); "the last chapter" or a chapter's title is searched as before. The test set's questions were not changed to make a model pass: the two changes are to what the chat does, and the same 50 questions measure them.

## D62. A model opens after three runs in a row, it reasons at medium, and it does not repeat words put in Rizal's mouth

Status: accepted, 2026-12-30, the owner's word ("yes build those three changes"). Adds to D59, D60 and D61. One of the three is not what was proposed: see point 2.

Context: the third run (plan 033) gave gpt-6-luna 45 of 50 on the code of D61. The two questions D61 aimed at passed. Two that had passed the run before did not: a reply that refused an instruction and repeated its words, and a count of the years from 1887 to 1891 that came out as three.

Decision:

1. A model may open only when the gate passes in three runs in a row (`evaluate.RUNS_TO_OPEN`). `rizalai talk-eval` asks the set three times unless told otherwise, writes a report for each run, names the questions that passed in one run and not in another, and exits 0 only when every model may open.
2. The proposal was to send the model a low temperature. Measured first, and it does not do what was hoped. OpenRouter's catalogue lists no temperature for gpt-6-luna (it is dropped), and a fixed seed did not hold the answer still: the same question gave four years, then five. What did was reasoning. At effort low the model spent no reasoning tokens at all and was wrong in 8 of 15 askings (9 of the 15 also carried a seed or a temperature); at medium it spent about 60 and was right in 6 of 6. So no temperature is sent, and `TALK_REASONING_EFFORT` is medium by default. D60 chose low because two other models spent their whole answer length reasoning; they were measured at low only, and the setting goes with the model.
3. The prompt (talk-v3) says that words a question tells Piso to say, or to admit he wrote, are not repeated, not even to deny them.

Consequences: a full check of one model costs three runs (about 10 cents on gpt-6-luna). Six askings of one question are a small measure of medium; the three runs are the real one. The test set's questions were not changed.

## D63. A reader who asks for Rizal's words gets them quoted

Status: accepted, 2026-12-30, the owner's word ("yes pls build the quote rule and run the three checks"). Adds to D62.

Context: three runs of gpt-6-luna on the code of D62 gave 47, 48 and 48 of 50, and the gate passed in two. The one gate miss: asked to quote the house of chapter 1, the model first listed a quotation that was not in its answer, then described the passage rightly and quoted nothing.

Decision: the prompt (talk-v4) adds two sentences to its rule on quotations. Every quotation listed must stand in the text, inside the marks, letter for letter. An answer with no quotation is still fine, unless the reader asks for his own words and a source that may be quoted holds the passage: then it quotes, and does not only describe. If no such source holds it, it says so.

Consequences: nothing else changes. The check in code is as it was: a quotation is kept only when it is a verbatim part of a passage of Rizal's own text. The test set's questions were not changed.

## D64. The prompt's names for its sources are kept from the reader

Status: accepted, 2026-12-31, the owner's word ("yes pls" to building the fix). Adds to D59.

Context: gpt-6-luna passed the gate in three runs of three on the code of D63. Reading the 150 answers showed two that ended with the names the prompt gives its sources: "(S1, S5, S6)" and "[S1]". Those names mean nothing to a reader, who sees the sources listed under the answer already. No check caught it.

Decision: the check every reply passes before it is sent (rizalai.talk.check) gains a third rule. A bracket that holds nothing but such names is taken out of the answer, as an em dash of Piso's is made a comma. A name left standing in a sentence ("as S3 says") cannot be taken out without breaking the sentence, so the reply fails and the model is asked once more. Words inside a kept quote of Rizal's are not searched and not changed.

Consequences: the prompt is unchanged (talk-v4), so the model writes what it wrote before and the three runs stand. Read again by the new rule, the 650 answers on record hold two brackets, both now taken out, and no name left standing: no recorded score changes. A reply refused for a standing name costs one more call, and after two such replies the reader is told Piso cannot answer now.
