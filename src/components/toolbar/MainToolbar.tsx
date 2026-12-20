import React, { useRef } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  ArrowRight,
  Circle,
  Command,
  Diamond,
  Download,
  Eraser,
  FolderOpen,
  Frame,
  Hand,
  Hexagon,
  Highlighter,
  History,
  Image as ImageIcon,
  Keyboard,
  Lasso,
  Layers,
  Lock,
  Minus,
  Moon,
  MousePointer2,
  Paintbrush,
  Pen,
  Redo2,
  SlidersHorizontal,
  Sparkles,
  Spline,
  Square,
  Star,
  Sun,
  Triangle,
  Type,
  Undo2,
  Unlock,
  Waypoints,
} from 'lucide-react';
import type { ToolType } from '@/types/tools';
import { canRedo, canUndo } from '@/core/history/historyManager';
import { exportToExcalidrawJson, importExcalidrawDocument, isExcalidrawJson } from '@/core/serialization/excalidraw';
import { migrateDocument } from '@/core/serialization/migrate';
import { serializeDocument } from '@/core/serialization/sceneSchema';
import { Logo } from '@/components/brand/Logo';
import { useAppStore } from '@/store/useAppStore';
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
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setShortcutsModalOpen = useAppStore((s) => s.setShortcutsModalOpen);
  const showToast = useAppStore((s) => s.showToast);

  const doc = useSceneStore((s) => s.document);
  const setBoardName = useSceneStore((s) => s.setBoardName);
  const historyByPage = useSceneStore((s) => s.historyByPage);
  const undo = useSceneStore((s) => s.undo);
  const redo = useSceneStore((s) => s.redo);
  const loadDocument = useSceneStore((s) => s.loadDocument);

  const importInputRef = useRef<HTMLInputElement>(null);
  const pageHistory = historyByPage[doc.activePageId];
  const undoAvailable = canUndo(pageHistory);
  const redoAvailable = canRedo(pageHistory);

  return (
    <>
      <header className="pointer-events-none fixed top-6 right-3 left-7 z-30 flex flex-nowrap items-center justify-between gap-2">
        {/* Left: Brand, File Menu & Board Title */}
        <div className="sf-panel pointer-events-auto flex shrink-0 items-center gap-2 rounded-xl px-2.5 py-1.5">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label="SketchForge File Menu"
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
                  onSelect={() => importInputRef.current?.click()}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Import JSON / .excalidraw
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  onSelect={() => {
                    downloadTextFile(
                      `${doc.name.toLowerCase().replace(/\s+/g, '-')}.sketchforge.json`,
                      serializeDocument(doc),
                    );
                    showToast('Exported .sketchforge.json');
                  }}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export .sketchforge.json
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
            onChange={(e) => setBoardName(e.target.value)}
            className="w-32 rounded-md bg-transparent px-1.5 py-0.5 text-xs font-medium text-[var(--sf-text)] outline-none focus:bg-[var(--sf-surface-muted)] sm:w-40"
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
        <nav
          aria-label="Drawing tools"
          role="toolbar"
          className="sf-panel pointer-events-auto flex min-w-0 items-center gap-0.5 overflow-x-auto rounded-2xl px-1.5 py-1"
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
                className={`sf-btn relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                  active
                    ? 'bg-[var(--sf-accent)] text-white shadow-sm'
                    : 'text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
                }`}
              >
                {t.icon}
              </button>
            );
          })}

          <div className="mx-1 h-5 w-px shrink-0 bg-[var(--sf-border)]" />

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
            className={`sf-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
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
            className={`sf-btn flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
              toolLocked
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            {toolLocked ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />}
          </button>
        </nav>

        {/* Right: Panel Toggles, Command Palette & Theme */}
        <div className="sf-panel pointer-events-auto flex shrink-0 items-center gap-1 rounded-xl px-2 py-1.5">
          <button
            type="button"
            onClick={toggleStylePanel}
            aria-pressed={showStylePanel}
            title="Toggle Style Inspector"
            aria-label="Style Inspector"
            data-testid="toggle-style-panel"
            className={`sf-btn rounded-lg p-1.5 ${
              showStylePanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            {showStylePanel ? <SlidersHorizontal className="h-4 w-4" /> : <Paintbrush className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={toggleLayersPanel}
            aria-pressed={showLayersPanel}
            title="Toggle Layers"
            aria-label="Layers"
            data-testid="toggle-layers-panel"
            className={`sf-btn rounded-lg p-1.5 ${
              showLayersPanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            <Layers className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={toggleHistoryPanel}
            aria-pressed={showHistoryPanel}
            title="Visual History"
            aria-label="Visual History"
            data-testid="toggle-history-panel"
            className={`sf-btn rounded-lg p-1.5 ${
              showHistoryPanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
            }`}
          >
            <History className="h-4 w-4" />
          </button>

          <div className="h-5 w-px bg-[var(--sf-border)]" />

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            title="Command Palette (Ctrl/Cmd+K)"
            aria-label="Open Command Palette"
            data-testid="command-palette-btn"
            className="sf-btn flex items-center gap-1 rounded-lg bg-[var(--sf-surface-muted)] px-2 py-1 text-xs font-medium text-[var(--sf-text)] hover:opacity-85"
          >
            <Command className="h-3.5 w-3.5" />
            <span className="hidden md:inline">K</span>
          </button>

          <button
            type="button"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
            title="Switch Light/Dark Theme"
            aria-label="Switch Theme"
            data-testid="theme-toggle-btn"
            className="sf-btn rounded-lg p-1.5 text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
          >
            {resolvedTheme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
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
              showToast('Imported SketchForge file');
            }
          } catch {
            showToast('Could not parse file');
          }
          e.target.value = '';
        }}
      />
    </>
  );
};
