# Contributing to SketchForge

Thank you for helping improve SketchForge! All contributions follow MIT licensing and must stay 100% original (never copy third-party proprietary whiteboard code or assets).

## Development Setup

```bash
npm install
npm run dev        # Start Vite dev server (http://127.0.0.1:5173)
npm run server     # Start optional Yjs collaboration WebSocket server (port 1234)
```

## Verification Checks Before Opening a PR

All changes must keep strict TypeScript, ESLint, Vitest unit/benchmark tests, Playwright E2E tests, and production builds green:

```bash
npm run typecheck  # tsc -b --noEmit (strict mode)
npm run lint       # eslint .
npm test           # Vitest unit tests + 10k R-tree benchmark
npm run build      # Vite production PWA build
npm run build:lib  # Standalone <SketchForge /> React embed package
npm run test:e2e   # Full Playwright end-to-end suite
```

## Project Conventions

- **Canvas-First Rendering**: Elements render through HTML Canvas 2D (`src/engine/renderers/`) rather than DOM nodes per shape. Only active inline overlays (cell editors, rich embeds, text input) use temporary positioned overlays.
- **Accessibility & i18n**: Interactive controls must carry explicit `aria-label`/`aria-pressed` semantics and support LTR & RTL layouts cleanly. Add translation strings to `src/i18n/locales.ts`.
- **No Stubs or Fake Controls**: Every visible toolbar, menu, or modal control must invoke real state or service logic.
- **Tests Required**: Include Vitest unit tests for geometry, serialization, layout, or state logic and Playwright E2E coverage for new UI flows.
