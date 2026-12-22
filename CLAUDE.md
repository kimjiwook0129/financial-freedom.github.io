# CLAUDE.md — Financial Freedom Dashboard

## Git & Commit Rules

- **NEVER commit directly to the `main` branch.** Always create a feature branch.
- **NEVER create commits unless explicitly told to do so.**
- When committing, follow the existing commit message style (imperative mood, concise summary).
- **After making codebase changes, keep `CLAUDE.md`, `README.md`, and `README.ko.md` up-to-date** to reflect any new features, changed behavior, or structural changes.

## Project Overview

A bilingual (Korean/English) financial freedom calculator that projects net worth over time, determines financial freedom age, and visualizes results with interactive charts. Deployed as a static site on GitHub Pages.

**Live URL:** https://kimjiwook0129.github.io/financial-freedom.github.io/

## Tech Stack

- **Astro** v7 — static site generator (SSG), no server runtime
- **TypeScript** — pure logic in `src/lib/`, DOM and canvas code in `src/scripts/`
- **Tailwind CSS** v4 — configured in `src/styles/global.css`; there is no JS config file
- **Chart.js** v4 — line charts with a custom milestone plugin
- **Pretendard** — Korean web font (CDN)
- **Vitest**, **Playwright**, **axe** — unit, browser and accessibility tests
- **Biome** — lint and format (`.astro` and `.md` files are excluded)
- **Cloudflare Workers** + **Upstash Redis** — dormant state-persistence backend in `worker/` (not called by the web client; see No Save/Share below)
- **GitHub Actions** — checks every PR; deploys to GitHub Pages on push to `main`

## Project Structure

```
src/
  lib/                   # Pure logic: no DOM, no module state
    types.ts             # Lang, Currency, FieldKey, RawInputs, SimulationInput/Result
    i18n.ts              # messages(lang): every UI string in Korean and English
    money.ts             # Formatting, digit grouping, KRW/USD limits and conversion
    inputs.ts            # Field kinds, defaults, readInputs() validation and parsing
    calculation.ts       # simulate(): net worth projection, freedom and depletion age
    summary.ts           # summarize(): text for the three headline figures
  scripts/               # Browser code
    dashboard.ts         # Page state (lang, currency), events, render()
    charts.ts            # Chart.js setup, press-and-drag tooltip, text alternatives
    milestones.ts        # Chart.js plugin: labelled vertical lines
  components/            # Header, InputPanel, Field, Results, Footer
  layouts/BaseLayout.astro
  pages/index.astro
  styles/global.css      # Color roles for light and dark, shared component classes
tests/
  unit/                  # Vitest, one file per lib module
  e2e/                   # Playwright, desktop and mobile
docs/images/             # README screenshots
worker/                  # Dormant — kept for a possible Save/Share revival
  src/index.ts           # Cloudflare Worker: POST/GET/PUT /state → Upstash Redis
  wrangler.toml          # Worker config (name, CORS origins, env-specific vars)
  .dev.vars              # Local-only Upstash secrets for wrangler dev (gitignored)
.github/workflows/ci.yml # Lint, types, tests, build, deploy
```

## Architecture

`render()` in `dashboard.ts` is the only path from inputs to screen:

```
field values → readInputs() → simulate() → summarize() → headline figures
                                         → charts.render() → canvases
```

- **State:** `lang` and `currency` live in `dashboard.ts` and are passed down as arguments. The theme is the `dark` class on `<html>`.
- **First paint:** components render the Korean/KRW defaults at build time with the same `lib` functions, so the page is correct before the script runs.
- **Translated text:** elements carry `data-text="path.in.Messages"`; `setLang()` fills them in. `Messages` is typed, so a missing translation is a type error.
- **Colors:** every color is a CSS variable in `global.css`. Charts read the same variables, so a theme change only needs a re-render.
- **Invalid input:** the last valid projection stays on screen, dimmed with `data-stale`. It follows language and theme changes but keeps the currency it was calculated in.

## Key Design Decisions

- **No UI framework** — plain DOM code, no React/Vue/Svelte
- **Language ≠ Currency** — independent toggles; large number units follow the language, not the currency
- **Dark mode default** — light theme available via toggle
- **Press to read values** — chart tooltips appear only while pressing or dragging, never on hover
- **No Save/Share** — the web client has no state persistence; inputs reset on reload and the URL hash is ignored. The `worker/` backend (Upstash Redis, 72h TTL) is kept but nothing in `src/` calls it. The former client code is in commit `5538349` (`src/lib/api.ts`, `src/lib/hash.ts`, Save/Share UI in `index.astro`).
- **Conversion factor 1000** — approximate KRW/USD conversion for quick switching, not real exchange rates

## Commands

```bash
# Dashboard (from project root)
npm run dev        # Local dev server (localhost:4321)
npm run build      # Production build to dist/
npm run preview    # Preview production build locally
npm run format     # Format and lint with fixes
npm run typecheck
npm test           # Unit tests
npm run test:e2e   # Browser tests; run `npm run build` first

# Worker (from worker/)
npm run dev -- --env dev   # Local worker dev server (localhost:8787, allows localhost CORS)
npm run deploy             # Deploy worker to Cloudflare production
```

## Deployment

### Dashboard
`.github/workflows/ci.yml` runs all checks on pull requests and on `main`. On `main` it then deploys the build that passed the browser tests. The base path is `/financial-freedom.github.io` (configured in `astro.config.mjs`).

### Cloudflare Worker (dormant)
Not used by the web client. Deploy from `worker/` directory via `npm run deploy` (requires `wrangler login`). Upstash credentials are stored as Cloudflare secrets (`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`), not in code.

**Worker URL:** `https://financial-freedom-api.financial-freedom.workers.dev`

### Local Development

The dashboard needs no backend: `npm install && npm run dev` from the project root. To run the dormant worker, create `worker/.dev.vars` with `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN`, then `cd worker && npm run dev -- --env dev`.

See [SETUP.md](SETUP.md) for full first-time setup instructions.
