import React, { useCallback, useEffect, useRef, useState } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  ArrowRight,
  ChevronDown,
  Circle,
  Code2,
  Columns4,
  Diamond,
  Eraser,
  Frame,
  GitFork,
  Globe,
  Hand,
  Hexagon,
  Image as ImageIcon,
  Lock,
  MessageSquare,
  Minus,
  MousePointer2,
  Pen,
  PlusSquare,
  Sigma,
  Sparkles,
  Spline,
  Square,
  Star,
  StickyNote,
  Table2,
  Triangle,
  Type,
  Unlock,
  Wand2,
  Waypoints,
} from 'lucide-react';
import type { HighlighterPreset, PenPreset, PencilPreset } from '@/types/elements';
import type { ToolType } from '@/types/tools';
import { createMindMapRoot } from '@/core/diagram/mindMapOps';
import {
  BrushCalligraphyIcon,
  CharcoalIcon,
  ColoredPencilIcon,
  FinelinerIcon,
  FountainPenIcon,
  HighlighterChiselIcon,
  MechanicalPencilIcon,
  PencilSketchIcon,
  UnderlineMarkerIcon,
} from '@/components/icons/StrokeIcons';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

interface SubToolDef {
  id: ToolType;
  label: string;
  shortcut: string;
  icon: React.ReactNode;
}

const SHAPE_ITEMS: SubToolDef[] = [
  { id: 'rectangle', label: 'Rectangle', shortcut: 'R', icon: <Square className="h-4 w-4" /> },
  {
    id: 'rounded-rectangle',
    label: 'Rounded Rect',
    shortcut: 'Shift+R',
    icon: <Square className="h-4 w-4 rounded-sm" />,
  },
  { id: 'ellipse', label: 'Circle / Ellipse', shortcut: 'O', icon: <Circle className="h-4 w-4" /> },
  { id: 'diamond', label: 'Diamond', shortcut: 'D', icon: <Diamond className="h-4 w-4" /> },
  { id: 'triangle', label: 'Triangle', shortcut: 'Y', icon: <Triangle className="h-4 w-4" /> },
  { id: 'polygon', label: 'Hexagon / Polygon', shortcut: 'G', icon: <Hexagon className="h-4 w-4" /> },
  { id: 'star', label: 'Star', shortcut: 'S', icon: <Star className="h-4 w-4" /> },
];

const CONNECTOR_ITEMS: SubToolDef[] = [
  { id: 'arrow', label: 'Arrow', shortcut: 'A', icon: <ArrowRight className="h-4 w-4" /> },
  { id: 'line', label: 'Line', shortcut: 'L', icon: <Minus className="h-4 w-4 -rotate-45" /> },
  { id: 'polyline', label: 'Polyline', shortcut: '', icon: <Spline className="h-4 w-4" /> },
  { id: 'connector', label: 'Smart Connector', shortcut: 'C', icon: <Waypoints className="h-4 w-4" /> },
];

const DRAW_ITEMS: SubToolDef[] = [
  { id: 'pencil', label: 'Pencil (Sketch)', shortcut: 'Shift+P', icon: <PencilSketchIcon className="h-4 w-4" /> },
  { id: 'pen', label: 'Pen (Ink)', shortcut: 'P', icon: <FountainPenIcon className="h-4 w-4" /> },
  { id: 'highlighter', label: 'Highlighter', shortcut: 'M', icon: <HighlighterChiselIcon className="h-4 w-4" /> },
  { id: 'laser', label: 'Laser Pointer', shortcut: 'K', icon: <Sparkles className="h-4 w-4 text-rose-500" /> },
];

const PENCIL_PRESETS: { id: PencilPreset; label: string; icon: React.ReactNode }[] = [
  { id: 'pencil-hb', label: 'HB Sketch', icon: <PencilSketchIcon className="h-3.5 w-3.5" /> },
  { id: 'pencil-mechanical', label: 'Mechanical 0.5', icon: <MechanicalPencilIcon className="h-3.5 w-3.5" /> },
  { id: 'pencil-charcoal', label: 'Soft Charcoal', icon: <CharcoalIcon className="h-3.5 w-3.5" /> },
  { id: 'pencil-colored', label: 'Colored Pencil', icon: <ColoredPencilIcon className="h-3.5 w-3.5" /> },
];

const PEN_PRESETS: { id: PenPreset; label: string; icon: React.ReactNode }[] = [
  { id: 'pen-fountain', label: 'Fountain Pen', icon: <FountainPenIcon className="h-3.5 w-3.5" /> },
  { id: 'pen-ballpoint', label: 'Ballpoint', icon: <Pen className="h-3.5 w-3.5" /> },
  { id: 'pen-fineliner', label: 'Fine Liner', icon: <FinelinerIcon className="h-3.5 w-3.5" /> },
  { id: 'pen-brush', label: 'Calligraphy Brush', icon: <BrushCalligraphyIcon className="h-3.5 w-3.5" /> },
];

const HIGHLIGHTER_PRESETS: { id: HighlighterPreset; label: string; dot: string; icon: React.ReactNode }[] = [
  { id: 'highlighter-chisel', label: 'Chisel Marker', dot: '#facc15', icon: <HighlighterChiselIcon className="h-3.5 w-3.5" /> },
  { id: 'highlighter-pastel', label: 'Pastel Wash', dot: '#7dd3fc', icon: <HighlighterChiselIcon className="h-3.5 w-3.5 opacity-75" /> },
  { id: 'highlighter-neon', label: 'Neon Glow', dot: '#a3e635', icon: <Sparkles className="h-3.5 w-3.5" /> },
  { id: 'highlighter-underline', label: 'Soft Underline', dot: '#f472b6', icon: <UnderlineMarkerIcon className="h-3.5 w-3.5" /> },
];

const BASE_SIZE = 36;
const MAX_SCALE = 1.24;
const WAVE_RADIUS = 90;

export const ToolDock: React.FC = () => {
  const activeTool = useAppStore((s) => s.activeTool);
  const setActiveTool = useAppStore((s) => s.setActiveTool);
  const toolLocked = useAppStore((s) => s.toolLocked);
  const setToolLocked = useAppStore((s) => s.setToolLocked);
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const showAIPanel = useAppStore((s) => s.showAIPanel);
  const toggleAIPanel = useAppStore((s) => s.toggleAIPanel);
  const setEmbedModalOpen = useAppStore((s) => s.setEmbedModalOpen);
  const presentationMode = useAppStore((s) => s.presentationMode);
  const embedMode = useAppStore((s) => s.embedMode);
  const readOnlyView = useAppStore((s) => s.readOnlyView);
  const showToast = useAppStore((s) => s.showToast);
  const styleDefaults = useSceneStore((s) => s.styleDefaults);
  const applyStyle = useSceneStore((s) => s.applyStyleToSelection);

  const [lastShape, setLastShape] = useState<ToolType>('rectangle');
  const [lastConnector, setLastConnector] = useState<ToolType>('arrow');
  const [lastDraw, setLastDraw] = useState<ToolType>('pencil');
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);

  useEffect(() => {
    if (SHAPE_ITEMS.some((i) => i.id === activeTool)) setLastShape(activeTool);
    else if (CONNECTOR_ITEMS.some((i) => i.id === activeTool)) setLastConnector(activeTool);
    else if (DRAW_ITEMS.some((i) => i.id === activeTool)) setLastDraw(activeTool);
  }, [activeTool]);

  const itemRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const rafRef = useRef<number | null>(null);
  const pointerXRef = useRef<number | null>(null);

  const applyDockWave = useCallback(() => {
    rafRef.current = null;
    const pointerX = pointerXRef.current;
    const disableMotion =
      reducedMotion ||
      (typeof window !== 'undefined' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches);

    itemRefs.current.forEach((btn) => {
      if (pointerX === null || disableMotion) {
        btn.style.transform = 'translateY(0px) scale(1)';
        return;
      }
      const rect = btn.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const dist = Math.abs(pointerX - centerX);
      if (dist >= WAVE_RADIUS) {
        btn.style.transform = 'translateY(0px) scale(1)';
        return;
      }
      const ratio = Math.cos((dist / WAVE_RADIUS) * (Math.PI / 2));
      const smooth = ratio * ratio;
      const scale = 1 + (MAX_SCALE - 1) * smooth;
      const liftY = -5 * smooth;
      btn.style.transform = `translateY(${liftY.toFixed(2)}px) scale(${scale.toFixed(3)})`;
    });
  }, [reducedMotion]);

  const scheduleWave = useCallback(() => {
    if (rafRef.current !== null) return;
    rafRef.current = requestAnimationFrame(applyDockWave);
  }, [applyDockWave]);

  useEffect(() => {
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, []);

  if (presentationMode || embedMode || readOnlyView) return null;

  const setItemRef = (key: string) => (el: HTMLButtonElement | null) => {
    if (el) itemRefs.current.set(key, el);
    else itemRefs.current.delete(key);
  };

  const activeShapeItem = SHAPE_ITEMS.find((i) => i.id === lastShape) ?? SHAPE_ITEMS[0];
  const activeConnectorItem =
    CONNECTOR_ITEMS.find((i) => i.id === lastConnector) ?? CONNECTOR_ITEMS[0];
  const activeDrawItem = DRAW_ITEMS.find((i) => i.id === lastDraw) ?? DRAW_ITEMS[0];

  const isShapeActive = SHAPE_ITEMS.some((i) => i.id === activeTool);
  const isConnectorActive = CONNECTOR_ITEMS.some((i) => i.id === activeTool);
  const isDrawActive = DRAW_ITEMS.some((i) => i.id === activeTool);

  const renderTooltip = (key: string, label: string, shortcut?: string) =>
    hoveredKey === key ? (
      <span
        role="tooltip"
        className="sf-dock-tooltip pointer-events-none absolute -top-9 left-1/2 hidden -translate-x-1/2 items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium whitespace-nowrap shadow-lg sm:inline-flex"
      >
        <span>{label}</span>
        {shortcut && (
          <kbd className="rounded bg-[var(--sf-surface-muted)] px-1 py-0.5 font-mono text-[9px] text-[var(--sf-text-muted)]">
            {shortcut}
          </kbd>
        )}
      </span>
    ) : null;

  const renderButton = (
    key: string,
    testId: string,
    label: string,
    shortcut: string,
    icon: React.ReactNode,
    active: boolean,
    onClick: () => void,
  ) => (
    <button
      key={key}
      ref={setItemRef(key)}
      type="button"
      data-testid={testId}
      aria-label={shortcut ? `${label} (${shortcut})` : label}
      aria-pressed={active}
      title={shortcut ? `${label} (${shortcut})` : label}
      onClick={onClick}
      onMouseEnter={() => setHoveredKey(key)}
      onFocus={() => setHoveredKey(key)}
      onBlur={() => setHoveredKey((curr) => (curr === key ? null : curr))}
      style={{ width: BASE_SIZE, height: BASE_SIZE }}
      className={`sf-dock-item relative flex shrink-0 origin-bottom items-center justify-center rounded-xl ${
        active
          ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-500/40'
          : 'sf-dock-tile text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
      }`}
    >
      {renderTooltip(key, label, shortcut)}
      {icon}
      {active && (
        <span
          aria-hidden="true"
          className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-indigo-500"
        />
      )}
    </button>
  );

  return (
    <div className="pointer-events-none fixed bottom-2.5 left-1/2 z-40 flex w-fit max-w-[calc(100vw-16px)] -translate-x-1/2 justify-center md:bottom-4 md:max-w-[calc(100vw-380px)]">
      <div
        role="toolbar"
        aria-label="Drawing tools dock"
        data-testid="tool-dock"
        onMouseMove={(e) => {
          pointerXRef.current = e.clientX;
          scheduleWave();
        }}
        onMouseLeave={() => {
          pointerXRef.current = null;
          setHoveredKey(null);
          scheduleWave();
        }}
        className="sf-dock sf-scrollbar pointer-events-auto flex flex-nowrap items-end gap-1 overflow-x-auto rounded-2xl px-2 py-1.5 md:overflow-visible"
      >
        {/* Group 1: Navigation */}
        {renderButton(
          'select',
          'tool-select',
          'Select',
          'V',
          <MousePointer2 className="h-4 w-4" />,
          activeTool === 'select',
          () => setActiveTool('select'),
        )}
        {renderButton(
          'hand',
          'tool-hand',
          'Hand / Pan',
          'H',
          <Hand className="h-4 w-4" />,
          activeTool === 'hand',
          () => setActiveTool('hand'),
        )}

        <div aria-hidden="true" className="mx-0.5 mb-2 h-5 w-px shrink-0 bg-[var(--sf-border)]" />

        {/* Group 2: Shapes Flyout */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              ref={setItemRef('shapes')}
              type="button"
              data-testid="shapes-flyout-trigger"
              aria-label={`Shapes (${activeShapeItem.label})`}
              aria-pressed={isShapeActive}
              title={`Shapes (${activeShapeItem.label})`}
              onMouseEnter={() => setHoveredKey('shapes')}
              style={{ width: BASE_SIZE, height: BASE_SIZE }}
              className={`sf-dock-item relative flex shrink-0 origin-bottom items-center justify-center rounded-xl ${
                isShapeActive
                  ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-500/40'
                  : 'sf-dock-tile text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
              }`}
            >
              {renderTooltip('shapes', `Shapes: ${activeShapeItem.label}`, activeShapeItem.shortcut)}
              {activeShapeItem.icon}
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-0.5 bottom-0.5 h-2.5 w-2.5 opacity-80"
              />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="center"
              side="top"
              sideOffset={12}
              className="sf-panel z-50 min-w-[196px] rounded-xl p-1.5 text-xs"
            >
              {SHAPE_ITEMS.map((item) => (
                <DropdownMenu.Item
                  key={item.id}
                  data-testid={`tool-${item.id}`}
                  onSelect={() => setActiveTool(item.id)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)] ${
                    activeTool === item.id ? 'bg-[var(--sf-accent-soft)] font-semibold text-[var(--sf-accent)]' : ''
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.shortcut && (
                    <kbd className="font-mono text-[10px] text-[var(--sf-text-muted)]">
                      {item.shortcut}
                    </kbd>
                  )}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        {/* Group 3: Connectors & Draw Flyouts */}
        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              ref={setItemRef('connectors')}
              type="button"
              data-testid="connectors-flyout-trigger"
              aria-label={`Connectors (${activeConnectorItem.label})`}
              aria-pressed={isConnectorActive}
              title={`Connectors (${activeConnectorItem.label})`}
              onMouseEnter={() => setHoveredKey('connectors')}
              style={{ width: BASE_SIZE, height: BASE_SIZE }}
              className={`sf-dock-item relative flex shrink-0 origin-bottom items-center justify-center rounded-xl ${
                isConnectorActive
                  ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-500/40'
                  : 'sf-dock-tile text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
              }`}
            >
              {renderTooltip(
                'connectors',
                `Connectors: ${activeConnectorItem.label}`,
                activeConnectorItem.shortcut,
              )}
              {activeConnectorItem.icon}
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-0.5 bottom-0.5 h-2.5 w-2.5 opacity-80"
              />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="center"
              side="top"
              sideOffset={12}
              className="sf-panel z-50 min-w-[196px] rounded-xl p-1.5 text-xs"
            >
              {CONNECTOR_ITEMS.map((item) => (
                <DropdownMenu.Item
                  key={item.id}
                  data-testid={`tool-${item.id}`}
                  onSelect={() => setActiveTool(item.id)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)] ${
                    activeTool === item.id ? 'bg-[var(--sf-accent-soft)] font-semibold text-[var(--sf-accent)]' : ''
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.shortcut && (
                    <kbd className="font-mono text-[10px] text-[var(--sf-text-muted)]">
                      {item.shortcut}
                    </kbd>
                  )}
                </DropdownMenu.Item>
              ))}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              ref={setItemRef('draw')}
              type="button"
              data-testid="draw-flyout-trigger"
              aria-label={`Draw (${activeDrawItem.label})`}
              aria-pressed={isDrawActive}
              title={`Draw (${activeDrawItem.label})`}
              onMouseEnter={() => setHoveredKey('draw')}
              style={{ width: BASE_SIZE, height: BASE_SIZE }}
              className={`sf-dock-item relative flex shrink-0 origin-bottom items-center justify-center rounded-xl ${
                isDrawActive
                  ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-500/40'
                  : 'sf-dock-tile text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
              }`}
            >
              {renderTooltip('draw', activeDrawItem.label, activeDrawItem.shortcut)}
              {activeDrawItem.icon}
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-0.5 bottom-0.5 h-2.5 w-2.5 opacity-80"
              />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="center"
              side="top"
              sideOffset={12}
              className="sf-panel z-50 max-h-[65vh] w-[240px] overflow-y-auto rounded-2xl p-2 text-xs"
            >
              {DRAW_ITEMS.map((item) => (
                <DropdownMenu.Item
                  key={item.id}
                  data-testid={`tool-${item.id}`}
                  onSelect={() => setActiveTool(item.id)}
                  className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)] ${
                    activeTool === item.id ? 'bg-[var(--sf-accent-soft)] font-semibold text-[var(--sf-accent)]' : ''
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.shortcut && (
                    <kbd className="font-mono text-[10px] text-[var(--sf-text-muted)]">
                      {item.shortcut}
                    </kbd>
                  )}
                </DropdownMenu.Item>
              ))}

              <DropdownMenu.Separator className="my-1.5 h-px bg-[var(--sf-border)]" />
              <div className="px-2 py-1 text-[10px] font-bold tracking-wider text-[var(--sf-text-muted)] uppercase">
                Pencil Strokes
              </div>
              <div className="grid grid-cols-2 gap-1 px-1 pb-1.5">
                {PENCIL_PRESETS.map((p) => (
                  <DropdownMenu.Item
                    key={p.id}
                    data-testid={`tool-preset-${p.id}`}
                    onSelect={() => {
                      applyStyle({ pencilPreset: p.id });
                      setActiveTool('pencil');
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium outline-none hover:bg-[var(--sf-surface-muted)] ${
                      activeTool === 'pencil' && styleDefaults.pencilPreset === p.id
                        ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                        : ''
                    }`}
                  >
                    {p.icon}
                    <span className="truncate">{p.label}</span>
                  </DropdownMenu.Item>
                ))}
              </div>

              <div className="px-2 py-1 text-[10px] font-bold tracking-wider text-[var(--sf-text-muted)] uppercase">
                Pen Nibs
              </div>
              <div className="grid grid-cols-2 gap-1 px-1 pb-1.5">
                {PEN_PRESETS.map((p) => (
                  <DropdownMenu.Item
                    key={p.id}
                    data-testid={`tool-preset-${p.id}`}
                    onSelect={() => {
                      applyStyle({ penPreset: p.id });
                      setActiveTool('pen');
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium outline-none hover:bg-[var(--sf-surface-muted)] ${
                      activeTool === 'pen' && styleDefaults.penPreset === p.id
                        ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                        : ''
                    }`}
                  >
                    {p.icon}
                    <span className="truncate">{p.label}</span>
                  </DropdownMenu.Item>
                ))}
              </div>

              <div className="px-2 py-1 text-[10px] font-bold tracking-wider text-[var(--sf-text-muted)] uppercase">
                Highlighters
              </div>
              <div className="grid grid-cols-2 gap-1 px-1">
                {HIGHLIGHTER_PRESETS.map((p) => (
                  <DropdownMenu.Item
                    key={p.id}
                    data-testid={`tool-preset-${p.id}`}
                    onSelect={() => {
                      applyStyle({ highlighterPreset: p.id });
                      setActiveTool('highlighter');
                    }}
                    className={`flex cursor-pointer items-center gap-1.5 rounded-lg px-2 py-1 text-[11px] font-medium outline-none hover:bg-[var(--sf-surface-muted)] ${
                      activeTool === 'highlighter' && styleDefaults.highlighterPreset === p.id
                        ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                        : ''
                    }`}
                  >
                    {p.icon}
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: p.dot }}
                    />
                    <span className="truncate">{p.label}</span>
                  </DropdownMenu.Item>
                ))}
              </div>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        <div aria-hidden="true" className="mx-0.5 mb-2 h-5 w-px shrink-0 bg-[var(--sf-border)]" />

        {/* Group 4: Core Insert + Rich Diagrams + AI */}
        {renderButton(
          'text',
          'tool-text',
          'Text',
          'T',
          <Type className="h-4 w-4" />,
          activeTool === 'text',
          () => setActiveTool('text'),
        )}
        {renderButton(
          'frame',
          'tool-frame',
          'Frame',
          'F',
          <Frame className="h-4 w-4" />,
          activeTool === 'frame',
          () => setActiveTool('frame'),
        )}
        {renderButton(
          'image',
          'tool-image',
          'Image',
          'I',
          <ImageIcon className="h-4 w-4" />,
          activeTool === 'image',
          () => setActiveTool('image'),
        )}

        <DropdownMenu.Root>
          <DropdownMenu.Trigger asChild>
            <button
              ref={setItemRef('diagram-menu')}
              type="button"
              data-testid="diagram-insert-menu"
              title="Insert Table, Mind Map, Sticky, Swimlane, Code, Math, Embed"
              aria-label="Insert diagram blocks"
              onMouseEnter={() => setHoveredKey('diagram-menu')}
              style={{ width: BASE_SIZE, height: BASE_SIZE }}
              className={`sf-dock-item relative flex shrink-0 origin-bottom items-center justify-center rounded-xl ${
                ['sticky-note', 'callout', 'table', 'swimlane', 'code', 'math', 'embed'].includes(
                  activeTool,
                )
                  ? 'bg-indigo-600 text-white shadow-sm ring-1 ring-indigo-500/40'
                  : 'sf-dock-tile text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
              }`}
            >
              {renderTooltip('diagram-menu', 'Diagram Blocks')}
              <PlusSquare className="h-4 w-4" />
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-0.5 bottom-0.5 h-2.5 w-2.5 opacity-80"
              />
            </button>
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="center"
              side="top"
              sideOffset={12}
              className="sf-panel z-50 min-w-[210px] rounded-xl p-1.5 text-xs"
            >
              <DropdownMenu.Item
                data-testid="tool-sticky-note"
                onSelect={() => setActiveTool('sticky-note')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
              >
                <StickyNote className="h-3.5 w-3.5 text-amber-500" /> Sticky Note (N)
              </DropdownMenu.Item>
              <DropdownMenu.Item
                data-testid="tool-callout"
                onSelect={() => setActiveTool('callout')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
              >
                <MessageSquare className="h-3.5 w-3.5 text-indigo-500" /> Callout Bubble
              </DropdownMenu.Item>
              <DropdownMenu.Item
                data-testid="tool-table"
                onSelect={() => setActiveTool('table')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
              >
                <Table2 className="h-3.5 w-3.5 text-emerald-600" /> Table
              </DropdownMenu.Item>
              <DropdownMenu.Item
                data-testid="tool-swimlane"
                onSelect={() => setActiveTool('swimlane')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
              >
                <Columns4 className="h-3.5 w-3.5 text-sky-600" /> Swimlanes
              </DropdownMenu.Item>
              <DropdownMenu.Item
                data-testid="insert-mindmap-btn"
                onSelect={() => {
                  const scene = useSceneStore.getState();
                  const page = scene.getActivePage();
                  const vp = page.viewport;
                  const cx = (window.innerWidth / 2 - vp.x) / vp.zoom - 90;
                  const cy = (window.innerHeight / 2 - vp.y) / vp.zoom - 29;
                  const root = createMindMapRoot(page.id, scene.styleDefaults, cx, cy);
                  scene.addElement(root, 'New Mind Map', true);
                  setActiveTool('select');
                  showToast('Mind Map created! Press Tab for child, Enter for sibling');
                }}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
              >
                <GitFork className="h-3.5 w-3.5 text-purple-600" /> Mind Map Root
              </DropdownMenu.Item>
              <DropdownMenu.Separator className="my-1 h-px bg-[var(--sf-border)]" />
              <DropdownMenu.Item
                data-testid="tool-code"
                onSelect={() => setActiveTool('code')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
              >
                <Code2 className="h-3.5 w-3.5 text-cyan-600" /> Code Block
              </DropdownMenu.Item>
              <DropdownMenu.Item
                data-testid="tool-math"
                onSelect={() => setActiveTool('math')}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
              >
                <Sigma className="h-3.5 w-3.5 text-rose-600" /> LaTeX Math Block
              </DropdownMenu.Item>
              <DropdownMenu.Item
                data-testid="tool-embed"
                onSelect={() => setEmbedModalOpen(true)}
                className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
              >
                <Globe className="h-3.5 w-3.5 text-blue-600" /> Embed Website / Video
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>

        {renderButton(
          'ai',
          'dock-ai-btn',
          'Magic AI Generate',
          '',
          <Wand2 className={`h-4 w-4 ${showAIPanel ? 'text-white' : 'text-indigo-500'}`} />,
          showAIPanel,
          () => toggleAIPanel(),
        )}

        <div aria-hidden="true" className="mx-0.5 mb-2 h-5 w-px shrink-0 bg-[var(--sf-border)]" />

        {/* Group 5: Utilities */}
        {renderButton(
          'eraser',
          'tool-eraser',
          'Eraser',
          'E',
          <Eraser className="h-4 w-4" />,
          activeTool === 'eraser',
          () => setActiveTool('eraser'),
        )}

        <button
          ref={setItemRef('tool-lock')}
          type="button"
          data-testid="toggle-tool-lock"
          title={toolLocked ? 'Tool lock ON (stays active)' : 'Lock active tool'}
          aria-label="Lock active tool"
          aria-pressed={toolLocked}
          onClick={() => setToolLocked(!toolLocked)}
          onMouseEnter={() => setHoveredKey('tool-lock')}
          style={{ width: BASE_SIZE, height: BASE_SIZE }}
          className={`sf-dock-item relative flex shrink-0 origin-bottom items-center justify-center rounded-xl ${
            toolLocked
              ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)] ring-1 ring-indigo-500/30'
              : 'sf-dock-tile text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
          }`}
        >
          {renderTooltip('tool-lock', toolLocked ? 'Tool Locked' : 'Lock Tool')}
          {toolLocked ? <Lock className="h-4 w-4" /> : <Unlock className="h-4 w-4" />}
          {toolLocked && (
            <span
              aria-hidden="true"
              className="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-indigo-500"
            />
          )}
        </button>
      </div>
    </div>
  );
};
