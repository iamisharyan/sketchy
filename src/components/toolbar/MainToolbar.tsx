import React, { useRef } from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import {
  BookmarkCheck,
  Code2,
  Compass,
  Download,
  FileText,
  FolderOpen,
  Github,
  History,
  Keyboard,
  Layers,
  LayoutGrid,
  LayoutTemplate,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Play,
  Redo2,
  Settings2,
  Share2,
  Shapes,
  SlidersHorizontal,
  Star,
  Sun,
  Undo2,
  Wand2,
} from 'lucide-react';
import { canRedo, canUndo } from '@/core/history/historyManager';
import { exportToExcalidrawJson, importExcalidrawDocument, isExcalidrawJson } from '@/core/serialization/excalidraw';
import { migrateDocument } from '@/core/serialization/migrate';
import { serializeDocument } from '@/core/serialization/sceneSchema';
import { createVectorElementFromSvg } from '@/core/serialization/svgImport';
import { Logo } from '@/components/brand/Logo';
import { useAppStore } from '@/store/useAppStore';
import { useCollabStore } from '@/store/useCollabStore';
import { useSceneStore } from '@/store/useSceneStore';
import { ToolDock } from './ToolDock';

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
  const setCommandPaletteOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setShortcutsModalOpen = useAppStore((s) => s.setShortcutsModalOpen);
  const setDashboardOpen = useAppStore((s) => s.setDashboardOpen);
  const setWelcomeModalOpen = useAppStore((s) => s.setWelcomeModalOpen);
  const startTour = useAppStore((s) => s.startTour);
  const setPreferencesModalOpen = useAppStore((s) => s.setPreferencesModalOpen);
  const showToast = useAppStore((s) => s.showToast);

  const collabPeersCount = useCollabStore((s) => s.peers.length);
  const collabRoomId = useCollabStore((s) => s.roomId);

  const boardName = useSceneStore((s) => s.document.name);
  const activePageId = useSceneStore((s) => s.document.activePageId);
  const setBoardName = useSceneStore((s) => s.setBoardName);
  const historyByPage = useSceneStore((s) => s.historyByPage);
  const undo = useSceneStore((s) => s.undo);
  const redo = useSceneStore((s) => s.redo);
  const loadDocument = useSceneStore((s) => s.loadDocument);

  const importInputRef = useRef<HTMLInputElement>(null);
  const svgInputRef = useRef<HTMLInputElement>(null);
  const pageHistory = historyByPage[activePageId];
  const undoAvailable = canUndo(pageHistory);
  const redoAvailable = canRedo(pageHistory);

  if (presentationMode || embedMode) return null;

  return (
    <>
      <header className="pointer-events-none fixed top-2.5 right-2.5 left-2.5 z-30 flex items-center justify-between gap-2 sm:top-4 sm:right-4 sm:left-4 sm:gap-4">
        {/* Top-Left Island: Brand Menu, Board Title, Undo / Redo */}
        <div className="sf-panel pointer-events-auto flex h-10 shrink-0 items-center gap-1 rounded-2xl px-1.5 sm:h-11 sm:gap-1.5 sm:px-2">
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                aria-label="Sketchy File Menu"
                data-testid="file-menu-trigger"
                className="sf-btn flex h-8 items-center gap-1.5 rounded-xl px-1.5 hover:bg-[var(--sf-surface-muted)] sm:px-2"
              >
                <span className="hidden sm:inline-flex">
                  <Logo />
                </span>
                <span className="inline-flex sm:hidden">
                  <Logo compact size={24} />
                </span>
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="start"
                sideOffset={8}
                className="sf-panel z-50 min-w-[224px] rounded-xl p-1.5 text-xs"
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
                  Import SVG Vector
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
                    const currentDoc = useSceneStore.getState().document;
                    downloadTextFile(
                      `${currentDoc.name.toLowerCase().replace(/\s+/g, '-')}.sketchy.json`,
                      serializeDocument(currentDoc),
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
                    const currentDoc = useSceneStore.getState().document;
                    downloadTextFile(
                      `${currentDoc.name.toLowerCase().replace(/\s+/g, '-')}.excalidraw`,
                      exportToExcalidrawJson(currentDoc),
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

          <div className="hidden h-4 w-px bg-[var(--sf-border)] sm:block" />

          <input
            type="text"
            aria-label="Board title"
            value={boardName}
            readOnly={readOnlyView}
            onChange={(e) => setBoardName(e.target.value)}
            className="hidden w-28 rounded-lg bg-transparent px-2 py-1 text-xs font-semibold text-[var(--sf-text)] outline-none focus:bg-[var(--sf-surface-muted)] sm:block sm:w-40"
          />

          <div className="h-4 w-px bg-[var(--sf-border)]" />

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              onClick={undo}
              disabled={!undoAvailable}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              data-testid="undo-btn"
              className="sf-btn flex h-8 w-8 items-center justify-center rounded-xl text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] disabled:opacity-35"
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
              className="sf-btn flex h-8 w-8 items-center justify-center rounded-xl text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] disabled:opacity-35"
            >
              <Redo2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Top-Right Island: High-Frequency Actions, More Popover, GitHub Star & Share */}
        <div className="sf-panel pointer-events-auto flex h-10 shrink-0 items-center gap-0.5 rounded-2xl px-1.5 sm:h-11 sm:gap-1 sm:px-2">
          <button
            type="button"
            onClick={toggleCommentsPanel}
            aria-pressed={showCommentsPanel}
            title="Comments & @mentions"
            aria-label="Comments"
            data-testid="toggle-comments-panel"
            className={`sf-btn hidden h-8 w-8 items-center justify-center rounded-xl sm:flex ${
              showCommentsPanel
                ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                : 'text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)] hover:text-[var(--sf-text)]'
            }`}
          >
            <MessageCircle className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setExportModalOpen(true)}
            title="Export PNG, SVG, PDF, Markdown"
            aria-label="Export"
            data-testid="open-export-btn"
            className="sf-btn hidden h-8 w-8 items-center justify-center rounded-xl text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] sm:flex"
          >
            <Download className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setPresentationMode(true)}
            title="Present Slides"
            aria-label="Present"
            data-testid="start-present-btn"
            className="sf-btn hidden h-8 w-8 items-center justify-center rounded-xl text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)] sm:flex"
          >
            <Play className="h-4 w-4" />
          </button>

          <div className="mx-0.5 hidden h-4 w-px bg-[var(--sf-border)] sm:block" />

          <button
            type="button"
            onClick={() => setCommandPaletteOpen(true)}
            title="Command Palette (Ctrl/Cmd+K)"
            aria-label="Open Command Palette"
            data-testid="command-palette-btn"
            className="sf-btn hidden h-8 items-center gap-1 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-muted)]/60 px-2.5 text-[11px] font-medium text-[var(--sf-text-muted)] hover:text-[var(--sf-text)] sm:inline-flex"
          >
            <span>⌘K</span>
          </button>

          {/* Collapsed Secondary Panels & Workspace Utilities */}
          <DropdownMenu.Root>
            <DropdownMenu.Trigger asChild>
              <button
                type="button"
                data-testid="more-menu-trigger"
                aria-label="More panels and workspace utilities"
                title="More Panels, AI, Library & Settings"
                className="sf-btn flex h-8 w-8 items-center justify-center rounded-xl text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]"
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenu.Trigger>
            <DropdownMenu.Portal>
              <DropdownMenu.Content
                align="end"
                sideOffset={8}
                className="sf-panel z-50 min-w-[232px] rounded-xl p-1.5 text-xs"
              >
                <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-[var(--sf-text-muted)] uppercase">
                  Studio Panels
                </div>
                <DropdownMenu.Item
                  data-testid="toggle-library-panel"
                  onSelect={toggleLibraryPanel}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)] ${
                    showLibraryPanel ? 'bg-[var(--sf-accent-soft)] font-semibold text-[var(--sf-accent)]' : ''
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Shapes className="h-3.5 w-3.5" /> Shape &amp; Icon Library
                  </span>
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="toggle-code-panel"
                  onSelect={toggleCodePanel}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)] ${
                    showCodePanel ? 'bg-[var(--sf-accent-soft)] font-semibold text-[var(--sf-accent)]' : ''
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Code2 className="h-3.5 w-3.5" /> Diagram as Code
                  </span>
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="toggle-ai-panel"
                  onSelect={toggleAIPanel}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)] ${
                    showAIPanel ? 'bg-[var(--sf-accent-soft)] font-semibold text-[var(--sf-accent)]' : ''
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Wand2 className="h-3.5 w-3.5 text-indigo-500" /> Magic AI Assistant
                  </span>
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="toggle-layers-panel"
                  onSelect={toggleLayersPanel}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)] ${
                    showLayersPanel ? 'bg-[var(--sf-accent-soft)] font-semibold text-[var(--sf-accent)]' : ''
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Layers className="h-3.5 w-3.5" /> Layers
                  </span>
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="toggle-history-panel"
                  onSelect={toggleHistoryPanel}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)] ${
                    showHistoryPanel ? 'bg-[var(--sf-accent-soft)] font-semibold text-[var(--sf-accent)]' : ''
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <History className="h-3.5 w-3.5" /> Undo History
                  </span>
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="toggle-snapshots-panel"
                  onSelect={toggleSnapshotsPanel}
                  className={`flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)] ${
                    showSnapshotsPanel ? 'bg-[var(--sf-accent-soft)] font-semibold text-[var(--sf-accent)]' : ''
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <BookmarkCheck className="h-3.5 w-3.5" /> Version Snapshots
                  </span>
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="toggle-style-panel"
                  onSelect={toggleStylePanel}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <span className="flex items-center gap-2">
                    <SlidersHorizontal className="h-3.5 w-3.5" />
                    {showStylePanel ? 'Hide Inspector' : 'Show Inspector'}
                  </span>
                </DropdownMenu.Item>

                <DropdownMenu.Separator className="my-1 h-px bg-[var(--sf-border)]" />
                <div className="px-2.5 py-1 text-[10px] font-semibold tracking-wider text-[var(--sf-text-muted)] uppercase">
                  Workspace
                </div>

                <DropdownMenu.Item
                  data-testid="open-dashboard-btn"
                  onSelect={() => setDashboardOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <LayoutGrid className="h-3.5 w-3.5" /> Boards Dashboard
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="open-templates-btn"
                  onSelect={() => setWelcomeModalOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <LayoutTemplate className="h-3.5 w-3.5" /> Templates Gallery
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="open-preferences-btn"
                  onSelect={() => setPreferencesModalOpen(true)}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  <Settings2 className="h-3.5 w-3.5" /> Preferences, i18n &amp; Plugins
                </DropdownMenu.Item>
                <DropdownMenu.Item
                  data-testid="theme-toggle-btn"
                  onSelect={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
                  className="flex cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 outline-none hover:bg-[var(--sf-surface-muted)]"
                >
                  {resolvedTheme === 'dark' ? (
                    <Sun className="h-3.5 w-3.5 text-amber-400" />
                  ) : (
                    <Moon className="h-3.5 w-3.5" />
                  )}
                  Switch to {resolvedTheme === 'dark' ? 'Light' : 'Dark'} Theme
                </DropdownMenu.Item>
              </DropdownMenu.Content>
            </DropdownMenu.Portal>
          </DropdownMenu.Root>

          <a
            href="https://github.com/iamisharyan/sketchy"
            target="_blank"
            rel="noopener noreferrer"
            title="Star Sketchy on GitHub"
            aria-label="Star on GitHub"
            data-testid="top-github-star-btn"
            className="sf-btn flex h-8 items-center gap-1.5 rounded-xl border border-amber-400/40 bg-amber-50/80 px-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-400/25 dark:bg-amber-500/15 dark:text-amber-300 dark:hover:bg-amber-500/25 sm:px-2.5"
          >
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
            <span className="hidden md:inline">Star</span>
            <Github className="hidden h-3.5 w-3.5 sm:block" />
          </a>

          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            title="Collaborate & Share"
            aria-label="Share"
            data-testid="open-share-btn"
            className={`sf-btn relative flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold shadow-xs sm:px-3 ${
              collabRoomId
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'bg-indigo-600 text-white hover:bg-indigo-500'
            }`}
          >
            <Share2 className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Share</span>
            {collabRoomId && (
              <span className="rounded-full bg-white/20 px-1.5 text-[10px]">
                {collabPeersCount + 1}
              </span>
            )}
          </button>
        </div>
      </header>

      <ToolDock />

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
