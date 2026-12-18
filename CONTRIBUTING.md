# Contributing to Everwild

Everwild is a desktop WebGPU driving game with a fixed, streamed county. Read
[World architecture](docs/WORLD-ARCHITECTURE.md) before changing world
generation, placement or resource ownership.

## Setup

Use Node.js 24, npm and a desktop browser with native WebGPU enabled:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Every visit uses the same county. Use `?qa=1` to enable local review tools. The
game needs interaction before browsers allow audio. `npm run build` makes the
full distribution in `dist/`; `npm run build:game` makes a smaller optional
distribution in `dist-game/`. Review galleries linked directly from the game
credits are retained; the other review galleries are not part of that build.

## Checks

See the [browser build and streaming audit](docs/performance/BROWSER-CLEANUP.md) for the asset selection rules and the measurements behind them.

```sh
npm test                 # quick Node regression checks
npm run test:world       # legacy authoring and destination checks
npm run test:county      # fixed graph, merge audit and continuous Jolt drives
npm run build && node tests/game-build.mjs --full  # all published galleries, current county
npm run build:game && node tests/game-build.mjs    # optional smaller build
```

To retain all failures instead of stopping at the first one, run
`CHECKS_CONTINUE=1 CHECKS_REPORT=/tmp/everwild-checks.json npm test`.
The same options work with `npm run test:world`. The report preserves each exit
status; continuing does not convert failures into passes. See the current
[cinematic quality evidence](docs/plans/cinematic-quality/evidence/continuation/README.md)
for known baseline failures and missing historical fixtures.

Choose additional checks from `tests/` for the subsystem changed. Many browser
capture scripts currently rely on managed-environment Playwright/Chromium paths;
they are not included in the portable Node suites. The
[Mac performance guide](docs/performance/MAC-PROFILING.md) describes a separate
hardware profile. Run before-and-after comparisons with the same seed, viewport,
device and scenario; cloud software-renderer timing is not hardware FPS.
The `discovery-detours` driving check has intermittently stalled or recovered
in cloud runs. If it fails, retain its output and rerun the suite in isolation;
a passing rerun does not by itself explain the earlier failure.

Include a short description of the change, commands run, seeds or viewpoints
used, and captures for visual changes. State any remaining gaps. Keep generated
builds and `artifacts/` out of commits.

## World and assets

Keep generation deterministic for a seed and independent of chunk creation
order. Preserve road and vehicle clearances, bounded streaming and GPU resource
ownership. Respect the established deserted, gloomy atmosphere. New visual
assets require the reference-first workflow described in
[AGENTS.md](AGENTS.md) and [the art direction notes](docs/art-direction/REFERENCE-FIRST.md).

Record origin, license and modifications for assets and dependencies in
[ASSET-CREDITS.md](ASSET-CREDITS.md) and retain applicable notices. The project
owner has not yet selected a license for the original source; the existing
third-party licenses do not license the rest of the project.
