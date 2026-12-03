# Classic Snake

A small, dependency-light Snake game built with React 19, TypeScript, Vite, and Tailwind CSS.

## Features

- 20 x 20 grid with smooth tick-based movement
- Arrow keys or WASD, Space to pause/resume, R to restart
- Wrap-around or solid wall modes
- Speed increases as the snake grows
- Best score persisted in `localStorage`
- Auto-pause when the browser tab becomes hidden
- Accessible status announcements and board label

## Getting started

Requires Node.js 20 or newer.

```bash
npm install
npm run dev
```

Open the URL printed by Vite (usually http://localhost:5173).

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Preview the production build locally |
| `npm run typecheck` | Run TypeScript without emitting files |
| `npm run lint` | Run ESLint over the project |
| `npm test` | Run the unit and component test suite once |
| `npm run test:watch` | Run tests in watch mode |

## Project structure

```text
src/
  App.tsx          React UI and keyboard handling
  game.ts          Pure game rules: state, reducer, movement, scoring
  storage.ts       Safe localStorage read/write helpers
  main.tsx         React entry point
  index.css        Tailwind import and global styles
  *.test.ts(x)     Vitest tests for game logic, storage, and UI
  test/setup.ts    Test environment setup
```

## How the game works

Game rules live in `src/game.ts` as pure functions. `reducer` handles all state
transitions (`begin`, `setDirection`, `tick`, `togglePause`, `pause`, `toggleWrap`),
which keeps the logic deterministic and easy to test.

Input is queued between ticks: quick turns are validated against the last queued
direction, so a fast "up then left" while moving right cannot reverse the snake
into its own neck. At most two turns are buffered and one turn is consumed per
tick.

`src/storage.ts` wraps `localStorage` with defensive parsing. Corrupt, negative,
or non-numeric values fall back to `0`, so the UI never displays `NaN`.

## Testing

Tests use [Vitest](https://vitest.dev/) with jsdom and Testing Library.

```bash
npm test
```

Coverage is intentionally focused on the important behavior: movement,
collisions, wrapping, scoring, the direction queue, pause/resume, win detection,
storage corruption, and keyboard-driven UI flows.

## Build

```bash
npm run build
```

The output is written to `dist/`. The Vite config uses `vite-plugin-singlefile`,
so the production build is a single self-contained HTML file.
