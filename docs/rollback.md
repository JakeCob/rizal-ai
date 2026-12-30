# Rollback

How to undo each kind of change. Updated per plan.

## Code

Every plan lands as one or more commits on main. Rollback is git revert of those commits. Vercel and Railway redeploy from main automatically (Railway waits for CI), so a revert is a deploy. On Railway a previous image can also be redeployed from the dashboard without a commit; on Vercel a previous deployment can be promoted. Migrations run in Railway's pre-deploy step, so a failing migration blocks the deploy and the previous image keeps serving (D37).

A blocked browser request after a deploy (a CORS error in the console) is usually configuration, not code: fix CORS_ORIGINS or CORS_ORIGIN_REGEX on the Railway service and redeploy (D36). A CORS error on one endpoint while the others work usually means that endpoint returned an unhandled 500 (Starlette's error middleware sits outside CORS, so the error response carries no allow-origin header): read the API logs before touching the origin settings.

A revert that touches apps/api/src/rizalai/contracts must also revert packages/contracts/schema.json and apps/web/lib/types.generated.ts, or CI fails on drift. Reverting the whole commit does this; a partial revert must re-run export-contracts and gen:types.

## Database schema

Alembic owns the schema. Each migration has a downgrade. To roll back one migration:

```
cd apps/api
uv run alembic downgrade -1
```

To wipe a local or test database:

```
uv run alembic downgrade base
```

Never run downgrade base against the Railway database once learners exist. Write a forward migration instead. A downgrade that restores a dropped column must give it a server default so existing rows stay valid (the units.published downgrade in plan 005 does).

## Content

Content is seeded from YAML. Re-seeding after a git revert of the content file restores the previous lesson_version. Progress rows record the lesson_version they were completed against, so a revert does not orphan them.

## Corpus

Ingest is idempotent. To remove one work:

```
DELETE FROM source_passages WHERE work = 'noli';
```

Re-run the ingest script to restore it.

## Generated content

Reflection cache rows are keyed by lesson version, prompt version, and model. Bumping prompt_version invalidates every cached reflection at once. Rejecting one row through the CLI invalidates only that lesson.

### Plan 013 (old book, toggle, symbols, Rizal logo)

Revert the plan 013 web commits and redeploy from the CLI. The service worker cache name goes back with the revert and the network-first shell picks the old assets on the next load; the stored `rizalai.theme` key is ignored by the old code, so no learner data or storage needs clearing. No API or database change.

### Plan 014 E (contents page, flat buttons)

Revert the web commit, bump the service worker cache name, and redeploy from the CLI. The API's two new fields on GET /tree (chapters, published) can stay: the old web app ignores them. The new web app also runs against an older API, without chapter numbers and with unwritten lessons listed as locked. No database change.

### Plan 014 F (language picker)

Web: revert the commit, bump the service worker cache name, and redeploy from the CLI; the stored `rizalai.lang` key is ignored by the old code. To hide the picker alone, remove `<LanguagePicker />` from the screens: English is the default. API: the two `title_tl` columns are nullable and additive, so an older API runs with them in place. Leave the migration applied.

### Plan 015 (audio)

The clips are files committed under content/audio and named by key; the lessons in the database hold their URLs. Six cases:

1. A wrong clip or a wrong casting. Fix or revert the content (content/audio.yaml, the clip), deploy, and run `rizalai bootstrap --audio`. Never overwrite a clip under its key: clients may keep it for a year. Nothing catches an overwrite in production: there the audio store is the clips folder itself (AUDIO_STORE=local, AUDIO_LOCAL_DIR unset), so a file replaced under its key in content/audio is simply served. The bootstrap refuses other bytes under a key only when the store is a bucket or another folder than the clips folder. Add a take for the line under `lines` in content/audio.yaml, which gives the new clip a new key and a new URL.
2. Audio off. Run `rizalai bootstrap --clear-audio`: every line goes back to silent, play buttons are disabled and listening exercises are skipped. The clips stay where they are, and `rizalai bootstrap --audio` restores the URLs.
3. The API image rolled back to one older than plan 015. The URLs in the database stay, but that image's route answers a byte range request with a plain 200, so iPhones go silent. Clear the audio first (case 2, from the newer image), then roll back. Never run the older image's `render-audio`: it seeds with no lock and no guard.
4. Web. Revert the player commits, bump the service worker cache name, and redeploy. The API and the database need no change.
5. A domain change. `AUDIO_BASE_URL` is stored inside every audio URL, so after changing it run `rizalai bootstrap --audio` to rewrite them. The clips keep their keys. In production the URL must be https and end in /audio, or the API refuses to start.
6. The API image rolled back to any earlier commit that has plan 015. The URLs in the database name the clips of the newer image, and the older image may not hold all of them (a retake or a reworded line has another key), so those lines would answer 404. After the rollback, run that image's own `rizalai bootstrap --audio` (through `railway ssh`, as in docs/deploy.md): it writes the URLs of the clips that image holds. If it refuses because the content of that commit would silence a line, read the lines it names before passing `--allow-audio-loss`.

### Plan 016 (the logo's look)

Web only. Revert the merge commit of the pull request, and bump the service worker cache name (public/sw.js and the number in lib/theme/manifest.test.ts) so installed apps drop the logo icons, then let Vercel deploy. The layout baselines revert with the commit. The API and the database need no change. A phone that already installed the app keeps the icon it was installed with until it is reinstalled.

### Plan 023 (the chat button and window, hidden)

Web only. A visitor sees none of it, so for a visitor there is nothing to take back. To switch the chat off in one browser: open any address of the site with `?talk=off` added. To take the code out: revert the merge commit of the pull request and let Vercel deploy. A browser that opened the test link keeps its mark (localStorage, "rizalai.talk"), which nothing reads any more. The API, the database and the layout baselines need no change.

### Plan 033 (Piso's first real answers)

The privacy page alone (web only): revert its pull request's merge commit and bump the service worker cache name (public/sw.js and the number in lib/theme/manifest.test.ts). Do not take the page away while the chat is open: plan 018 asks for it.

The switch is the way back. API: unset TALK_ENABLED on Railway (or set it to false) and redeploy; POST /talk answers 404 again and no model or embeddings service is called. Web: unset NEXT_PUBLIC_TALK_LIVE on Vercel and redeploy; the chat talks to its stand-in again and says each answer is a sample. Either one alone is enough to stop real answers: the web falls back to "no answer arrived" if only the API is off, so turn the web's off as well.

The migration b4e6d2a81f37 adds one table, talk_usage, which only the chat reads. It can stay when the code is reverted. To remove it: `uv run alembic downgrade 9d3f0a71c5e2`.

`rizalai talk-sources --embed` writes to source_passages only: rows with work "life", and the embedding columns of every row. Nothing reads either while the chat is off. To take the notes out: `delete from source_passages where work = 'life'`. The vectors can stay.

### Plan 032 (the coin on the first screen, the keyboard, the credit's place)

Web only. Three commits, one per part, so one part can be reverted alone: the keyboard setting (apps/web/app/layout.tsx), the front page's rule (components/talk/TalkButton.tsx), and the credit's place (components/landing/sections.tsx and components/talk/Conversation.tsx). To go back on all three, revert the merge commit of the pull request and let Vercel deploy. If the credit's move is reverted alone, public/piso/SOURCE.md goes back with it, so the record matches the site. Nothing is stored, and the API, the database, the service worker and the layout baselines need no change.

### Plan 031 (the front page's Talk band invites to the chat)

Web only. Revert the merge commit of the pull request and let Vercel deploy. The band says "Coming later" again for everyone. Nothing is stored, and the API, the database, the service worker and the layout baselines need no change.

### Plan 030 (what a shared link shows)

Web only. Revert the merge commit of the pull request and let Vercel deploy. A pasted address is a bare address again. Sites that stored a preview keep showing it until they read the page again, and the picture's address then answers 404, which they show as no picture. Nothing else reads these tags: the app, the API, the database, the service worker and the layout baselines need no change.

### Plan 029 (Piso in the chat, and the greeting)

Web only. Revert the merge commit of the pull request and let Vercel deploy. The coin is on the round button only again, and nothing greets. To take away the greeting alone, remove `<Greeting />` from components/talk/TalkButton.tsx and its test file. A device that opened the chat keeps a stored rizalai.talk.met, which older code never reads, so nothing needs cleaning. The API, the database, the service worker and the layout baselines need no change.

### Plan 028 (Piso speaks as Rizal, and the coin flips)

Web only. Revert the merge commit of the pull request and let Vercel deploy. Piso is "an AI guide, not Rizal" again, and a press opens the window at once with no flip. To go back on one part only is a small change by hand, not a revert, since the two are one commit: the voice is four strings in each of en.ts and tl.ts; the flip is components/talk/flip.ts and the lines that call it in TalkWindow.tsx. The picture on the button did not change in this plan. The API, the database, the service worker and the layout baselines need no change.

### Plan 027 (Piso is shown to every visitor)

Two ways to take the chat away from visitors again, and either is enough.

Without a change to the code: in the Vercel dashboard, add the environment variable NEXT_PUBLIC_TALK with the value off for Production, then redeploy the latest production deployment with the build cache off (the value is written into the files at build time). The site is then the hidden build of plan 023: the chat shows only in a browser that opened an address with ?talk=on. Removing the variable and redeploying shows the chat again.

With a revert: revert the merge commit of the pull request and let Vercel deploy. A device that had opened ?talk=off keeps a stored "off", which the older code reads as no mark, so nothing needs cleaning.

Web only either way. The API, the database, the service worker and the layout baselines need no change.

### Plan 026 (the chat's character is Piso)

To go back from the photograph of the coin to the drawn coin only (D52 to D51): revert the commit "feat: Piso's picture is a photograph of the real one peso coin" and let Vercel deploy. The files in apps/web/public/piso go with it, and nothing else depends on them.

Web only. Revert the plan's commits (or the merge commit of the pull request, which takes the hidden chat of plan 023 with it) and let Vercel deploy. The front page's and the Talk page's "Talk to Piso" and the line under it say "Talk to Rizal" again, and the tab title with them. The API, the database, the service worker and the layout baselines need no change.

### Plan 024 (page titles)

Web only. Revert the merge commit of the pull request and let Vercel deploy. Every tab says "RizalAI" again. The API, the database, the service worker and the layout baselines need no change.

### Plan 025 (the menu button in the bar on a phone)

Web only. Revert the merge commit of the pull request and let Vercel deploy. The bar loses the button below 1024px, and a phone reaches the pages from the menu at the foot of each page again. The contents page's layout baseline reverts with the commit. The API, the database and the service worker need no change.

### Plan 022 (one bar on every page, Rizal's full story)

Web only. Revert the merge commit of the pull request and let Vercel deploy. The life page goes back to five dates, the front page's Rizal band to its old form (with its second start button), and the contents page to its own bar and its own row of menu links at the foot; the contents layout baselines revert with the commit. A revert also takes back three things that reach past those pages: blocks that slide in start as soon as any part of them is on screen (before, at 8 percent of their own height); a printed page shows every block, and its foot band no longer prints over the last lines; and on a phone a row or the feedback link of the contents page, reached by keyboard, ends above the start button's bar. None of them holds data. No cache name needs a bump: the service worker asks the network first for every page.

### Plan 021 (the menu opens pages)

Web only. Revert the merge commit of the pull request, bump the service worker cache name (public/sw.js and the number in lib/theme/manifest.test.ts), and let Vercel deploy. The menu scrolls to the front page's sections again; /works, /life, /talk, /quiz and /contact stop existing, so a link someone saved to one of them shows the not-found page.

### Plan 020 (synopsis audio, language by place)

Web only. Revert the merge commit of the pull request and let Vercel deploy. The covers go back to playing lesson 1's first line, and every first visit opens in English again. A visitor's stored language choice is untouched either way.

### Plan 019 (the quiz is optional)

API and web. Revert the merge commit of the pull request; that also reverts packages/contracts/schema.json and apps/web/lib/types.generated.ts. Leave the migration in place: `user_progress.read_at` is nullable and the older API ignores it, so no downgrade is needed (to remove it anyway, `alembic downgrade 7c1e5a90b2d4`). After a revert, a chapter that was only read, with no quiz, shows as not done again and the chapter after it locks; the rows are kept, so applying the plan again restores them.

### Plan 017 (the landing page)

Web only. Revert the merge commit of the pull request, and bump the service worker cache name (public/sw.js and the number in lib/theme/manifest.test.ts), then let Vercel deploy. The home address is the contents page again for everyone, /chapters is gone, and the home layout baseline reverts with the commit. The API and the database need no change. To take down only the Fili cover (for example if its rights are questioned): restore brand/books/fili-title-source.jpg and its crop in scripts/render-books.cjs from commit 4f1f89c, re-run the script, and put back the title page caption in en.ts and tl.ts.
