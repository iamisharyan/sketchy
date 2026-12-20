# SketchForge Architecture

## 1. High-Level System Overview

SketchForge is an offline-first, high-performance canvas application built on five decoupled layers:

```
+-------------------------------------------------------------------+
|  React 19 + Radix UI + Tailwind v4 Chrome (`src/components/*`)    |
|  Toolbar, Style Inspector, Library, Code, AI, Comments, Dashboard |
+-------------------------------------------------------------------+
            | Zustand Actions                     | Subscriptions
            v                                     |
+-----------------------------+     +-------------------------------+
| Store Layer (`src/store/`)  | <-> | Custom Canvas 2D Engine       |
| - useSceneStore (CRDT-ready)|     | (`src/engine/CanvasEngine`)   |
| - useAppStore (UI/Theme/A11y|     | - Static Offscreen Cache      |
| - useAIStore (BYOK keys)    |     | - Dynamic Overlay Canvas      |
| - useCollabStore (Yjs E2EE) |     | - Dirty-Rect & Pan Bit-Blit   |
+-----------------------------+     +-------------------------------+
            |                                     |
            +-----------------+-------------------+
                              v
+-------------------------------------------------------------------+
| Core Geometry, Spatial, Diagramming & Serialization (`src/core/`) |
| - RBush R-tree (`spatial/rtree.ts`)                               |
| - Hanan-grid A* obstacle router (`geometry/routing.ts`)           |
| - RoughJS + Perfect-Freehand renderers (`engine/renderers/`)      |
| - Web Workers (`workers/layout.worker.ts`, `imageProcessing`)     |
| - Excalidraw & Schema Migration (`core/serialization/`)           |
+-------------------------------------------------------------------+
            |                                     |
            v                                     v
+-----------------------------+     +-------------------------------+
| Persistence (`indexedDb.ts`) |     | Collaboration (`server/`, Yjs)|
| IndexedDB + Workbox PWA SW  |     | y-websocket + RBAC + E2EE     |
+-----------------------------+     +-------------------------------+
```

---

## 2. Two-Layer Rendering Pipeline (`CanvasEngine`)

Instead of mounting DOM or SVG nodes per element, SketchForge uses a dual-canvas HTML5 2D architecture:

1. **Static Offscreen Cache Canvas (`staticCanvas`)**:
   - Rebuilt only when scene elements change (`staticDirtyCounter`), theme changes, or page switches.
   - Queries `SpatialIndex` (`rbush` R-tree) with world-space viewport bounds (`queryRect`) plus margin so only on-screen elements are rendered.
   - **O(1) Pan Blit**: Same-zoom translation shifts the existing cached bitmap via a reusable `panScratchCanvas` and only re-renders newly exposed horizontal/vertical strips.
   - **Dirty-Rect Invalidation**: Localized erasures/updates invalidate only affected screen boxes rather than rebuilding all 10,000+ objects.
   - **Zoom Settle**: Large scenes (`> 1,500` items) scale smoothly immediately and trigger a crisp vector rebuild once zooming pauses for `70ms`.
2. **Display Canvas (`displayCanvas`)**:
   - Clears and draws background color, dot/line grid, composites `staticCanvas`, draws active marquee/lasso selection handles, smart alignment guides, eraser/laser trails, AI ghost diffs, comment pins, spotlight overlay, and live Yjs remote cursors in a single `requestAnimationFrame` pass.

---

## 3. Data Model & Undo/Redo

- Versioned JSON schema documented in [docs/scene-format.md](./docs/scene-format.md).
- Each `SketchForgeDocument` holds multiple `SketchPage` tabs, shared `assets`, pinned `comments`, and named `snapshots`.
- `HistoryManager` maintains per-page undo/redo stacks with labeled visual entries (`HistoryPanel`), restoring exact element state without mutating other pages.
- Bidirectional converters in `src/core/serialization/excalidraw.ts` allow seamless `.excalidraw` import and export.

---

## 4. Diagramming, Workers & AI

- **Smart Connectors**: Shape-edge anchor calculation (`auto` or explicit side) + obstacle-avoiding Hanan-grid A* orthogonal routing (`src/core/geometry/routing.ts`).
- **Auto-Layout (`layout.worker.ts`)**: Tidy tree, org chart, layered flowchart, grid, radial, and balanced mind-map layouts executed off the main UI thread cleanly.
- **Image Processing (`imageProcessing.worker.ts`)**: Background-removal Flood-fill/alpha cleanup in a dedicated worker.
- **BYOK AI (`src/ai/`)**: Direct browser requests to Gemini, OpenAI, Anthropic, or local Ollama with keys stored strictly in IndexedDB/browser storage, proposing non-destructive ghost previews (`pendingProposal`) requiring explicit Accept/Reject before mutating state.

---

## 5. Collaboration, Encryption & PWA Persistence

- **Local-First Persistence**: `idb` stores complete documents, board metadata (`folderId`, `starred`, timestamps, live PNG thumbnails), folders, UI preferences, and crash recovery snapshots.
- **PWA Offline Support**: `vite-plugin-pwa` generates `sw.js` with Workbox precaching so loaded boards continue editing and recover across offline reloads.
- **Real-Time Collaboration (`/server/index.ts` & `src/collab/`)**: `yjs` + `y-websocket` + `y-indexeddb`, shareable `#scene=` read-only hash snapshots, password-protected room join tokens, optional WebCrypto AES-GCM room payloads (`e2eeKey`), pinned comment threads, and RBAC role enforcement (`owner`, `editor`, `commenter`, `viewer`).
