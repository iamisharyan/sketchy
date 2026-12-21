# Sketchy

**Open-source, local-first, hand-drawn and structured diagramming whiteboard.**  
Sketchy pairs the warmth of hand-drawn sketching (`roughjs` + `perfect-freehand`) with structured engineering diagramming—smart obstacle-avoiding connectors, real editable tables, live Mermaid/PlantUML two-way diagrams, LaTeX math, bring-your-own-key AI, real-time end-to-end encrypted Yjs collaboration, slide presentation mode, multi-language RTL UI, and a 100/100 offline-capable PWA. Every feature is free and built 100% original under the MIT License.

---

## Quick Start

### 1. Run Locally (App + Collaboration Server)

```bash
npm install
npm run dev       # Start Sketchy web studio at http://127.0.0.1:5173
```

In a second terminal, start the real-time Yjs collaboration WebSocket server:

```bash
npm run server    # Starts ws://127.0.0.1:1234 (configure PORT env var as needed)
```

### 2. Optional Tools & Package Builds

```bash
npm run build     # Production PWA build -> dist/ (includes sw.js + manifest.webmanifest)
npm run preview   # Preview production PWA locally
npm run build:lib # Build standalone <Sketchy /> React package -> dist-lib/
npm run mcp       # Start stdio MCP JSON-RPC server (env SKETCHY_BOARD_FILE)
```

### 3. One-Command Self-Hosting (Docker)

```bash
docker compose up --build
# Web Studio: http://localhost:4173
# Collab WebSocket Server: ws://localhost:1234
```

---

## Verification, Quality & Performance Benchmarks

All checks below ran cleanly after the final code edit:

| Check / Benchmark | Result | Details |
| :--- | :--- | :--- |
| TypeScript (`npm run typecheck`) | **Passed (0 errors)** | `tsc -b --noEmit` in strict mode |
| ESLint (`npm run lint`) | **Passed (0 warnings/errors)** | `eslint .` across all workspace & MCP/server files |
| Unit Tests (`npm test`) | **11 files / 27 tests passed** | Geometry, hit-test, R-tree, history, serialization, layout, code-diagram, AI, collab/export, templates/i18n/plugins/MCP, 10k benchmark |
| E2E Suite (`npx playwright test`) | **6 / 6 suites passed** | Drawing tools, smart connectors & tables, Mermaid & icon library, BYOK AI preview, 2-tab E2EE collab + PDF/PNG/SVG/MD export + presentation, templates/dashboard/RTL + offline + 10k FPS |
| Offline PWA E2E (`vite preview`) | **2 / 2 suites passed** | Service Worker precaching (`26 entries / 5562.57 KiB`), `setOffline(true)` reload recovery, IndexedDB persistence |
| Lighthouse **PWA Score** | **100 / 100** | Zero failing audits |
| Lighthouse **Accessibility Score** | **100 / 100** | Zero failing audits |

### 10,000-Element Performance Benchmark

Measured on Chromium against a live canvas populated with **10,000 rectangles**:

- **Spatial Index & Culling (`src/tests/benchmark.test.ts` / Vitest):**
  - `RBush` index rebuild (`10,000` elements): **`16.07 ms`**
  - Mean viewport culling query (`queryRect`, 87 visible avg): **`0.0236 ms`**
  - Mean eraser/pointer point hit-test across 200 samples (`200/200` hits): **`0.0081 ms`**
- **Chromium Production Preview (`e2e/offline-bench.spec.ts`):**
  - Scripted viewport pan (`30` frames): **`49 FPS`** (`20.36 ms` avg frame)
  - Scripted viewport zoom (`25` frames): **`60 FPS`** (`16.57 ms` avg frame)
  - Eraser drag sweep across `15` points over dense elements: **`388 ms`**
  - `CanvasEngine` steady per-frame draw time: **`0.5 ms`** (`59` culled visible shapes)

---

## Key Features

- **Custom HTML Canvas 2D Scene Engine:** Spatial indexing (`rbush`), offscreen static bitmap caching, `O(1)` bitmap-shift panning, dirty-rect partial invalidation, and Web Workers for auto-layout and background removal.
- **Complete Core Whiteboard:** 20+ tools (select/marquee/lasso, hand, shapes, configurable polygon/star, line/polyline/arrow/connector, pressure-sensitive pen & highlighter, text, smooth eraser, laser pointer, image, frame), roughness slider (`0` crisp vector to hand-drawn), gradient/dots/hachure fills, layered inspector, visual undo/redo history, and `Ctrl/Cmd+K` Command Palette.
- **Diagramming Superpowers:** Obstacle-avoiding orthogonal elbow connectors, editable tables with CSV/Excel paste, cell merge & sort, rapid `Tab`/`Enter` Mind Maps with collapse/expand, flowchart/UML/ER/BPMN/Cloud/Network/UI shape kits + **9,352 searchable icons** (Tabler & Lucide), LaTeX math (`katex`), Prism code blocks, two-way Mermaid/PlantUML editor, SVG/PDF page import, and embedded sites/videos.
- **Local-First & AI:** IndexedDB autosave with crash recovery, 10 built-in board templates, Boards Dashboard with folders/stars/thumbnails, interactive Onboarding Tour, and browser-only BYOK AI (Gemini, OpenAI, Anthropic, Ollama) with ghost preview & Accept/Reject.
- **Collaborate, Present & Extend:** Yjs WebSocket collaboration (`yjs` + `y-websocket` + `y-indexeddb`), password-protected links, AES-GCM E2EE option, roles, pinned comments with `@mentions`, Frame-based slide Presentation Mode with spotlight & speaker notes, PNG/SVG/multi-page PDF/Markdown/Excalidraw exports, **6 languages** (`en`, `hi`, `es`, `fr`, `de`, `ar` RTL), Reduced-Motion & Color-Blind-Safe modes, `<Sketchy />` React embed package, and documented [Plugin API](./docs/plugin-api.md).

Full checklist: [FEATURES.md](./FEATURES.md) | Architecture: [ARCHITECTURE.md](./ARCHITECTURE.md) | Scene Format: [docs/scene-format.md](./docs/scene-format.md) | Plugin & Embed SDK: [docs/plugin-api.md](./docs/plugin-api.md)

---

## Browser Testing Screenshots

| Core Canvas & Inspector | Smart Diagramming, Tables & Code |
| :---: | :---: |
| ![Core Canvas](docs/screenshots/m1-core-canvas.png) | ![Diagramming Tools](docs/screenshots/m2-diagramming.png) |

| BYOK AI Diff Preview | Multi-Slide Presentation Mode |
| :---: | :---: |
| ![AI Preview](docs/screenshots/m3-ai-preview.png) | ![Presentation Mode](docs/screenshots/m4-presentation.png) |

| Boards Dashboard & Thumbnails | Dark Mode, Arabic RTL, Plugins & Tour |
| :---: | :---: |
| ![Boards Dashboard](docs/screenshots/m5-dashboard-templates.png) | ![Dark RTL & Onboarding Tour](docs/screenshots/m5-dark-rtl.png) |

---

## Known Limitations & Roadmap

### Known Limitations
- Web-worker canvas offscreen bitmap transfer uses single-threaded HTML2D static canvas caching per page (`OffscreenCanvas` worker rendering is reserved for future multi-worker tile rasterization).
- PlantUML & Mermaid two-way export primarily preserves flowchart nodes, shapes, dashed edges, and arrow labels; complex UML lifelines export cleanly to native shapes while round-tripping simplified edges back to Mermaid.
- Live Yjs multi-user collaboration requires `npm run server` (or `docker compose up`) to connect across different machines/browsers (single-device offline editing persists locally via `y-indexeddb` + IndexedDB).

### Prioritized Roadmap
1. **Multi-tile `OffscreenCanvas` Worker Rendering:** Tile 100k+ element boards into worker-rendered spatial quadrants for sub-millisecond zoom settles at any density.
2. **Real-Time Audio Huddles & Multiplayer Follow Viewport Polishes:** Optional WebRTC voice channels alongside existing live cursors and follow-mode.
3. **Additional Diagram Parsers:** Two-way ERD (`erDiagram`) and BPMN XML import/export.
4. **Community Plugin Registry Browser:** Load signed community ES module plugins dynamically from URLs cleanly inside the Plugins Manager.

---

## About the Developer

**Aryan** (`@iamisharyan`) — Creator & Lead Engineer of **Sketchy**

| Platform | Handle / Link |
| :--- | :--- |
| **Portfolio** | [amisharyan.go-live.me](https://amisharyan.go-live.me) |
| **GitHub** | [github.com/iamisharyan](https://github.com/iamisharyan) |
| **X (Twitter)** | [@iamisharyan](https://x.com/iamisharyan) |

---

## License

MIT — see [LICENSE](./LICENSE).
