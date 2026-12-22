import React, { useState } from 'react';
import * as Slider from '@radix-ui/react-slider';
import * as Switch from '@radix-ui/react-switch';
import {
  AlignCenter,
  AlignCenterHorizontal,
  AlignCenterVertical,
  AlignEndHorizontal,
  AlignEndVertical,
  AlignLeft,
  AlignRight,
  AlignStartHorizontal,
  AlignStartVertical,
  ArrowDown,
  ArrowDownToLine,
  ArrowUp,
  ArrowUpToLine,
  ChevronDown,
  ChevronLeft,
  Columns3,
  Copy,
  FlipHorizontal,
  FlipVertical,
  GitFork,
  Group,
  Link2,
  Lock,
  Network,
  RotateCw,
  Rows3,
  SlidersHorizontal,
  Trash2,
  Ungroup,
  Wand2,
} from 'lucide-react';
import type {
  ArrowheadType,
  FillStyle,
  HighlighterPreset,
  PenPreset,
  PencilPreset,
  RoutingMode,
  StrokeStyle,
} from '@/types/elements';
import { createMindMapChildAndEdge } from '@/core/diagram/mindMapOps';
import { bumpVersion } from '@/core/geometry/elementOps';
import { generateId } from '@/core/geometry/math';
import { runMindMapLayout } from '@/core/layout/algorithms';
import {
  applyLayoutPositions,
  extractGraphForLayout,
  runLayoutAsync,
} from '@/core/layout/layoutClient';
import type { LayoutAlgorithm } from '@/core/layout/types';
import { BUILTIN_FONTS, GOOGLE_FONT_CATALOG } from '@/engine/renderers/fontUtils';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

const STANDARD_STROKES = ['#1e293b', '#64748b', '#dc2626', '#16a34a', '#2563eb', '#d97706', '#9333ea', '#0891b2'];
const STANDARD_FILLS = ['transparent', '#ffffff', '#e0e7ff', '#fef08a', '#dcfce7', '#fee2e2', '#f3e8ff', '#cffafe'];
const COLORBLIND_SWATCHES = ['#000000', '#E69F00', '#56B4E9', '#009E73', '#F0E442', '#0072B2', '#D55E00', '#CC79A7'];

const FILL_STYLES: { id: FillStyle; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'solid', label: 'Solid' },
  { id: 'hachure', label: 'Sketch' },
  { id: 'cross-hatch', label: 'Cross' },
  { id: 'dots', label: 'Dots' },
  { id: 'gradient', label: 'Grad' },
];

const ARROWHEADS: { id: ArrowheadType; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'arrow', label: 'Arrow' },
  { id: 'triangle', label: 'Triangle' },
  { id: 'dot', label: 'Dot' },
  { id: 'diamond', label: 'Diamond' },
  { id: 'bar', label: 'Bar' },
];

export const StylePanel: React.FC = () => {
  const showStylePanel = useAppStore((s) => s.showStylePanel);
  const toggleStylePanel = useAppStore((s) => s.toggleStylePanel);
  const colorBlindPalette = useAppStore((s) => s.colorBlindPalette);
  const activeTool = useAppStore((s) => s.activeTool);

  const styleDefaults = useSceneStore((s) => s.styleDefaults);
  const selectedIds = useSceneStore((s) => s.selectedIds);
  useSceneStore((s) => s.staticDirtyCounter);
  useSceneStore((s) => s.document.activePageId);
  const activePage = useSceneStore.getState().getActivePage();
  const applyStyle = useSceneStore((s) => s.applyStyleToSelection);
  const updateElements = useSceneStore((s) => s.updateElements);
  const alignSelected = useSceneStore((s) => s.alignSelected);
  const distributeSelected = useSceneStore((s) => s.distributeSelected);
  const reorderSelected = useSceneStore((s) => s.reorderSelected);
  const flipSelected = useSceneStore((s) => s.flipSelected);
  const groupSelected = useSceneStore((s) => s.groupSelected);
  const ungroupSelected = useSceneStore((s) => s.ungroupSelected);
  const toggleLockSelected = useSceneStore((s) => s.toggleLockSelected);
  const duplicateSelected = useSceneStore((s) => s.duplicateSelected);
  const deleteElements = useSceneStore((s) => s.deleteElements);
  const addElements = useSceneStore((s) => s.addElements);
  const setSelectedIds = useSceneStore((s) => s.setSelectedIds);
  const setImageEditElementId = useAppStore((s) => s.setImageEditElementId);
  const setMathCodeEditElementId = useAppStore((s) => s.setMathCodeEditElementId);
  const showToast = useAppStore((s) => s.showToast);

  const [layoutOpen, setLayoutOpen] = useState(false);

  if (!showStylePanel) {
    return (
      <button
        type="button"
        data-testid="show-style-panel-btn"
        aria-label="Show Inspector"
        title="Show Inspector"
        onClick={toggleStylePanel}
        className="sf-ios-panel sf-btn pointer-events-auto fixed top-[66px] left-2.5 z-20 flex h-9 items-center gap-1.5 rounded-full px-3 text-xs font-semibold sm:top-[76px] sm:left-4"
      >
        <SlidersHorizontal className="h-3.5 w-3.5 text-[var(--sf-accent)]" />
        <span className="hidden sm:inline">Inspector</span>
      </button>
    );
  }

  const runAutoLayout = async (algo: LayoutAlgorithm) => {
    const { nodes, edges } = extractGraphForLayout(activePage, selectedIds);
    if (nodes.length < 2) {
      showToast('Add or select at least 2 shapes to auto-layout');
      return;
    }
    const positions = await runLayoutAsync(algo, nodes, edges);
    const updates = applyLayoutPositions(activePage, positions);
    if (updates.length > 0) {
      updateElements(updates, `Auto-layout (${algo})`);
      showToast(`Applied ${algo} layout`);
    }
  };

  const selectedEls = selectedIds
    .map((id) => activePage.elements[id])
    .filter((el): el is NonNullable<typeof el> => Boolean(el && !el.isDeleted));
  const primary = selectedEls[0];

  const strokeColor = primary?.strokeColor ?? styleDefaults.strokeColor;
  const fillColor = primary?.fillColor ?? styleDefaults.fillColor;
  const fillStyle = primary?.fillStyle ?? styleDefaults.fillStyle;
  const strokeWidth = primary?.strokeWidth ?? styleDefaults.strokeWidth;
  const strokeStyle = primary?.strokeStyle ?? styleDefaults.strokeStyle;
  const roughness = primary?.roughness ?? styleDefaults.roughness;
  const opacity = primary?.opacity ?? styleDefaults.opacity;
  const cornerRadius = primary?.cornerRadius ?? styleDefaults.cornerRadius;
  const shadowEnabled = primary?.shadow?.enabled ?? styleDefaults.shadow.enabled;
  const fontFamily =
    primary?.type === 'text'
      ? primary.fontFamily
      : primary?.boundText?.fontFamily ?? styleDefaults.fontFamily;
  const fontSize =
    primary?.type === 'text'
      ? primary.fontSize
      : primary?.boundText?.fontSize ?? styleDefaults.fontSize;
  const textAlign =
    primary?.type === 'text'
      ? primary.textAlign
      : primary?.boundText?.textAlign ?? styleDefaults.textAlign;

  const isLinearSelected =
    primary?.type === 'arrow' ||
    primary?.type === 'connector' ||
    primary?.type === 'line' ||
    primary?.type === 'polyline' ||
    activeTool === 'arrow' ||
    activeTool === 'connector' ||
    activeTool === 'line';

  const isTypographyRelevant =
    activeTool === 'text' ||
    primary?.type === 'text' ||
    selectedEls.some((el) => el.type !== 'freehand' && el.type !== 'highlighter' && el.type !== 'image');

  const strokeSwatches = colorBlindPalette ? COLORBLIND_SWATCHES : STANDARD_STROKES;
  const fillSwatches = colorBlindPalette
    ? ['transparent', '#ffffff', ...COLORBLIND_SWATCHES.slice(1, 7)]
    : STANDARD_FILLS;

  return (
    <aside
      data-testid="style-panel"
      aria-label="Style Inspector"
      className="sf-ios-panel sf-scrollbar pointer-events-auto fixed top-[66px] left-2.5 z-20 flex max-h-[calc(100vh-176px)] w-[242px] flex-col gap-2.5 overflow-y-auto rounded-[22px] p-3 text-xs sm:top-[76px] sm:left-4 sm:max-h-[calc(100vh-160px)] sm:w-[248px]"
    >
      {/* iOS Sidebar Header with Hide Toggle */}
      <div className="flex items-center justify-between px-0.5">
        <div className="flex items-center gap-1.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]">
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </span>
          <span className="text-[12px] font-bold tracking-tight text-[var(--sf-text)]">
            Inspector
          </span>
        </div>
        <button
          type="button"
          data-testid="hide-style-panel-btn"
          aria-label="Hide Inspector"
          title="Hide Inspector"
          onClick={toggleStylePanel}
          className="sf-btn flex h-7 items-center gap-0.5 rounded-full bg-black/[0.05] px-2 text-[11px] font-medium text-[var(--sf-text-muted)] hover:bg-black/[0.09] hover:text-[var(--sf-text)] dark:bg-white/[0.08] dark:hover:bg-white/[0.14]"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Hide</span>
        </button>
      </div>

      {/* Appearance: Stroke & Fill */}
      <section className="space-y-2.5 rounded-2xl bg-black/[0.035] p-2.5 dark:bg-white/[0.05]">
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[var(--sf-text-muted)]">
            <span>Stroke</span>
            <input
              type="color"
              aria-label="Custom stroke color"
              value={strokeColor === 'transparent' ? '#1e293b' : strokeColor}
              onChange={(e) => applyStyle({ strokeColor: e.target.value })}
              className="h-4 w-5 cursor-pointer rounded border border-[var(--sf-border)] bg-transparent p-0"
            />
          </div>
          <div className="grid grid-cols-8 gap-1">
            {strokeSwatches.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Stroke ${color}`}
                onClick={() => applyStyle({ strokeColor: color })}
                style={{ backgroundColor: color }}
                className={`sf-btn h-5 w-5 rounded-full border ${
                  strokeColor === color
                    ? 'scale-110 ring-2 ring-[var(--sf-accent)] ring-offset-1'
                    : 'border-black/15 hover:scale-105'
                }`}
              />
            ))}
          </div>
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-[var(--sf-text-muted)]">
            <span>Fill</span>
            <input
              type="color"
              aria-label="Custom fill color"
              value={fillColor === 'transparent' ? '#e0e7ff' : fillColor}
              onChange={(e) =>
                applyStyle({
                  fillColor: e.target.value,
                  fillStyle: fillStyle === 'none' ? 'solid' : fillStyle,
                })
              }
              className="h-4 w-5 cursor-pointer rounded border border-[var(--sf-border)] bg-transparent p-0"
            />
          </div>
          <div className="mb-2 grid grid-cols-8 gap-1">
            {fillSwatches.map((color) => (
              <button
                key={color}
                type="button"
                aria-label={`Fill ${color}`}
                onClick={() =>
                  applyStyle({
                    fillColor: color,
                    fillStyle: color === 'transparent' ? 'none' : fillStyle === 'none' ? 'solid' : fillStyle,
                  })
                }
                style={{
                  backgroundColor: color === 'transparent' ? '#ffffff' : color,
                  backgroundImage:
                    color === 'transparent'
                      ? 'linear-gradient(45deg, #cbd5e1 25%, transparent 25%, transparent 75%, #cbd5e1 75%), linear-gradient(45deg, #cbd5e1 25%, transparent 25%, transparent 75%, #cbd5e1 75%)'
                      : undefined,
                  backgroundSize: color === 'transparent' ? '8px 8px' : undefined,
                  backgroundPosition: color === 'transparent' ? '0 0, 4px 4px' : undefined,
                }}
                className={`sf-btn h-5 w-5 rounded-full border ${
                  fillColor === color
                    ? 'scale-110 ring-2 ring-[var(--sf-accent)] ring-offset-1'
                    : 'border-black/15 hover:scale-105'
                }`}
              />
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-[11px] bg-black/[0.05] p-0.5 dark:bg-white/[0.08]">
            {FILL_STYLES.map((fs) => (
              <button
                key={fs.id}
                type="button"
                data-testid={`fill-style-${fs.id}`}
                onClick={() => applyStyle({ fillStyle: fs.id })}
                className={`sf-btn rounded-[9px] px-1.5 py-1 text-[11px] font-medium ${
                  fillStyle === fs.id
                    ? 'bg-[var(--sf-surface-solid)] text-[var(--sf-accent)] shadow-xs'
                    : 'text-[var(--sf-text-muted)] hover:text-[var(--sf-text)]'
                }`}
              >
                {fs.label}
              </button>
            ))}
          </div>

        {fillStyle === 'gradient' && (
          <div className="mt-2 flex items-center gap-2 rounded-lg bg-[var(--sf-surface-muted)] p-1.5">
            <input
              type="color"
              aria-label="Gradient start color"
              value={styleDefaults.gradient.stops[0]?.color ?? '#6366f1'}
              onChange={(e) => {
                const nextGrad = structuredClone(primary?.gradient ?? styleDefaults.gradient);
                nextGrad.stops[0] = { offset: 0, color: e.target.value };
                applyStyle({ gradient: nextGrad });
              }}
              className="h-5 w-6 cursor-pointer rounded"
            />
            <span className="text-[10px] text-[var(--sf-text-muted)]">→</span>
            <input
              type="color"
              aria-label="Gradient end color"
              value={styleDefaults.gradient.stops[1]?.color ?? '#06b6d4'}
              onChange={(e) => {
                const nextGrad = structuredClone(primary?.gradient ?? styleDefaults.gradient);
                nextGrad.stops[1] = { offset: 1, color: e.target.value };
                applyStyle({ gradient: nextGrad });
              }}
              className="h-5 w-6 cursor-pointer rounded"
            />
            <input
              type="number"
              aria-label="Gradient angle"
              min={0}
              max={360}
              value={primary?.gradient?.angle ?? styleDefaults.gradient.angle}
              onChange={(e) => {
                const nextGrad = structuredClone(primary?.gradient ?? styleDefaults.gradient);
                nextGrad.angle = Number(e.target.value) || 0;
                applyStyle({ gradient: nextGrad });
              }}
              className="w-12 rounded border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-1 py-0.5 text-center text-[11px]"
            />
            <span className="text-[10px]">°</span>
          </div>
        )}
        </div>
      </section>

      {/* Stroke Width & Style */}
      <section className="space-y-2 rounded-2xl bg-black/[0.035] p-2.5 dark:bg-white/[0.05]">
        <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--sf-text-muted)]">
          <span>Stroke</span>
          <span className="font-mono">{strokeWidth}px</span>
        </div>
        <div className="grid grid-cols-4 gap-1 rounded-[11px] bg-black/[0.05] p-0.5 dark:bg-white/[0.08]">
          {[1, 2, 4, 8].map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => applyStyle({ strokeWidth: w })}
              className={`sf-btn rounded-[9px] py-1 text-[11px] font-medium ${
                strokeWidth === w
                  ? 'bg-[var(--sf-surface-solid)] text-[var(--sf-accent)] shadow-xs'
                  : 'text-[var(--sf-text-muted)] hover:text-[var(--sf-text)]'
              }`}
            >
              {w}px
            </button>
          ))}
        </div>
        <div className="grid grid-cols-3 gap-1 rounded-[11px] bg-black/[0.05] p-0.5 dark:bg-white/[0.08]">
          {(['solid', 'dashed', 'dotted'] as StrokeStyle[]).map((ss) => (
            <button
              key={ss}
              type="button"
              onClick={() => applyStyle({ strokeStyle: ss })}
              className={`sf-btn rounded-[9px] py-1 text-[11px] capitalize ${
                strokeStyle === ss
                  ? 'bg-[var(--sf-surface-solid)] text-[var(--sf-accent)] shadow-xs'
                  : 'text-[var(--sf-text-muted)] hover:text-[var(--sf-text)]'
              }`}
            >
              {ss}
            </button>
          ))}
        </div>
      </section>

      {/* Effects: Roughness, Opacity, Radius, Shadow */}
      <section className="space-y-2.5 rounded-2xl bg-black/[0.035] p-2.5 dark:bg-white/[0.05]">
        <div>
          <div className="mb-1 flex items-center justify-between text-[var(--sf-text-muted)]">
            <span className="font-semibold">Roughness</span>
            <span className="font-mono">{roughness === 0 ? 'Crisp (0)' : roughness.toFixed(1)}</span>
          </div>
          <Slider.Root
            value={[roughness]}
            min={0}
            max={3.5}
            step={0.2}
            onValueChange={([v]) => applyStyle({ roughness: v })}
            aria-label="Roughness"
            className="relative flex h-4 w-full touch-none items-center select-none"
          >
            <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--sf-surface-muted)]">
              <Slider.Range className="absolute h-full rounded-full bg-[var(--sf-accent)]" />
            </Slider.Track>
            <Slider.Thumb
              aria-label="Stroke roughness"
              className="block h-3.5 w-3.5 rounded-full border border-[var(--sf-accent)] bg-white shadow focus:outline-none"
            />
          </Slider.Root>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[var(--sf-text-muted)]">
            <span className="font-semibold">Opacity</span>
            <span className="font-mono">{opacity}%</span>
          </div>
          <Slider.Root
            value={[opacity]}
            min={10}
            max={100}
            step={5}
            onValueChange={([v]) => applyStyle({ opacity: v })}
            aria-label="Opacity"
            className="relative flex h-4 w-full touch-none items-center select-none"
          >
            <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--sf-surface-muted)]">
              <Slider.Range className="absolute h-full rounded-full bg-[var(--sf-accent)]" />
            </Slider.Track>
            <Slider.Thumb
              aria-label="Element opacity"
              className="block h-3.5 w-3.5 rounded-full border border-[var(--sf-accent)] bg-white shadow focus:outline-none"
            />
          </Slider.Root>
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between text-[var(--sf-text-muted)]">
            <span className="font-semibold">Corner Radius</span>
            <span className="font-mono">{cornerRadius}px</span>
          </div>
          <Slider.Root
            value={[cornerRadius]}
            min={0}
            max={48}
            step={2}
            onValueChange={([v]) => applyStyle({ cornerRadius: v })}
            aria-label="Corner radius"
            className="relative flex h-4 w-full touch-none items-center select-none"
          >
            <Slider.Track className="relative h-1.5 grow rounded-full bg-[var(--sf-surface-muted)]">
              <Slider.Range className="absolute h-full rounded-full bg-[var(--sf-accent)]" />
            </Slider.Track>
            <Slider.Thumb
              aria-label="Corner radius"
              className="block h-3.5 w-3.5 rounded-full border border-[var(--sf-accent)] bg-white shadow focus:outline-none"
            />
          </Slider.Root>
        </div>

        <div className="flex items-center justify-between pt-0.5">
          <span className="font-semibold text-[var(--sf-text-muted)]">Drop Shadow</span>
          <Switch.Root
            checked={shadowEnabled}
            onCheckedChange={(checked) =>
              applyStyle({
                shadow: { ...styleDefaults.shadow, enabled: checked },
              })
            }
            aria-label="Toggle drop shadow"
            className="relative h-[22px] w-[38px] rounded-full bg-black/15 transition-colors data-[state=checked]:bg-emerald-500 dark:bg-white/20 dark:data-[state=checked]:bg-emerald-500"
          >
            <Switch.Thumb className="block h-[18px] w-[18px] translate-x-0.5 rounded-full bg-white shadow-sm transition-transform data-[state=checked]:translate-x-[18px]" />
          </Switch.Root>
        </div>
      </section>

      {/* Contextual Stroke Brush / Nib Presets (Pencil, Pen, Highlighter) */}
      {(activeTool === 'pencil' ||
        activeTool === 'pen' ||
        activeTool === 'highlighter' ||
        primary?.type === 'freehand' ||
        primary?.type === 'highlighter') && (
        <section className="space-y-2 rounded-2xl bg-black/[0.035] p-2.5 dark:bg-white/[0.05]">
          <div className="flex items-center justify-between text-[11px] font-semibold text-[var(--sf-text-muted)]">
            <span>
              {activeTool === 'highlighter' || primary?.type === 'highlighter'
                ? 'Highlighter Tip'
                : activeTool === 'pencil' ||
                    (primary && 'strokePreset' in primary && primary.strokePreset?.startsWith('pencil'))
                  ? 'Pencil Type'
                  : 'Pen Nib'}
            </span>
          </div>
          {(activeTool === 'pencil' ||
            (primary && 'strokePreset' in primary && primary.strokePreset?.startsWith('pencil'))) && (
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['pencil-hb', 'HB Sketch'],
                  ['pencil-mechanical', 'Mechanical'],
                  ['pencil-charcoal', 'Charcoal'],
                  ['pencil-colored', 'Colored'],
                ] as [PencilPreset, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyStyle({ pencilPreset: id })}
                  className={`sf-btn rounded-lg py-1 text-[11px] font-medium ${
                    (primary && 'strokePreset' in primary ? primary.strokePreset : styleDefaults.pencilPreset) === id
                      ? 'bg-[var(--sf-surface-solid)] text-[var(--sf-accent)] shadow-xs'
                      : 'text-[var(--sf-text-muted)] hover:text-[var(--sf-text)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {(activeTool === 'pen' ||
            (primary?.type === 'freehand' && !primary.strokePreset?.startsWith('pencil'))) && (
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['pen-fountain', 'Fountain'],
                  ['pen-ballpoint', 'Ballpoint'],
                  ['pen-fineliner', 'Fine Liner'],
                  ['pen-brush', 'Brush'],
                ] as [PenPreset, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyStyle({ penPreset: id })}
                  className={`sf-btn rounded-lg py-1 text-[11px] font-medium ${
                    (primary && 'strokePreset' in primary ? primary.strokePreset : styleDefaults.penPreset) === id
                      ? 'bg-[var(--sf-surface-solid)] text-[var(--sf-accent)] shadow-xs'
                      : 'text-[var(--sf-text-muted)] hover:text-[var(--sf-text)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {(activeTool === 'highlighter' || primary?.type === 'highlighter') && (
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['highlighter-chisel', 'Chisel'],
                  ['highlighter-pastel', 'Pastel'],
                  ['highlighter-neon', 'Neon Glow'],
                  ['highlighter-underline', 'Underline'],
                ] as [HighlighterPreset, string][]
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => applyStyle({ highlighterPreset: id })}
                  className={`sf-btn rounded-lg py-1 text-[11px] font-medium ${
                    (primary && 'strokePreset' in primary ? primary.strokePreset : styleDefaults.highlighterPreset) === id
                      ? 'bg-[var(--sf-surface-solid)] text-[var(--sf-accent)] shadow-xs'
                      : 'text-[var(--sf-text-muted)] hover:text-[var(--sf-text)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Polygon / Star Controls */}
      {(primary?.type === 'polygon' || activeTool === 'polygon') && (
        <section className="flex items-center justify-between">
          <span className="font-semibold text-[var(--sf-text-muted)]">Sides</span>
          <input
            type="number"
            min={3}
            max={12}
            value={primary?.type === 'polygon' ? primary.sides : styleDefaults.polygonSides}
            onChange={(e) => applyStyle({ polygonSides: Math.max(3, Math.min(12, Number(e.target.value))) })}
            className="w-14 rounded border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-1.5 py-0.5 text-center"
          />
        </section>
      )}
      {(primary?.type === 'star' || activeTool === 'star') && (
        <section className="flex items-center justify-between">
          <span className="font-semibold text-[var(--sf-text-muted)]">Star Points</span>
          <input
            type="number"
            min={3}
            max={12}
            value={primary?.type === 'star' ? primary.pointsCount : styleDefaults.starPoints}
            onChange={(e) => applyStyle({ starPoints: Math.max(3, Math.min(12, Number(e.target.value))) })}
            className="w-14 rounded border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-1.5 py-0.5 text-center"
          />
        </section>
      )}

      {/* Typography (Contextual) */}
      {isTypographyRelevant && (
        <section className="space-y-1.5 rounded-2xl bg-black/[0.035] p-2.5 dark:bg-white/[0.05]">
          <div className="text-[11px] font-semibold text-[var(--sf-text-muted)]">Typography</div>
        <div className="grid grid-cols-4 gap-1">
          {BUILTIN_FONTS.map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => applyStyle({ fontFamily: f.id })}
              className={`rounded-lg border py-1 text-[11px] ${
                fontFamily === f.id
                  ? 'border-[var(--sf-accent)] bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                  : 'border-[var(--sf-border)] hover:bg-[var(--sf-surface-muted)]'
              }`}
            >
              {f.id === 'hand' ? 'Hand' : f.id === 'sans' ? 'Sans' : f.id === 'serif' ? 'Serif' : 'Mono'}
            </button>
          ))}
        </div>

        <select
          aria-label="Google Font picker"
          value={GOOGLE_FONT_CATALOG.includes(fontFamily) ? fontFamily : ''}
          onChange={(e) => {
            if (e.target.value) applyStyle({ fontFamily: e.target.value });
          }}
          className="w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2 py-1 text-[11px]"
        >
          <option value="">Google Fonts picker...</option>
          {GOOGLE_FONT_CATALOG.map((gf) => (
            <option key={gf} value={gf}>
              {gf}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1">
          <input
            type="number"
            aria-label="Font size"
            min={8}
            max={96}
            value={fontSize}
            onChange={(e) => applyStyle({ fontSize: Math.max(8, Number(e.target.value) || 16) })}
            className="w-14 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-1.5 py-1 text-center"
          />
          <div className="flex flex-1 gap-1">
            {(['left', 'center', 'right'] as const).map((al) => (
              <button
                key={al}
                type="button"
                aria-label={`Align text ${al}`}
                onClick={() => applyStyle({ textAlign: al })}
                className={`flex flex-1 items-center justify-center rounded-lg border py-1 ${
                  textAlign === al
                    ? 'border-[var(--sf-accent)] bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                    : 'border-[var(--sf-border)] hover:bg-[var(--sf-surface-muted)]'
                }`}
              >
                {al === 'left' ? (
                  <AlignLeft className="h-3.5 w-3.5" />
                ) : al === 'center' ? (
                  <AlignCenter className="h-3.5 w-3.5" />
                ) : (
                  <AlignRight className="h-3.5 w-3.5" />
                )}
              </button>
            ))}
          </div>
        </div>
        </section>
      )}

      {/* Connector / Arrowheads */}
      {isLinearSelected && (
        <section className="space-y-1.5 border-t border-[var(--sf-border)] pt-2">
          <div className="font-semibold text-[var(--sf-text-muted)]">Arrow &amp; Routing</div>
          <div className="grid grid-cols-3 gap-1">
            {(['straight', 'curved', 'elbow'] as RoutingMode[]).map((rm) => (
              <button
                key={rm}
                type="button"
                onClick={() => applyStyle({ routingMode: rm })}
                className={`rounded-lg border py-1 text-[11px] capitalize ${
                  (primary && 'routingMode' in primary ? primary.routingMode : styleDefaults.routingMode) === rm
                    ? 'border-[var(--sf-accent)] bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                    : 'border-[var(--sf-border)] hover:bg-[var(--sf-surface-muted)]'
                }`}
              >
                {rm}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <select
              aria-label="Start arrowhead"
              value={
                primary && 'startArrowhead' in primary
                  ? primary.startArrowhead
                  : styleDefaults.startArrowhead
              }
              onChange={(e) => applyStyle({ startArrowhead: e.target.value as ArrowheadType })}
              className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-1.5 py-1 text-[11px]"
            >
              {ARROWHEADS.map((ah) => (
                <option key={ah.id} value={ah.id}>
                  Start: {ah.label}
                </option>
              ))}
            </select>
            <select
              aria-label="End arrowhead"
              value={
                primary && 'endArrowhead' in primary
                  ? primary.endArrowhead
                  : styleDefaults.endArrowhead
              }
              onChange={(e) => applyStyle({ endArrowhead: e.target.value as ArrowheadType })}
              className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-1.5 py-1 text-[11px]"
            >
              {ARROWHEADS.map((ah) => (
                <option key={ah.id} value={ah.id}>
                  End: {ah.label}
                </option>
              ))}
            </select>
          </div>
        </section>
      )}

      {/* Selection Arrangement & Transform Actions */}
      {selectedEls.length > 0 && (
        <section className="space-y-2 border-t border-[var(--sf-border)] pt-2">
          <div className="flex items-center justify-between font-semibold text-[var(--sf-text-muted)]">
            <span>Actions ({selectedEls.length})</span>
            <label className="flex items-center gap-1 text-[10px]">
              <input
                type="checkbox"
                checked={styleDefaults.aspectLock}
                onChange={(e) => applyStyle({ aspectLock: e.target.checked })}
              />
              Aspect Lock
            </label>
          </div>

          {selectedEls.length >= 2 && (
            <div className="grid grid-cols-6 gap-1">
              <button type="button" title="Align left" aria-label="Align left" onClick={() => alignSelected('left')} className="rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><AlignStartVertical className="h-3.5 w-3.5" /></button>
              <button type="button" title="Align center horizontally" aria-label="Align center horizontally" onClick={() => alignSelected('center-h')} className="rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><AlignCenterVertical className="h-3.5 w-3.5" /></button>
              <button type="button" title="Align right" aria-label="Align right" onClick={() => alignSelected('right')} className="rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><AlignEndVertical className="h-3.5 w-3.5" /></button>
              <button type="button" title="Align top" aria-label="Align top" onClick={() => alignSelected('top')} className="rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><AlignStartHorizontal className="h-3.5 w-3.5" /></button>
              <button type="button" title="Align middle vertically" aria-label="Align middle vertically" onClick={() => alignSelected('middle-v')} className="rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><AlignCenterHorizontal className="h-3.5 w-3.5" /></button>
              <button type="button" title="Align bottom" aria-label="Align bottom" onClick={() => alignSelected('bottom')} className="rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><AlignEndHorizontal className="h-3.5 w-3.5" /></button>
            </div>
          )}

          {selectedEls.length >= 3 && (
            <div className="grid grid-cols-2 gap-1">
              <button type="button" onClick={() => distributeSelected('horizontal')} className="flex items-center justify-center gap-1 rounded border border-[var(--sf-border)] py-1 hover:bg-[var(--sf-surface-muted)]">
                <Columns3 className="h-3.5 w-3.5" /> Dist H
              </button>
              <button type="button" onClick={() => distributeSelected('vertical')} className="flex items-center justify-center gap-1 rounded border border-[var(--sf-border)] py-1 hover:bg-[var(--sf-surface-muted)]">
                <Rows3 className="h-3.5 w-3.5" /> Dist V
              </button>
            </div>
          )}

          <div className="grid grid-cols-4 gap-1">
            <button type="button" title="Bring to front" aria-label="Bring to front" onClick={() => reorderSelected('front')} className="flex justify-center rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><ArrowUpToLine className="h-3.5 w-3.5" /></button>
            <button type="button" title="Bring forward" aria-label="Bring forward" onClick={() => reorderSelected('forward')} className="flex justify-center rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><ArrowUp className="h-3.5 w-3.5" /></button>
            <button type="button" title="Send backward" aria-label="Send backward" onClick={() => reorderSelected('backward')} className="flex justify-center rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><ArrowDown className="h-3.5 w-3.5" /></button>
            <button type="button" title="Send to back" aria-label="Send to back" onClick={() => reorderSelected('back')} className="flex justify-center rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><ArrowDownToLine className="h-3.5 w-3.5" /></button>
          </div>

          <div className="grid grid-cols-4 gap-1">
            <button type="button" title="Flip horizontal" aria-label="Flip horizontal" onClick={() => flipSelected('horizontal')} className="flex justify-center rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><FlipHorizontal className="h-3.5 w-3.5" /></button>
            <button type="button" title="Flip vertical" aria-label="Flip vertical" onClick={() => flipSelected('vertical')} className="flex justify-center rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><FlipVertical className="h-3.5 w-3.5" /></button>
            <button
              type="button"
              title="Rotate 90°"
              aria-label="Rotate 90 degrees"
              onClick={() =>
                updateElements(
                  selectedEls.map((el) => bumpVersion({ ...el, angle: el.angle + Math.PI / 2 })),
                  'Rotate 90°',
                )
              }
              className="flex justify-center rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button type="button" title="Lock / Unlock" aria-label="Lock or unlock" onClick={toggleLockSelected} className="flex justify-center rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><Lock className="h-3.5 w-3.5" /></button>
          </div>

          <div className="grid grid-cols-4 gap-1">
            <button type="button" title="Group (Ctrl+G)" aria-label="Group" onClick={groupSelected} disabled={selectedEls.length < 2} className="flex justify-center rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)] disabled:opacity-40"><Group className="h-3.5 w-3.5" /></button>
            <button type="button" title="Ungroup (Ctrl+Shift+G)" aria-label="Ungroup" onClick={ungroupSelected} className="flex justify-center rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><Ungroup className="h-3.5 w-3.5" /></button>
            <button type="button" title="Duplicate (Ctrl+D)" aria-label="Duplicate" onClick={() => duplicateSelected()} className="flex justify-center rounded border border-[var(--sf-border)] p-1 hover:bg-[var(--sf-surface-muted)]"><Copy className="h-3.5 w-3.5" /></button>
            <button type="button" title="Delete (Del)" aria-label="Delete" onClick={() => deleteElements(selectedIds, 'Delete')} className="flex justify-center rounded border border-[var(--sf-border)] p-1 text-[var(--sf-danger)] hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 className="h-3.5 w-3.5" /></button>
          </div>

          {/* Element Hyperlink */}
          <div className="space-y-1 pt-1">
            <label className="flex items-center gap-1 font-semibold text-[var(--sf-text-muted)]">
              <Link2 className="h-3 w-3" /> Link URL
            </label>
            <input
              type="url"
              placeholder="https://..."
              value={primary?.link ?? ''}
              onChange={(e) => {
                const val = e.target.value.trim() || undefined;
                updateElements(
                  selectedEls.map((el) => ({ ...el, link: val })),
                  'Set element link',
                );
              }}
              onKeyDown={(e) => e.stopPropagation()}
              className="w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2 py-1 text-[11px] outline-none"
            />
          </div>

          {/* Image Studio / Code-Math / Swimlane / Mind-Map Specialized Actions */}
          {primary?.type === 'image' && (
            <button
              type="button"
              data-testid="open-image-studio-btn"
              onClick={() => setImageEditElementId(primary.id)}
              className="sf-btn flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--sf-accent-soft)] py-1.5 font-semibold text-[var(--sf-accent)]"
            >
              <Wand2 className="h-3.5 w-3.5" /> Crop, Mask &amp; Remove BG
            </button>
          )}

          {(primary?.type === 'code' || primary?.type === 'math') && (
            <button
              type="button"
              onClick={() => setMathCodeEditElementId(primary.id)}
              className="sf-btn flex w-full items-center justify-center gap-1.5 rounded-xl bg-[var(--sf-accent-soft)] py-1.5 font-semibold text-[var(--sf-accent)]"
            >
              Edit {primary.type === 'code' ? 'Code Block' : 'LaTeX Formula'}
            </button>
          )}

          {primary?.type === 'swimlane' && (
            <div className="grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => {
                  const lanes = [
                    ...primary.lanes,
                    { id: generateId(), title: `Lane ${primary.lanes.length + 1}`, size: 1 },
                  ];
                  updateElements([{ ...primary, lanes }], 'Add swimlane');
                }}
                className="rounded-lg border border-[var(--sf-border)] py-1 hover:bg-[var(--sf-surface-muted)]"
              >
                + Lane
              </button>
              <button
                type="button"
                onClick={() =>
                  updateElements(
                    [
                      {
                        ...primary,
                        orientation: primary.orientation === 'horizontal' ? 'vertical' : 'horizontal',
                      },
                    ],
                    'Flip swimlane orientation',
                  )
                }
                className="rounded-lg border border-[var(--sf-border)] py-1 hover:bg-[var(--sf-surface-muted)]"
              >
                Flip {primary.orientation === 'horizontal' ? 'Vert' : 'Horiz'}
              </button>
            </div>
          )}

          {selectedEls.length === 1 &&
            primary &&
            primary.type !== 'arrow' &&
            primary.type !== 'connector' &&
            primary.type !== 'line' && (
              <div className="grid grid-cols-2 gap-1 pt-0.5">
                <button
                  type="button"
                  data-testid="mindmap-add-child-btn"
                  onClick={() => {
                    const { child, connector, allUpdated } = createMindMapChildAndEdge(
                      activePage,
                      primary,
                      styleDefaults,
                      'Branch',
                    );
                    if (allUpdated.length > 0) updateElements(allUpdated, 'Mind map layout', false);
                    addElements([child, connector], 'Add mind-map child', true);
                    setSelectedIds([child.id]);
                  }}
                  className="flex items-center justify-center gap-1 rounded-lg border border-[var(--sf-border)] py-1 hover:bg-[var(--sf-surface-muted)]"
                >
                  <GitFork className="h-3 w-3" /> + Child (Tab)
                </button>
                {primary.mindMap && (
                  <button
                    type="button"
                    data-testid="mindmap-collapse-btn"
                    onClick={() => {
                      const toggled = bumpVersion({
                        ...primary,
                        mindMap: { ...primary.mindMap!, collapsed: !primary.mindMap!.collapsed },
                      });
                      const tempPage = {
                        ...activePage,
                        elements: { ...activePage.elements, [primary.id]: toggled },
                      };
                      const { nodes, edges } = extractGraphForLayout(tempPage, []);
                      const mindNodes = nodes.filter((n) => tempPage.elements[n.id]?.mindMap);
                      const pos = runMindMapLayout(mindNodes, edges);
                      const laidOut = applyLayoutPositions(tempPage, pos);
                      updateElements(
                        [toggled, ...laidOut.filter((u) => u.id !== primary.id)],
                        toggled.mindMap?.collapsed ? 'Collapse branch' : 'Expand branch',
                      );
                    }}
                    className="rounded-lg border border-[var(--sf-border)] py-1 hover:bg-[var(--sf-surface-muted)]"
                  >
                    {primary.mindMap.collapsed ? 'Expand Branch' : 'Collapse'}
                  </button>
                )}
              </div>
            )}
        </section>
      )}

      {/* Auto-Layout Tools (Collapsible) */}
      <section className="rounded-2xl bg-black/[0.035] p-2.5 dark:bg-white/[0.05]">
        <button
          type="button"
          aria-expanded={layoutOpen}
          onClick={() => setLayoutOpen((v) => !v)}
          className="sf-btn flex w-full items-center justify-between rounded-lg py-1 text-[11px] font-semibold text-[var(--sf-text-muted)] hover:text-[var(--sf-text)]"
        >
          <span className="flex items-center gap-1.5">
            <Network className="h-3.5 w-3.5" />
            <span>Auto-Layout</span>
          </span>
          <ChevronDown
            className={`h-3.5 w-3.5 transition-transform ${layoutOpen ? 'rotate-180' : ''}`}
          />
        </button>
        {layoutOpen && (
          <div className="mt-1.5 grid grid-cols-3 gap-1">
            {(
              [
                ['tidy-tree', 'Tree'],
                ['org-chart', 'Org'],
                ['flowchart', 'Flow'],
                ['grid', 'Grid'],
                ['radial', 'Radial'],
              ] as [LayoutAlgorithm, string][]
            ).map(([algo, label]) => (
              <button
                key={algo}
                type="button"
                data-testid={`layout-${algo}-btn`}
                onClick={() => void runAutoLayout(algo)}
                className="sf-btn rounded-lg border border-[var(--sf-border)] py-1 text-[11px] font-medium hover:bg-[var(--sf-surface-muted)]"
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </section>
    </aside>
  );
};
