# RizalAI API

FastAPI backend. Python 3.12, uv, SQLAlchemy async, Alembic, pgvector.

## Run locally

Needs a Postgres with the pgvector extension. Locally that is the apt-installed Postgres 16 on port 5432 with databases `rizalai` and `rizalai_test`.

```
cp .env.example .env
uv sync
uv run alembic upgrade head
uv run rizalai seed
uv run uvicorn rizalai.main:app --reload
```

Then `GET http://localhost:8000/health`. The web app calls the API from the browser, so `CORS_ORIGINS` must list its origin; the default already allows `http://localhost:3000` and `http://127.0.0.1:3000` (D36). Set `SESSION_JWT_SECRET` in `.env` (any long random string locally), then `POST /session/anonymous` returns a token to send as a Bearer header on the authed endpoints.

## Test

```
uv run pytest          # runs migrations against rizalai_test, 80 percent coverage gate
uv run ruff check src tests alembic
uv run mypy
```

## Layout

```
src/rizalai/
  main.py        app factory, /health
  config.py      settings from env
  auth/          session issuing, JWT verification, current_user dependency
  contracts/     Pydantic contracts, JSON Schema export
  content/       YAML loader, hashing, stable ids, seed
  lessons/       GET /lessons/{id}, GET /tree
  users/         GET /me
  db/            models, session
alembic/         migrations
tests/           unit (no db), integration (real db, rolled back per test)
```

## Endpoints

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | /health | no | db check |
| POST | /session/anonymous | no | issues a year-long anonymous token and creates the learner |
| GET | /me | yes | the learner, reads X-Timezone |
| GET | /tree | yes | units and lessons with locked, active, done status |
| GET | /lessons/{id} | yes | whole lesson including answers, for local grading |
| GET | /lessons/{id}/reflection | yes | passage layers plus the cached or freshly generated reflection |
| POST | /attempts | yes | one answer, graded server-side |
| POST | /lessons/{id}/complete | yes | re-grades attempts since the last completion, awards XP, streak, FSRS |
| GET | /review/due | yes | up to ten due review items |
| POST | /review/answer | yes | reschedules through FSRS; 409 when the exercise is not due |
| GET | /audio/{key} | no | pre-rendered audio from the local or S3 store, cached for a year; one byte range is answered with 206 |

## Commands

```
uv run rizalai seed                                   # content/ YAML to Postgres, idempotent
uv run rizalai export-contracts ../../packages/contracts/schema.json
uv run rizalai ingest noli_tl                         # also noli_es, noli_en; downloads and caches the text
uv run rizalai tts-bakeoff --lines 3                  # samples/tts/<engine>-<voice>-NN.*, listen on a phone
uv run rizalai render-audio                           # render each line without a clip into content/audio
uv run rizalai bootstrap --audio --dry-run            # what publishing the committed clips would do
uv run rizalai reflections list                       # cached reflections with status and scores
uv run rizalai reflections reject <cache id>          # bust one so the next request regenerates
```

```
uv run rizalai eval-reflection --models anthropic/claude-opus-5,qwen/qwen3.8-max-0902
uv run rizalai eval-summary ../../evals/reflection/results/<run>   # after filling scores.csv
```

Provider switches, all defaulting to fakes so a fresh checkout runs with no keys: LLM_PROVIDER (fake, openrouter, anthropic; OpenRouter is production, D32), EMBEDDINGS_PROVIDER (fake, deepinfra), AUDIO_STORE (local, s3 for a Railway bucket). No variable names the TTS engine: `content/audio.yaml` does (the test fixtures name the fake one). Browser access is set by CORS_ORIGINS (comma-separated origins, default the local web app) and the optional CORS_ORIGIN_REGEX for Vercel previews (D36).

## Rendering real audio

The lesson audio is rendered once, by hand, and committed (docs/plans/015-audio.md). `content/audio.yaml` names the engine (VoxCPM2), the three voices (men, women, narrator), who speaks in which, and which lines use another take.

The model is not a dependency of the API. `requirements-render.txt` pins the environment that rendered the approved clips; its first lines say how to install it into a venv of its own, with this package on top. ffmpeg must be on PATH. With that venv active, from `apps/api`:

```
OMP_NUM_THREADS=12 rizalai render-audio
```

It renders every vignette line and listen_tap transcript that has no clip yet into `content/audio`, prints `rendered N, skipped N, failed N`, names each line it could not render with the reason its engine gave (for a clip that is cut off at the end, the cure is another take of that line under `lines` in `content/audio.yaml`), and exits 1 when any failed. It reads no audio store and opens no database. `--out DIR` renders somewhere else, `--content-dir DIR` reads other content.

The approved clips were made with 12 threads. Measured on 2026-12-25: with 12 threads a line comes out sample for sample the same as before; with 8 or 16 threads it is the same take with rounding-level differences (at most 72 of 32768). So another thread count is fine for a new line, but it will not reproduce an old clip exactly.

A new clip is listened to, then committed. After the deploy, `rizalai bootstrap --audio` publishes it and `rizalai smoke --audio` checks it (docs/deploy.md, section 3, step 4).

## Word orders for review

`rizalai orders` lists the word orders a token exercise's tiles can build, so a reviewer only has to judge which ones are natural and belong in `accepted_orders` (D34). It needs no database.

```
uv run rizalai orders ../../content/units/02-san-diego/01-the-town.yaml --key ex4
```

For each token exercise it prints the primary order, the listed orders it can reach, any listed order the rule cannot reach, and the unlisted candidates with the smallest changes first. By default each run of adjacent particles (po, ba, na, pa, ako, and so on; function words for English targets) moves as one block. `--split` moves each particle on its own, `--bank` also drops, swaps or adds bank particles, `--phrases` moves whole phrases (kay ..., sa ...), `--clitics a,b` replaces the mover list, and `--max N` caps the printout (default 50). Naturalness stays a human call.
