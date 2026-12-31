# Deploy

Railway hosts the API, a Postgres service and a storage bucket in one project (DECISIONS.md D33, D37). Vercel hosts the web app (D11, D36). Both deploy from main automatically once connected; Railway waits for CI. Plan 007 (docs/plans/007-deploy.md) is the first deploy. Steps marked "owner" create billable or account-bound resources; steps marked "agent" are run by the architect session with the Railway MCP and the CLI once the resources exist. The first deploy happened on 2026-09-25 through the Railway MCP; the real names are recorded below. Project rizal-ai (id 4d761190-0333-476c-86e7-73bee551fa9c) in the jacob-rafal workspace, environment production, region asia-southeast1 (Singapore); services pgvector (Postgres 18 with pgvector from template 3jJFCA, volume 50 GB, public TCP proxy shuttle.proxy.rlwy.net:34659), api (this repo, main), bucket audio (region sin). API domain: https://rizal-ai.up.railway.app.

## 1. Railway project (owner)

1. Create a project named rizal-ai in the jacob-rafal workspace.
2. Add Postgres from the pgvector template (railway.com/deploy/3jJFCA), not the default Postgres template: the default image has no extensions and the first migration runs `CREATE EXTENSION IF NOT EXISTS vector`. Enable Public Access (TCP proxy) on the database so the bootstrap can run from a laptop; it can be disabled again afterwards.
3. Add a storage bucket named audio. Each environment gets its own bucket and credentials. Railway exposes ENDPOINT, BUCKET, ACCESS_KEY_ID, SECRET_ACCESS_KEY and REGION as reference variables; the real S3 bucket name carries a hash, so never assume "audio".
4. Add the API service from the GitHub repo JakeCob/rizal-ai. Settings: root directory empty (the image is built from the repo root so content/ ships in it), Dockerfile path `/apps/api/Dockerfile` (variable RAILWAY_DOCKERFILE_PATH), watch paths `/apps/api/**` and `/content/**`, pre-deploy command `alembic upgrade head` with a timeout of about 300 seconds, healthcheck path `/health` with a 120 second timeout, restart policy on failure with 5 retries, and "wait for CI" on (a dashboard-only setting the MCP cannot set; still off as of the first deploy). The start command stays empty (the Dockerfile runs uvicorn). railway.toml is gone: Railway deprecated config files and they never followed the root directory.
5. Generate a domain for the API service (done: https://rizal-ai.up.railway.app, target port 8000).
6. Generate a session secret with `openssl rand -hex 32` and keep it as `<session secret>`.

## 2. API variables (agent, through the Railway MCP once the services exist)

```
ENV=production
DATABASE_URL=postgresql+asyncpg://${{pgvector.PGUSER}}:${{pgvector.PGPASSWORD}}@${{pgvector.PGHOST_PRIVATE}}:${{pgvector.PGPORT_PRIVATE}}/${{pgvector.PGDATABASE}}
SESSION_JWT_SECRET=<session secret>
CORS_ORIGINS=https://rizal-ai.vercel.app
CORS_ORIGIN_REGEX=
LLM_PROVIDER=openrouter
OPENROUTER_API_KEY=<key, when the owner provides it; until then LLM_PROVIDER=fake>
AUDIO_STORE=local
AUDIO_BASE_URL=https://rizal-ai.up.railway.app/audio
PORT=8000
RAILWAY_DOCKERFILE_PATH=apps/api/Dockerfile
LOG_LEVEL=INFO
```

PORT is set explicitly to 8000 because the generated domain targets port 8000 (the Dockerfile's EXPOSE) while Railway otherwise assigns 8080. Audio (plan 015): with AUDIO_STORE=local and AUDIO_LOCAL_DIR left unset, the API serves the approved clips from the `audio` folder of the content directory, which is committed and ships in the image. AUDIO_BASE_URL is written into every lesson's audio URLs, so it is the API's public address followed by /audio. The S3 variables (S3_ENDPOINT_URL, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_REGION) are unused until audio moves to a bucket: nothing reads them under AUDIO_STORE=local, and the values on the service were refused by the bucket on 2026-12-25 (docs/tech-debt.md). CORS_ORIGINS was set to https://rizal-ai.vercel.app before the Vercel project existed; correct it once Vercel assigns the real production domain.

Notes. The settings rewrite a plain `postgresql://` URL to the asyncpg scheme, but composing it from the PG parts on the private domain keeps traffic inside the project. If you paste a public connection string instead, drop any `?sslmode=...` query: the settings rewrite the scheme but keep the query, and asyncpg rejects libpq's sslmode parameter. `pgvector` is the Postgres service's name as the dashboard shows it. Set ENV=production. If ENV is left unset, Railway's injected RAILWAY_ENVIRONMENT makes the API run as production anyway, and if ENV is set to anything else on Railway the API refuses to start. In production the API refuses to start, and names each variable, when SESSION_JWT_SECRET is empty; when CORS_ORIGINS lists only localhost origins or is unset; when DATABASE_URL is unset or points at localhost; when LLM_PROVIDER is not written out (LLM_PROVIDER=fake is accepted, for the first deploy before the OpenRouter key exists); when the chosen provider's key (OPENROUTER_API_KEY or ANTHROPIC_API_KEY) is empty; when AUDIO_BASE_URL is empty, points at localhost, is not https or has a path that does not end in /audio, with either audio store; and, under AUDIO_STORE=s3, when any of S3_ENDPOINT_URL, S3_BUCKET, S3_ACCESS_KEY_ID or S3_SECRET_ACCESS_KEY is empty. EMBEDDINGS_* are not checked, because only the CLI uses them. The pre-deploy `alembic upgrade head` imports only the settings, not the app, so migrations run even when this check would stop the server; a deploy with a bad config migrates and then fails its healthcheck, naming the missing variable in the deploy logs. CORS_ORIGIN_REGEX stays empty because previews run in mock mode (D37); set it only when a preview must reach the real API, anchored on the scope suffix Vercel appends (for example `https://rizal-ai-(git-[a-z0-9-]+|[a-z0-9]{9})-<scope>\.vercel\.app`), knowing that a `.vercel.app` hostname can still be claimed by another account, so the regex narrows but does not prove ownership. Leave unset: TEST_DATABASE_URL, AUTH_JWKS_URL, EMBEDDINGS_*, AUDIO_LOCAL_DIR, ANTHROPIC_API_KEY. TTS_ENGINE and XTTS_SPEAKER_WAV no longer exist (the engine is named in content/audio.yaml); a service that still has them set starts as before and ignores them. LOG_LEVEL defaults to INFO (plan 008); set WARNING to quiet the Railway logs.

## 3. First deploy and bootstrap (agent)

1. Connecting the GitHub source triggers the first deploy. The pre-deploy step runs the migrations; a failure blocks the deploy instead of crash-looping. Then `GET https://rizal-ai.up.railway.app/health` returns `{"status":"ok","db":"ok"}` on the empty schema. On 2026-09-25 the first deploy built in about a minute and all five migrations ran in pre-deploy.
2. Bootstrap inside the API container, where the content and the corpus texts are baked in and the private database domain resolves, with the Railway CLI logged in to an account on the workspace (no secret leaves Railway):

```
railway ssh -p 4d761190-0333-476c-86e7-73bee551fa9c -e 395aec36-7dfc-4777-a8a2-c4482dfdf1c3 -s api -- rizalai bootstrap
```

A pre-deploy command chained with `&&` did not run the bootstrap (only the first command ran), so the pre-deploy stays `alembic upgrade head` and the bootstrap is this explicit step; re-run it after every content change (it is idempotent and refuses learner-data loss without `--allow-learner-data-loss`). Once audio is live the command after a content change is `rizalai bootstrap --audio` (step 4), and that one runs only inside the container, never from a laptop over the proxy: it checks and serves the clips of the machine it runs on, and a laptop's checkout is not the image. For a plain bootstrap, the local alternative over the TCP proxy still works with the public URL rewritten to the asyncpg scheme:

```
ENV=production DATABASE_URL=postgresql+asyncpg://<user>:<password>@shuttle.proxy.rlwy.net:34659/rizalai uv run rizalai bootstrap
```

It takes an advisory lock, checks the database is at the migration head, ingests the three committed Gutenberg texts (apps/api/data/raw, byte-identical to the files the hand alignment was built on; each edition is skipped when its rows already exist), seeds the content, and exits non-zero unless it ends with 3 units, 8 lessons, 70 exercises and 0 unresolved refs (numbers as of plan 007; the command reads the totals from the content itself). A second run changes nothing. Embeddings are left empty (nothing on the request path reads them); run with `--embed` and EMBEDDINGS_* set when retrieval for extras ships.
3. Smoke test from the same machine:

```
uv run rizalai smoke --base-url https://rizal-ai.up.railway.app --origin https://rizal-ai.vercel.app
```

It checks /health, a CORS preflight from the web origin, POST /session/anonymous, GET /me, GET /tree (8 lessons), and the first published lesson with its passages, and exits non-zero on any failure. On 2026-09-25 it passed 6 of 6 after the bootstrap (12,114 passages, 3 units, 8 lessons, 70 exercises, 0 unresolved refs).

Once audio is live, the standing production check is the same command with `--audio`. It adds two checks: every vignette line and every listen_tap of every published lesson has a clip under the API's own /audio/, with the first clip fetched whole; and every clip answers a `Range: bytes=0-1` request with 206, a Content-Range, two bytes and an audio content type. A clip that answers a range with a plain 200 fails the second check, because Safari on iPhone plays nothing from such a server.
4. Audio (plan 015). The clips are content: each one is rendered on a machine that has the model (apps/api/README.md), heard by the owner, and committed under content/audio, so it ships in the API image. Publishing writes the URLs into the lessons, through the guarded bootstrap. In this order:
   1. Once: set `AUDIO_STORE=local` on the API service and leave `AUDIO_LOCAL_DIR` unset. Clips are then served from the image.
   2. Merge and deploy the web player first. It is safe without audio: play buttons stay disabled and listening exercises stay skipped.
   3. Merge and deploy the API branch. Check that the container runs the commit the clips were rendered from: the bootstrap prints it as `image commit`. That line is printed only for an image Railway built from GitHub (it reads RAILWAY_GIT_COMMIT_SHA); an image deployed from the CLI prints none, and then the commit cannot be checked this way.
   4. Dry run, inside the container through `railway ssh` and never from a laptop over the database proxy (the bootstrap checks the clips of the machine it runs on). Read its audio line and its clips line. In production the clips line must read `clips: 0 would be copied to the audio store`: the store is the clips folder of the image, so there is nothing to copy. Any other number means the store is not that folder; stop and check AUDIO_STORE and AUDIO_LOCAL_DIR.

      ```
      railway ssh -p 4d761190-0333-476c-86e7-73bee551fa9c -e 395aec36-7dfc-4777-a8a2-c4482dfdf1c3 -s api -- rizalai bootstrap --audio --dry-run
      ```

      Then run the same command without `--dry-run`. Do it when no tester is in a lesson: an open lesson would score its two newly playable listening exercises as missed, once. The bootstrap refuses, and writes nothing to the database or to the audio store, when a clip is not in content/audio; when the audio store is a bucket or another folder and holds other bytes under a clip's key; when the database is not local and the audio store is a local folder other than the clips folder (a leftover AUDIO_LOCAL_DIR: clips copied there would be gone at the next deploy); when the database is not local and AUDIO_BASE_URL is local or does not end in /audio; and when a line that has audio would lose it, because its text changed or its id was renamed or removed. Clips are copied to the store only after every one of these checks, and the others of the bootstrap, has passed.
   5. Smoke test with audio:

      ```
      uv run rizalai smoke --base-url https://rizal-ai.up.railway.app --origin https://rizal-ai.vercel.app --audio
      ```

   6. On an iPhone: tap a line; tap another while it plays; tap the same line twice quickly; tap a line and continue into the exercise; lock and unlock, then tap; tap in airplane mode, go back online, tap again; set the ringer switch to silent and tap.
   7. After launch, `rizalai bootstrap --audio` is the standing command after any content change, and `rizalai smoke --audio` the standing check. A changed line needs its clip rendered, heard and committed first. A plain `rizalai bootstrap` and a plain `rizalai seed` keep the URL of every line whose text and id are unchanged. Both refuse, name the lines and write nothing when a line that has audio would lose it (a changed text, or a renamed or removed line id or exercise key). `rizalai bootstrap --allow-audio-loss` lets those lines go silent; `rizalai seed` has no such flag. `rizalai bootstrap --clear-audio` sets every line back to silent (docs/rollback.md).

   Never:
   - `rizalai render-audio` inside the container. The image has no model, and a clip is rendered, heard and committed before it ships.
   - `railway variables`, `railway run env` or `railway bucket credentials` in a shared or agent terminal: they print secrets.
   - A lifecycle rule on the bucket.

## 4. Vercel project (done 2026-09-26 through the CLI with an owner token)

Project rizal-ai (prj_8w7SXOY7QyyulSG2yo25RxvLkf2h) in the owner's personal scope jacob-matthew-rafals-projects, production domain https://rizal-ai.vercel.app. Vercel's default pnpm rejects the v9 lockfile and the corepack pin in apps/web/package.json is not read for a subdirectory root, so the project's install and build commands are `npx -y pnpm@9.15.9 install --frozen-lockfile` and `npx -y pnpm@9.15.9 build`. Until the GitHub app is installed on the personal account (dashboard, one click), production deploys run from the repo root with `vercel deploy --prod --yes --token <token>`; the CLI honours the root directory setting, and .vercelignore keeps the API and docs out of the upload. .vercelignore must not list .git: Vercel applies the file to deployments from GitHub too, and the build-skip command in step 1 needs the repository (the CLI leaves .git out of an upload by itself). With .git listed, every push after a branch's first one failed in about a second (plan 014 A).

1. Import JakeCob/rizal-ai as a Hobby project. Root directory `apps/web`, framework Next.js, install `npx -y pnpm@9.15.9 install --frozen-lockfile`, build `npx -y pnpm@9.15.9 build`, Node 22.x. Keep "Include files outside the Root Directory in the Build Step" on (a test imports packages/contracts). apps/web/package.json pins pnpm 9 through packageManager; set ENABLE_EXPERIMENTAL_COREPACK=1 so Vercel honours it. apps/web/vercel.json skips builds for pushes that touch neither apps/web nor packages/contracts: its command exits 0 to skip and 1 to build, and ends with `|| exit 1` so that a git failure builds, because Vercel fails the deployment on any other exit code. apps/web/vercel.test.ts runs the command against small repositories. To read a failed deployment's log from a terminal: `vercel inspect <deployment id> --logs --scope jacob-matthew-rafals-projects`.
2. Production environment variables: `NEXT_PUBLIC_API_URL=https://rizal-ai.up.railway.app` (https, no trailing slash); leave NEXT_PUBLIC_API_MODE unset.
3. Preview environment variables: `NEXT_PUBLIC_API_MODE=mock` (previews play the fixture lesson and never touch the production database). NEXT_PUBLIC_API_URL may be omitted. In production, optionally NEXT_PUBLIC_FEEDBACK_URL: where "Send feedback" goes, a new GitHub issue when unset. Leave NEXT_PUBLIC_TALK unset: the chat with Piso is then shown to every visitor (D53). Setting it to `off` and redeploying hides the chat from visitors without a change to the code (docs/rollback.md, Plan 027).
4. Note the production domain Vercel assigns as `rizal-ai.vercel.app` and give it to the agent for CORS_ORIGINS. NEXT_PUBLIC values are inlined at build time: changing either needs a redeploy without the build cache.
5. Open `https://rizal-ai.vercel.app` on the phone, start a lesson, and play it through. The service worker registers for the first time on this deploy (D25); a stale shell is fixed by the next deploy because the cache is network-first.

## 4b. Opening the chat (plan 033, owner's word needed for each step)

The chat is off until these are done, in this order. Each one changes production, so each needs the owner's go-ahead.

1. The API is deployed with migration b4e6d2a81f37 (the release command runs it). Nothing changes for a visitor.
2. Variables on the API service, set in the Railway dashboard by the owner, never in chat or GitHub: `OPENROUTER_API_KEY`, `TALK_PROVIDER=openrouter` (and leave `LLM_PROVIDER` as it is: the lesson reflections read that one, and it stays on fake, D61), `EMBEDDINGS_PROVIDER=openrouter` (the owner's choice, 2026-12-30: one key for both), `TALK_MODEL=<the model the test set chose>`. Leave `TALK_ENABLED` unset for now. `TALK_REASONING_EFFORT` is medium unless set (D62, the level gpt-6-luna passed the gate at); leave it.
3. Load the sources once: `uv run rizalai talk-sources --embed`, through `railway ssh`. It stores the Life page's notes and embeds every passage that has no vector (some thousands, a few cents). It writes to source_passages only. It is not a seed and not a bootstrap: lessons, audio and learners are untouched, and it is safe to run again.
4. Run the test set and read the reports: `uv run rizalai talk-eval --models <id>,<id> --out <folder>`. It asks each model the 50 questions of evals/talk/questions.yaml through the same search, prompt and checks as a visitor's, counts nothing against the limits, and costs what 50 to 100 model calls cost per model and run. It asks the whole set three times (`--runs`), because one run is not a steady measure (D62), and writes a report for each run. It exits 1 unless every model passed the gate (declining, the rules, quotes, false premises) in all three. Nothing opens until a model passes the gate three runs in a row and the owner has read its Tagalog. `TALK_REASONING_EFFORT` goes with the model: medium for gpt-6-luna, and the other two were measured at low only.
5. `TALK_ENABLED=true` on the API. Then `NEXT_PUBLIC_TALK_LIVE=on` on Vercel, and a redeploy of the web. The chat's "every answer is a sample" note goes away with that build, and the privacy page (/privacy) changes its chat part from "nothing typed leaves the browser" to where a question is sent. That text names OpenRouter: if the provider is another, change `privacyTalkLive` in apps/web/lib/i18n (both languages) before this step.
6. Check on the first day: one real question on a phone; that the counts appear (`select * from talk_usage`); that two visitors on different networks get different address keys (if every row shares one key, the edge is not passing X-Real-IP and the per-address limit would cap the whole app at 50 a day: raise TALK_DAILY_PER_ADDRESS until it is fixed); the spend on the OpenRouter dashboard against the spend row.

To close it again: docs/rollback.md, Plan 033.

## 5. Rotation and rollback

Rotating SESSION_JWT_SECRET signs every learner out (their next visit becomes a new anonymous learner). Rolling back a deploy is a redeploy of the previous image on Railway, or promoting the previous deployment on Vercel. Migrations are forward-only in production. A CORS error on one endpoint while the others work usually means that endpoint returned an unhandled 500; read the API logs before touching the origin variables (docs/rollback.md).
