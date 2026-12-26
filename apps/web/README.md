# RizalAI web

Next.js 15 App Router, TypeScript, Tailwind v4, shadcn/ui (Base UI), TanStack Query. Mobile-first: the layout is a phone layout below 768px, a wider reading column from 768px, and a three-column tree from 1024px (D38). Colors are the old book of D40: the flag's exact blue, red and yellow on aged paper with sepia ink in light, and a lamplight brown set in dark, all in app/globals.css; dark mode follows the system setting until the learner taps the sun and moon button in the header, which stores a per-device choice that an inline script applies before the first paint. A Vitest parses the tokens to keep every text pair at 4.5:1 and non-text pair at 3:1 in both schemes. Type is Old Standard TT for reading, Pinyon Script for the wordmark, unit titles and the reflection header, Nunito for controls, all self-hosted through next/font. The symbols under components/motif are single-color SVG line art; the Rizal portrait assets under public/rizal are rendered from the committed public domain photograph by scripts/render-rizal.cjs. Node 22 and pnpm 9.

## Run

```
cp .env.example .env.local     # mock mode by default
pnpm install
pnpm dev                       # http://localhost:3000
```

Mock mode serves fixtures from `lib/api/fixtures.ts`, so the tree and the lesson play with no backend. To use the real API, clear `NEXT_PUBLIC_API_MODE` and point `NEXT_PUBLIC_API_URL` at it (the API's `CORS_ORIGINS` must list this app's origin, which the API's default already does for http://localhost:3000); the first visit asks the API for an anonymous session and keeps the token in localStorage.

## Test

```
pnpm test        # Vitest, jsdom, 80 percent coverage gate on components/ and lib/
  i18n/                every interface string: en.ts, tl.ts (typed by en.ts), useT()
pnpm test:e2e    # Playwright, iPhone 13 viewport, plays the lesson end to end in mock mode
pnpm typecheck
pnpm lint
```

## Types from the API

`lib/types.generated.ts` is generated from `packages/contracts/schema.json`. Never edit it. After a contract change on the API side:

```
pnpm gen:types
```

## Layout

```
app/
  layout.tsx           fonts, providers, phone column, service worker
  page.tsx             the contents page (home)
  lesson/[id]/page.tsx runner
components/
  tree/                Contents, ChapterRow, ReadingBar, and the desktop side columns
  runner/              Runner (state from lib/runner), VignettePlayer, ExerciseView, TileBank
  ui/                  shadcn components
lib/
  api/                 client (http and mock), fixtures
  auth/                anonymous session from the API, kept in localStorage
  runner/              reducer and grading, pure and unit tested
e2e/                   Playwright
public/                manifest, icon, service worker
```

## Frontend decisions, explained

- The runner is a pure reducer in `lib/runner/reducer.ts` and the component only renders state. That is why every exercise transition is local and why the logic is tested without a browser.
- The API client is the only network path. Pages call it through TanStack Query, which handles loading, caching, and retries.
- The answer key ships with the lesson. Grading is local for the 200ms budget; the server re-grades at completion (plan 002).
- shadcn here is the Base UI flavor, so triggers take a `render` prop rather than `asChild`.
