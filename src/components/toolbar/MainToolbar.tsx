import React, { useRef } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  ArrowRight,
  BookmarkCheck,
  ChevronDown,
  Circle,
  Code2,
  Columns4,
  Command,
  Compass,
  Diamond,
  Download,
  Eraser,
  FileText,
  FolderOpen,
  Frame,
  GitFork,
  Globe,
  Hand,
  Hexagon,
  Highlighter,
  History,
  Image as ImageIcon,
  Keyboard,
  Lasso,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  Lock,
  MessageCircle,
  MessageSquare,
  Minus,
  Moon,
  MousePointer2,
  Paintbrush,
  Pen,
  Play,
  PlusSquare,
  Redo2,
  Settings2,
  Share2,
  Shapes,
  Sigma,
  SlidersHorizontal,
  Sparkles,
  Spline,
  Square,
  Star,
  StickyNote,
  Sun,
  Table2,
  Triangle,
  Type,
  Undo2,
  Unlock,
  User,
  Wand2,
  Waypoints,
} from 'lucide-react';
import type { ToolType } from '@/types/tools';
import { createMindMapRoot } from '@/core/diagram/mindMapOps';
import { canRedo, canUndo } from '@/core/history/historyManager';
import { exportToExcalidrawJson, importExcalidrawDocument, isExcalidrawJson } from '@/core/serialization/excalidraw';
import { migrateDocument } from '@/core/serialization/migrate';
import { serializeDocument } from '@/core/serialization/sceneSchema';
import { createVectorElementFromSvg } from '@/core/serialization/svgImport';
import { Logo } from '@/components/brand/Logo';
import { useAppStore } from '@/store/useAppStore';
import { useCollabStore } from '@/store/useCollabStore';
import { useSceneStore } from '@/store/useSceneStore';

interface ToolItem {
  id: ToolType;
  label: string;
  shortcut: string;
  icon: React.ReactNode;
}

const TOOLS: ToolItem[] = [
  { id: 'select', label: 'Select', shortcut: 'V', icon: <MousePointer2 className="h-4 w-4" /> },
  { id: 'hand', label: 'Hand (Pan)', shortcut: 'H', icon: <Hand className="h-4 w-4" /> },
  { id: 'rectangle', label: 'Rectangle', shortcut: 'R', icon: <Square className="h-4 w-4" /> },
  {
    id: 'rounded-rectangle',
    label: 'Rounded Rect',
    shortcut: 'Shift+R',
    icon: <Square className="h-4 w-4 rounded-sm" />,
  },
  { id: 'ellipse', label: 'Ellipse', shortcut: 'O', icon: <Circle className="h-4 w-4" /> },
  { id: 'diamond', label: 'Diamond', shortcut: 'D', icon: <Diamond className="h-4 w-4" /> },
  { id: 'triangle', label: 'Triangle', shortcut: 'Y', icon: <Triangle className="h-4 w-4" /> },
  { id: 'polygon', label: 'Polygon', shortcut: 'G', icon: <Hexagon className="h-4 w-4" /> },
  { id: 'star', label: 'Star', shortcut: 'S', icon: <Star className="h-4 w-4" /> },
  { id: 'line', label: 'Line', shortcut: 'L', icon: <Minus className="h-4 w-4 -rotate-45" /> },
  { id: 'polyline', label: 'Polyline', shortcut: '', icon: <Spline className="h-4 w-4" /> },
  { id: 'arrow', label: 'Arrow', shortcut: 'A', icon: <ArrowRight className="h-4 w-4" /> },
  { id: 'connector', label: 'Connector', shortcut: 'C', icon: <Waypoints className="h-4 w-4" /> },
  { id: 'pen', label: 'Pen', shortcut: 'P', icon: <Pen className="h-4 w-4" /> },
  { id: 'highlighter', label: 'Highlighter', shortcut: 'M', icon: <Highlighter className="h-4 w-4" /> },
  { id: 'text', label: 'Text', shortcut: 'T', icon: <Type className="h-4 w-4" /> },
  { id: 'eraser', label: 'Eraser', shortcut: 'E', icon: <Eraser className="h-4 w-4" /> },
  { id: 'laser', label: 'Laser Pointer', shortcut: 'K', icon: <Sparkles className="h-4 w-4" /> },
  { id: 'image', label: 'Insert Image', shortcut: 'I', icon: <ImageIcon className="h-4 w-4" /> },
  { id: 'frame', label: 'Frame', shortcut: 'F', icon: <Frame className="h-4 w-4" /> },
];

function downloadTextFile(filename: string, content: string, mime = 'application/json'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const MainToolbar: React.FC = () => {
  const activeTool = useAppStore((s) => s.activeTool);
  const setActiveTool = useAppStore((s) => s.setActiveTool);
  const toolLocked = useAppStore((s) => s.toolLocked);
  const setToolLocked = useAppStore((s) => s.setToolLocked);
  const selectionMode = useAppStore((s) => s.selectionMode);
  const setSelectionMode = useAppStore((s) => s.setSelectionMode);
  const resolvedTheme = useAppStore((s) => s.resolvedTheme);
  const setTheme = useAppStore((s) => s.setTheme);
  const showStylePanel = useAppStore((s) => s.showStylePanel);
  const toggleStylePanel = useAppStore((s) => s.toggleStylePanel);
  const showLayersPanel = useAppStore((s) => s.showLayersPanel);
  const toggleLayersPanel = useAppStore((s) => s.toggleLayersPanel);
  const showHistoryPanel = useAppStore((s) => s.showHistoryPanel);
  const toggleHistoryPanel = useAppStore((s) => s.toggleHistoryPanel);
  const showLibraryPanel = useAppStore((s) => s.showLibraryPanel);
  const toggleLibraryPanel = useAppStore((s) => s.toggleLibraryPanel);
  const showCodePanel = useAppStore((s) => s.showCodePanel);
  const toggleCodePanel = useAppStore((s) => s.toggleCodePanel);
  const showAIPanel = useAppStore((s) => s.showAIPanel);
  const toggleAIPanel = useAppStore((s) => s.toggleAIPanel);
  const showCommentsPanel = useAppStore((s) => s.showCommentsPanel);
  const toggleCommentsPanel = useAppStore((s) => s.toggleCommentsPanel);
  const showSnapshotsPanel = useAppStore((s) => s.showSnapshotsPanel);
  const toggleSnapshotsPanel = useAppStore((s) => s.toggleSnapshotsPanel);
  const setExportModalOpen = useAppStore((s) => s.setExportModalOpen);
  const setShareModalOpen = useAppStore((s) => s.setShareModalOpen);
  const setPresentationMode = useAppStore((s) => s.setPresentationMode);
  const presentationMode = useAppStore((s) => s.presentationMode);
  const embedMode = useAppStore((s) => s.embedMode);
  const readOnlyView = useAppStore((s) => s.readOnlyView);
  const setPdfImportOpen = useAppStore((s) => s.setPdfImportOpen);
  const setEmbedModalOpen = useAppStore((s) => s.setEmbedModalOpen);
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setShortcutsModalOpen = useAppStore((s) => s.setShortcutsModalOpen);
  const setDashboardOpen = useAppStore((s) => s.setDashboardOpen);
  const setWelcomeModalOpen = useAppStore((s) => s.setWelcomeModalOpen);
  const startTour = useAppStore((s) => s.startTour);
  const setPreferencesModalOpen = useAppStore((s) => s.setPreferencesModalOpen);
  const setAboutModalOpen = useAppStore((s) => s.setAboutModalOpen);
  const showToast = useAppStore((s) => s.showToast);

  const collabPeersCount = useCollabStore((s) => s.peers.length);
  const collabRoomId = useCollabStore((s) => s.roomId);

  const doc = useSceneStore((s) => s.document);
  const setBoardName = useSceneStore((s) => s.setBoardName);
  const historyByPage = useSceneStore((s) => s.historyByPage);
  const undo = useSceneStore((s) => s.undo);
  const redo = useSceneStore((s) => s.redo);
  const loadDocument = useSceneStore((s) => s.loadDocument);

  const importInputRef = useRef<HTMLInputElement>(null);
  const svgInputRef = useRef<HTMLInputElement>(null);
  const pageHistory = historyByPage[doc.activePageId];
  const undoAvailable = canUndo(pageHistory);
  const redoAvailable = canRedo(pageHistory);

  if (presentationMode || embedMode) return null;

  return (
    <>
      <header className="pointer-events-none fixed top-6 right-3 left-7 z-30 flex flex-wrap items-center justify-between gap-1.5 xl:flex-nowrap">
        {/* Left: Brand, File Menu & Board Title */}
        <div className="sf-panel pointer-events-auto flex shrink-0 items-center gap-1.5 rounded-xl px-2 py-1.5">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label="Sketchy File Menu"
                data-testid="file-menu-trigger"
                className="sf-btn flex items-center gap-1.5 rounded-lg px-1.5 py-1 hover:bg-[var(--sf-surface-muted)]"
              >
                <Logo />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="start"
                sideOffset={8}
                className="sf-panel z-50 min-w-[220px] rounded-xl p-1.5 text-xs"
              >
                <DropdownMenu.Item
                  data-testid="menu-dashboard"
                  onSelect={() => setDashboardOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 font-medium outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <LayoutGrid className="h-3.5 w-3.5 text-[var(--sf-accent)]" />
                  Boards Dashboard
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="menu-templates"
                  onSelect={() => setWelcomeModalOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <LayoutTemplate className="h-3.5 w-3.5" />
                  Templates Gallery (10)
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="menu-tour"
                  onSelect={() => startTour()}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <Compass className="h-3.5 w-3.5" />
                  Interactive Tour
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="menu-preferences"
                  onSelect={() => setPreferencesModalOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <Settings2 className="h-3.5 w-3.5" />
                  Preferences, i18n &amp; Plugins
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="menu-about-developer"
                  onSelect={() => setAboutModalOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <User className="h-3.5 w-3.5 text-[var(--sf-accent)]" />
                  About Developer
                </DropdownMenu.Item>
                <DropdownMenu.Separator className="my-1 h-px bg-[var(--sf-border)]" />
                <DropdownMenu.Item
                  onSelect={() => importInputRef.current?.click()}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Import JSON / .excalidraw
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => svgInputRef.current?.click()}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <Shapes className="h-3.5 w-3.5" />
                  Import SVG as Editable Vector
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => setPdfImportOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Import PDF Pages
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="menu-export-modal"
                  onSelect={() => setExportModalOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 font-medium text-[var(--sf-accent)] outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export PNG / SVG / PDF / MD...
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => {
                    downloadTextFile(
                      `${doc.name.toLowerCase().replace(/\s+/g, '-')}.sketchy.json`,
                      serializeDocument(doc),
                    );
                    showToast('Exported .sketchy.json');
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Quick Export .sketchy.json
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => {
                    downloadTextFile(
                      `${doc.name.toLowerCase().replace(/\s+/g, '-')}.excalidraw`,
                      exportToExcalidrawJson(doc),
                    );
                    showToast('Exported .excalidraw');
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export .excalidraw
                </DropdownMenu.Item>
                <DropdownMenu.Separator className="my-1 h-px bg-[var(--sf-border)]" />
                <DropdownMenu.Item
                  onSelect={() => setShortcutsModalOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <Keyboard className="h-3.5 w-3.5" />
                  Keyboard Shortcuts (?)
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          <div className="h-5 w-px bg-[var(--sf-border)]" />

          <input
            type="text"
            aria-label="Board title"
            value={doc.name}
            readOnly={readOnlyView}
            onChange={(e) => setBoardName(e.target.value)}
            className="w-16 rounded-md bg-transparent px-1 py-0.5 text-xs font-medium text-[var(--sf-text)] outline-none focus:bg-[var(--sf-surface-muted)] xl:w-28"
          />

          <div className="h-5 w-px bg-[var(--sf-border)]" />

          <button
            type="button"
            onClick={undo}
            disabled={!undoAvailable}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            data-testid="undo-btn"
            className="sf-btn rounded-lg p-1.5 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!redoAvailable}
            title="Redo (Ctrl+Y)"
            aria-label="Redo"
            data-testid="redo-btn"
            className="sf-btn rounded-lg p-1.5 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] disabled:opacity-35"
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </div>

        {/* Center: Primary Drawing Toolbar */}
        <div
          aria-label="Drawing tools"
          role="toolbar"
          className="sf-panel pointer-events-auto order-last flex w-full min-w-0 items-center justify-center gap-0 overflow-x-auto rounded-2xl px-1 py-1 xl:order-none xl:w-auto xl:justify-start"
        >
          {TOOLS.map((t) => {
            const active = activeTool === t.id;
            return (
              <button
                key={t.id}
                type="button"
                data-testid={`tool-${t.id}`}
                aria-label={`${t.label}${t.shortcut ? ` (${t.shortcut})` : ''}`}
                aria-pressed={active}
                title={`${t.label}${t.shortcut ? ` (${t.shortcut})` : ''}`}
                onClick={() => setActiveTool(t.id)}
                className={`sf-btn relative flex h-7 w-6 shrink-0 items-center justify-center rounded-lg ${
                  active
                    ? 'bg-[var(--sf-accent)] text-white shadow-sm'
                    : 'text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
                }`}
              >
                {t.icon}
              </button>
            );
          })}

          <div className="mx-0.5 h-5 w-px shrink-0 bg-[var(--sf-border)]" />

          {/* Milestone 2 Diagram & Rich Block Tools Dropdown */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                data-testid="diagram-insert-menu"
                title="Insert Table, Mind Map, Sticky, Swimlane, Code, Math, Embed"
                aria-label="More diagram tools"
                className={`sf-btn flex h-7 shrink-0 items-center gap-0.5 rounded-lg px-1.5 text-[11px] font-medium ${
                  ['sticky-note', 'callout', 'table', 'swimlane', 'code', 'math', 'embed'].includes(activeTool)
                    ? 'bg-[var(--sf-accent)] text-white'
                    : 'text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
                }`}
              >
                <PlusSquare className="h-3.5 w-3.5" />
                <ChevronDown className="h-3 w-3 opacity-70" />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="center"
                sideOffset={8}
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

          {/* Selection Lasso vs Marquee toggle */}
          <button
            type="button"
            data-testid="toggle-lasso"
            title={selectionMode === 'lasso' ? 'Lasso select active (click for marquee)' : 'Switch to Lasso selection'}
            aria-label="Toggle lasso selection"
            aria-pressed={selectionMode === 'lasso'}
            onClick={() => {
              setSelectionMode(selectionMode === 'lasso' ? 'marquee' : 'lasso');
              setActiveTool('select');
            }}
            className={`sf-btn flex h-7 w-[26px] shrink-0 items-center justify-center rounded-lg ${
              selectionMode === 'lasso'
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            <Lasso className="h-3.5 w-3.5" />
          </button>

          {/* Tool Lock toggle */}
          <button
            type="button"
            data-testid="toggle-tool-lock"
            title={toolLocked ? 'Tool locked (stays active)' : 'Lock active tool'}
            aria-label="Lock active tool"
            aria-pressed={toolLocked}
            onClick={() => setToolLocked(!toolLocked)}
            className={`sf-btn flex h-7 w-[26px] shrink-0 items-center justify-center rounded-lg ${
              toolLocked
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            {toolLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          </button>
        </div>

        {/* Right: Panel Toggles, Export, Present, Share, Command Palette & Theme */}
        <div className="sf-panel pointer-events-auto flex shrink-0 items-center gap-0.5 rounded-xl px-1.5 py-1.5">
          <button
            type="button"
            onClick={toggleStylePanel}
            aria-pressed={showStylePanel}
            title="Toggle Style Inspector"
            aria-label="Style Inspector"
            data-testid="toggle-style-panel"
            className={`sf-btn rounded-lg p-1 ${
              showStylePanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            {showStylePanel ? <SlidersHorizontal className="h-3.5 w-3.5" /> : <Paintbrush className="h-3.5 w-3.5" />}
          </button>

          <button
            type="button"
            onClick={toggleLayersPanel}
            aria-pressed={showLayersPanel}
            title="Toggle Layers"
            aria-label="Layers"
            data-testid="toggle-layers-panel"
            className={`sf-btn rounded-lg p-1 ${
              showLayersPanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleHistoryPanel}
            aria-pressed={showHistoryPanel}
            title="Visual History"
            aria-label="Visual History"
            data-testid="toggle-history-panel"
            className={`sf-btn rounded-lg p-1 ${
              showHistoryPanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            <History className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleLibraryPanel}
            aria-pressed={showLibraryPanel}
            title="Shape & Icon Libraries (9,352 icons)"
            aria-label="Shape & Icon Libraries"
            data-testid="toggle-library-panel"
            className={`sf-btn rounded-lg p-1 ${
              showLibraryPanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            <Shapes className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleCodePanel}
            aria-pressed={showCodePanel}
            title="Diagram as Code (Mermaid / PlantUML)"
            aria-label="Diagram as Code"
            data-testid="toggle-code-panel"
            className={`sf-btn rounded-lg p-1 ${
              showCodePanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            <Code2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleAIPanel}
            aria-pressed={showAIPanel}
            title="AI Assistant (BYOK)"
            aria-label="AI Assistant"
            data-testid="toggle-ai-panel"
            className={`sf-btn rounded-lg p-1 ${
              showAIPanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            <Wand2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleCommentsPanel}
            aria-pressed={showCommentsPanel}
            title="Comments"
            aria-label="Comments"
            data-testid="toggle-comments-panel"
            className={`sf-btn rounded-lg p-1 ${
              showCommentsPanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            <MessageCircle className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={toggleSnapshotsPanel}
            aria-pressed={showSnapshotsPanel}
            title="Version Snapshots"
            aria-label="Version Snapshots"
            data-testid="toggle-snapshots-panel"
            className={`sf-btn rounded-lg p-1 ${
              showSnapshotsPanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            <BookmarkCheck className="h-3.5 w-3.5" />
          </button>

          <div className="mx-0.5 h-4 w-px bg-[var(--sf-border)]" />

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            title="Export PNG, SVG, PDF, Markdown"
            aria-label="Export"
            data-testid="open-export-btn"
            className="sf-btn rounded-lg p-1 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
          >
            <Download className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setPresentationMode(true)}
            title="Present Slides"
            aria-label="Present"
            data-testid="start-present-btn"
            className="sf-btn rounded-lg p-1 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
          >
            <Play className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            title="Collaborate & Share"
            aria-label="Share and collaborate"
            data-testid="open-share-btn"
            className={`sf-btn relative flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold ${
              collabRoomId
                ? 'bg-emerald-600 text-white'
                : 'bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)]'
            }`}
          >
            <Share2 className="h-3.5 w-3.5" />
            {collabRoomId && <span>{collabPeersCount + 1}</span>}
          </button>

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            title="Command Palette (Ctrl/Cmd+K)"
            aria-label="Open Command Palette"
            data-testid="command-palette-btn"
            className="sf-btn flex items-center gap-0.5 rounded-lg bg-[var(--sf-surface-muted)] p-1 text-xs font-medium text-[var(--sf-text)] hover:opacity-85"
          >
            <Command className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setDashboardOpen(true)}
            title="Boards Dashboard"
            aria-label="Boards Dashboard"
            data-testid="open-dashboard-btn"
            className="sf-btn rounded-lg p-1 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
          >
            <LayoutGrid className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setWelcomeModalOpen(true)}
            title="Templates Gallery"
            aria-label="Templates Gallery"
            data-testid="open-templates-btn"
            className="sf-btn rounded-lg p-1 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
          >
            <LayoutTemplate className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setPreferencesModalOpen(true)}
            title="Preferences, Language, Accessibility & Plugins"
            aria-label="Preferences and Plugins"
            data-testid="open-preferences-btn"
            className="sf-btn rounded-lg p-1 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
          >
            <Settings2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            title="Switch Light/Dark Theme"
            aria-label="Switch Theme"
            data-testid="theme-toggle-btn"
            className="sf-btn rounded-lg p-1 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
          >
            {resolvedTheme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
        </div>
      </header>

      <input
        ref={importInputRef}
        type="file"
        accept=".json,.excalidraw"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          try {
            const parsed: unknown = JSON.parse(await file.text());
            if (isExcalidrawJson(parsed)) {
              loadDocument(importExcalidrawDocument(parsed, file.name.replace(/\.[^.]+$/, '')));
              showToast('Imported .excalidraw file');
            } else {
              loadDocument(migrateDocument(parsed));
              showToast('Imported Sketchy file');
            }
          } catch {
            showToast('Could not parse file');
          }
          e.target.value = '';
        }}
      />

      <input
        ref={svgInputRef}
        type="file"
        accept=".svg,image/svg+xml"
        className="hidden"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          const svgText = await file.text();
          const scene = useSceneStore.getState();
          const page = scene.getActivePage();
          const vp = page.viewport;
          const center = {
            x: (window.innerWidth / 2 - vp.x) / vp.zoom,
            y: (window.innerHeight / 2 - vp.y) / vp.zoom,
          };
          const el = createVectorElementFromSvg(svgText, page.id, scene.styleDefaults, center, {
            size: 160,
            name: file.name,
          });
          scene.addElement(el, 'Import SVG vector', true);
          showToast('Imported editable SVG vector');
          e.target.value = '';
        }}
      />
    </>
  );
};
