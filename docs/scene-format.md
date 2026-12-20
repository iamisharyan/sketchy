# SketchForge Scene Format (v1)

This document specifies the versioned JSON format (`.sketchforge.json`) used by SketchForge for file export, local IndexedDB persistence, crash recovery, and migration from `.excalidraw` files.

## Top-Level Envelope

```json
{
  "type": "sketchforge",
  "version": 1,
  "id": "board-uuid",
  "name": "Architecture Overview",
  "createdAt": 1734700000000,
  "updatedAt": 1734700500000,
  "activePageId": "page-1",
  "pages": [
    {
      "id": "page-1",
      "name": "System Context",
      "backgroundColor": "#ffffff",
      "grid": {
        "enabled": true,
        "type": "dots",
        "size": 20,
        "snap": false
      },
      "viewport": {
        "x": 0,
        "y": 0,
        "zoom": 1
      },
      "elements": {},
      "elementOrder": []
    }
  ],
  "assets": {},
  "comments": [],
  "snapshots": []
}
```

## Versioning & Migrations

- `version` is an integer schema version (`1` in current release).
- Forward and backward compatibility migrations live in `src/core/serialization/migrate.ts`.
- Any unknown future `customData` fields on elements are preserved on round-trip.

## Element Base Properties

Every element in `page.elements[id]` shares the following base contract:

| Field | Type | Description |
|-------|------|-------------|
| `id` | `string` | Globally unique element identifier |
| `type` | `ElementType` | Discriminator (`rectangle`, `rounded-rectangle`, `ellipse`, `diamond`, `triangle`, `polygon`, `star`, `line`, `polyline`, `arrow`, `connector`, `freehand`, `highlighter`, `text`, `frame`, `image`, `sticky-note`, `callout`, `table`, `swimlane`, `code`, `math`, `embed`, `vector`) |
| `pageId` | `string` | Owning page ID |
| `x`, `y` | `number` | Top-left world coordinates in scene space |
| `width`, `height` | `number` | Axis-aligned local dimensions before rotation |
| `angle` | `number` | Rotation in radians around element center |
| `strokeColor` | `string` | CSS color or `"transparent"` |
| `fillColor` | `string` | CSS color or `"transparent"` |
| `fillStyle` | `FillStyle` | `"solid" | "hachure" | "cross-hatch" | "gradient" | "dots" | "none"` |
| `gradient` | `GradientConfig?` | `{ type: "linear" | "radial", angle: number, stops: [{ offset, color }] }` |
| `strokeWidth` | `number` | Stroke thickness in world px |
| `strokeStyle` | `StrokeStyle` | `"solid" | "dashed" | "dotted"` |
| `roughness` | `number` | `0` for crisp geometric rendering, `0.5..4` for sketchy hand-drawn strokes |
| `opacity` | `number` | `0..100` |
| `cornerRadius` | `number` | Corner radius in world px |
| `shadow` | `ShadowConfig?` | `{ enabled, color, blur, offsetX, offsetY }` |
| `groupIds` | `string[]` | Ordered enclosing group IDs (outermost last) |
| `frameId` | `string | null` | Enclosing frame/section ID |
| `locked` | `boolean` | Prevents accidental selection/editing |
| `visible` | `boolean` | Visibility toggle in Layers panel |
| `name` | `string?` | Optional user-friendly layer name |
| `link` | `string?` | Optional clickable URL |
| `seed` | `number` | Deterministic PRNG seed for rough.js stability |
| `version` | `number` | Monotonic integer incremented on every mutation |
| `versionNonce` | `number` | Random nonce for CRDT tie-breaking |
| `isDeleted` | `boolean` | Tombstone flag for CRDT & undo safety |

## Excalidraw Interoperability

`src/core/serialization/excalidraw.ts` provides bidirectional conversion:
- Imports `.excalidraw` JSON (`elements`, `appState`, `files`), mapping Excalidraw `roundness`, `roughness`, `fillStyle`, `strokeStyle`, `fontFamily`, `boundElements`, arrows, frames, and binary image files into native SketchForge v1 pages and assets.
- Exports native SketchForge pages back into valid `.excalidraw` v2 JSON.
