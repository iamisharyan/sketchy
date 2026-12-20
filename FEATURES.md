# SketchForge Feature Matrix

All planned features across Milestones 1–5 and infrastructure deliverables are implemented and verified.

## Core Canvas (Milestone 1)
- [x] Infinite canvas with smooth pan (`Space+Drag`, middle mouse, wheel/trackpad, Hand tool)
- [x] Pinch/scroll zoom-to-cursor, zoom-to-fit (`Shift+1`), zoom-to-selection (`Shift+2`), 100% reset (`Ctrl+0`)
- [x] Interactive minimap with click/drag viewport pan
- [x] Dynamic rulers, optional dot/line grid, and snap-to-grid
- [x] Smart alignment guides & distance alignment/distribution controls
- [x] Drawing & utility tools: Select, Lasso, Hand, Rectangle, Rounded Rectangle, Ellipse, Diamond, Triangle, Polygon (configurable sides), Star (configurable points), Line, Polyline, Arrow, Smart Connector, Pen/Freehand (`perfect-freehand`), Highlighter, Text, Smooth/Precise Eraser, Laser Pointer, Image, Frame
- [x] Style Inspector: stroke & fill swatches, hachure/cross-hatch/solid/gradient/dots fills, stroke width & dashed/dotted styles, Roughness slider (`0` crisp vector to hand-drawn), opacity, corner radius, drop shadow, typography (Hand/Sans/Serif/Mono + Google Fonts picker), arrowheads, opacity/layers
- [x] Multi-select (marquee & lasso), Group/Ungroup, Lock, Visibility hide, Z-order, Flip H/V, Rotate, Duplicate (`Alt`-drag or `Ctrl+D`), Copy/Paste (cross-page & clipboard), Aspect-ratio resize lock
- [x] Per-page reliable Undo/Redo with visual labeled History Panel
- [x] Keyboard shortcuts cheat sheet (`?`) and searchable Command Palette (`Ctrl/Cmd+K`)

## Diagramming Power (Milestone 2)
- [x] Smart connectors: auto/explicit edge anchors, follow moved shapes, obstacle-avoiding orthogonal elbow routing (Hanan-grid A*), arrow text labels
- [x] Bound text containers inside shapes with auto-fit & word wrap
- [x] Real Tables: insert, drag-resize columns/rows, add/delete rows & cols, merge cells, sort rows, paste CSV/TSV from Excel/Google Sheets, double-click cell editing
- [x] Auto-layout Web Worker: Tidy Tree, Org Chart, Flowchart, Grid, Radial, and Mind Map layouts
- [x] Rapid Mind-Map Mode: `Tab` for child node, `Enter` for sibling, branch collapse/expand toggle, automatic subtree layout
- [x] Sticky notes (folded corner + shadow), Callouts, titled Frames/Sections, and vertical/horizontal Swimlanes
- [x] Built-in Shape Kits & Icon Library: Flowchart, UML, ER, BPMN, Cloud, Network, Wireframe/UI, Mobile frames + **9,352 searchable icons** (`@iconify-json/tabler` + `@iconify-json/lucide`) with categories, favorites & drag/click insert
- [x] Live Diagram-as-Code panel: two-way Mermaid (`flowchart`, `mindmap`, `sequence`) & PlantUML parser/exporter
- [x] LaTeX/Math blocks (`katex`) and syntax-highlighted Code blocks (`prismjs` with language selector)
- [x] Media & Vectors: Drag/drop & paste images, crop, shape mask (circle/diamond/star/hexagon/rounded), image CSS/canvas filters, Web Worker background removal, SVG vector import, multi-page PDF page import (`pdfjs-dist`), embedded websites/YouTube/Loom frames, clickable URL links on any element

## AI Features — Bring Your Own Key (Milestone 3)
- [x] Browser-only BYOK API Key & endpoint settings (Gemini, OpenAI, Anthropic, Local Ollama)
- [x] Text-to-Diagram natural-language generator into editable native SketchForge shapes & connectors
- [x] Sketch-to-Clean geometric & arrow recognizer converting freehand strokes to tidy diagrams
- [x] Explain / Summarize Board, Expand Selected Idea, Clean Up & Align Board actions
- [x] Non-destructive Ghost Diff Preview with explicit Accept / Reject before mutating the canvas

## Collaboration, Presentation & Export (Milestone 4)
- [x] Real-time CRDT Collaboration (`yjs` + `y-websocket` + `y-indexeddb` + Node WebSocket server in `/server`)
- [x] Live collaborator cursors, presence roster, follow-mode, password-protected links, optional AES-GCM end-to-end encryption, RBAC roles (`owner`, `editor`, `commenter`, `viewer`)
- [x] Pinned comment threads with `@mentions`, replies, and Resolve toggle
- [x] Named Version History Snapshots with one-click restore
- [x] Presentation Mode: Frames become slides with speaker notes, transitions, timer, laser/spotlight overlay, and presenter navigation
- [x] Multi-format Export: PNG (`1x–4x`, transparent option, Copy as Image), SVG, multi-page PDF (`pages` or `frames`), JSON (`.sketchforge.json` & `.excalidraw`), Markdown + Mermaid, iframe embed HTML (handles RTL & emoji cleanly)
- [x] Shareable URL-compressed Read-Only Snapshot & Embeddable `<iframe>` mode (`?view=readonly&embed=1`)

## UX, Localization, Extensibility & Infrastructure (Milestone 5)
- [x] Distinctive SketchForge logo/wordmark, Light/Dark/System themes, reduced-motion & smooth micro-animations
- [x] Welcome Gallery with 10 templates (Brainstorm, Retro, User Flow, ERD, System Arch, Kanban, Wireframe, Mind Map, SWOT, Timeline) & Interactive Onboarding Tour
- [x] Responsive touch & stylus support (pressure curves, pen palm-rejection, pinch-to-zoom, adaptive wrapping toolbar)
- [x] Accessibility: ARIA labels & roles, High-Contrast mode, Reduced-Motion toggle, Okabe-Ito Color-Blind-Safe Palette (Lighthouse Accessibility > 90)
- [x] Internationalization: English (`en`), Hindi (`hi`), Spanish (`es`), French (`fr`), German (`de`), Arabic (`ar` with automatic `dir="rtl"`)
- [x] Boards Dashboard: search, folders CRUD, star, recents, rename, duplicate, delete, live thumbnails, import/export
- [x] Offline PWA (`vite-plugin-pwa` + IndexedDB autosave & crash recovery, Lighthouse PWA 100)
- [x] Documented Plugin API (`docs/plugin-api.md`) + built-in plugins + UI manager + `<SketchForge />` React embed package (`vite.config.lib.ts`)
- [x] Optional MCP stdio JSON-RPC server (`mcp/index.ts`, `npm run mcp`)
- [x] Self-hosting `Dockerfile` & `docker-compose.yml`
