import React, { useEffect, useMemo, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Search } from 'lucide-react';
import { pluginRegistry } from '@/plugins/PluginRegistry';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export interface CommandAction {
  id: string;
  label: string;
  category: string;
  shortcut?: string;
  run: () => void;
}

interface CommandPaletteProps {
  extraCommands?: CommandAction[];
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({ extraCommands = [] }) => {
  const open = useAppStore((s) => s.commandPaletteOpen);
  const setOpen = useAppStore((s) => s.setCommandPaletteOpen);
  const setActiveTool = useAppStore((s) => s.setActiveTool);
  const setSelectionMode = useAppStore((s) => s.setSelectionMode);
  const toggleRulers = useAppStore((s) => s.toggleRulers);
  const toggleMinimap = useAppStore((s) => s.toggleMinimap);
  const toggleLayersPanel = useAppStore((s) => s.toggleLayersPanel);
  const toggleHistoryPanel = useAppStore((s) => s.toggleHistoryPanel);
  const toggleLibraryPanel = useAppStore((s) => s.toggleLibraryPanel);
  const toggleCodePanel = useAppStore((s) => s.toggleCodePanel);
  const toggleAIPanel = useAppStore((s) => s.toggleAIPanel);
  const toggleCommentsPanel = useAppStore((s) => s.toggleCommentsPanel);
  const toggleSnapshotsPanel = useAppStore((s) => s.toggleSnapshotsPanel);
  const setExportModalOpen = useAppStore((s) => s.setExportModalOpen);
  const setShareModalOpen = useAppStore((s) => s.setShareModalOpen);
  const setPresentationMode = useAppStore((s) => s.setPresentationMode);
  const setAiSettingsModalOpen = useAppStore((s) => s.setAiSettingsModalOpen);
  const setPdfImportOpen = useAppStore((s) => s.setPdfImportOpen);
  const setEmbedModalOpen = useAppStore((s) => s.setEmbedModalOpen);
  const setDashboardOpen = useAppStore((s) => s.setDashboardOpen);
  const setWelcomeModalOpen = useAppStore((s) => s.setWelcomeModalOpen);
  const startTour = useAppStore((s) => s.startTour);
  const setPreferencesModalOpen = useAppStore((s) => s.setPreferencesModalOpen);
  const setAboutModalOpen = useAppStore((s) => s.setAboutModalOpen);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const setTheme = useAppStore((s) => s.setTheme);
  const resolvedTheme = useAppStore((s) => s.resolvedTheme);

  const scene = useSceneStore();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  const commands = useMemo<CommandAction[]>(() => {
    const page = scene.getActivePage();
    const list: CommandAction[] = [
      { id: 'tool-select', label: 'Select Tool', category: 'Tools', shortcut: 'V', run: () => setActiveTool('select') },
      { id: 'tool-lasso', label: 'Lasso Selection Mode', category: 'Tools', run: () => { setSelectionMode('lasso'); setActiveTool('select'); } },
      { id: 'tool-marquee', label: 'Marquee Selection Mode', category: 'Tools', run: () => { setSelectionMode('marquee'); setActiveTool('select'); } },
      { id: 'tool-hand', label: 'Hand / Pan Tool', category: 'Tools', shortcut: 'H', run: () => setActiveTool('hand') },
      { id: 'tool-rect', label: 'Rectangle Tool', category: 'Tools', shortcut: 'R', run: () => setActiveTool('rectangle') },
      { id: 'tool-rrect', label: 'Rounded Rectangle Tool', category: 'Tools', shortcut: 'Shift+R', run: () => setActiveTool('rounded-rectangle') },
      { id: 'tool-ellipse', label: 'Ellipse Tool', category: 'Tools', shortcut: 'O', run: () => setActiveTool('ellipse') },
      { id: 'tool-diamond', label: 'Diamond Tool', category: 'Tools', shortcut: 'D', run: () => setActiveTool('diamond') },
      { id: 'tool-triangle', label: 'Triangle Tool', category: 'Tools', shortcut: 'Y', run: () => setActiveTool('triangle') },
      { id: 'tool-polygon', label: 'Polygon Tool', category: 'Tools', shortcut: 'G', run: () => setActiveTool('polygon') },
      { id: 'tool-star', label: 'Star Tool', category: 'Tools', shortcut: 'S', run: () => setActiveTool('star') },
      { id: 'tool-line', label: 'Line Tool', category: 'Tools', shortcut: 'L', run: () => setActiveTool('line') },
      { id: 'tool-polyline', label: 'Polyline Tool', category: 'Tools', run: () => setActiveTool('polyline') },
      { id: 'tool-arrow', label: 'Arrow Tool', category: 'Tools', shortcut: 'A', run: () => setActiveTool('arrow') },
      { id: 'tool-connector', label: 'Smart Connector Tool', category: 'Tools', shortcut: 'C', run: () => setActiveTool('connector') },
      { id: 'tool-pen', label: 'Pen / Freehand Tool', category: 'Tools', shortcut: 'P', run: () => setActiveTool('pen') },
      { id: 'tool-highlighter', label: 'Highlighter Tool', category: 'Tools', shortcut: 'M', run: () => setActiveTool('highlighter') },
      { id: 'tool-text', label: 'Text Tool', category: 'Tools', shortcut: 'T', run: () => setActiveTool('text') },
      { id: 'tool-eraser', label: 'Eraser Tool', category: 'Tools', shortcut: 'E', run: () => setActiveTool('eraser') },
      { id: 'tool-laser', label: 'Laser Pointer', category: 'Tools', shortcut: 'K', run: () => setActiveTool('laser') },
      { id: 'tool-frame', label: 'Frame / Section Tool', category: 'Tools', shortcut: 'F', run: () => setActiveTool('frame') },
      { id: 'edit-undo', label: 'Undo', category: 'Edit', shortcut: 'Ctrl+Z', run: () => scene.undo() },
      { id: 'edit-redo', label: 'Redo', category: 'Edit', shortcut: 'Ctrl+Y', run: () => scene.redo() },
      { id: 'edit-select-all', label: 'Select All Elements', category: 'Edit', shortcut: 'Ctrl+A', run: () => scene.selectAll() },
      { id: 'edit-duplicate', label: 'Duplicate Selection', category: 'Edit', shortcut: 'Ctrl+D', run: () => scene.duplicateSelected() },
      { id: 'edit-group', label: 'Group Selection', category: 'Edit', shortcut: 'Ctrl+G', run: () => scene.groupSelected() },
      { id: 'edit-ungroup', label: 'Ungroup Selection', category: 'Edit', shortcut: 'Ctrl+Shift+G', run: () => scene.ungroupSelected() },
      { id: 'align-left', label: 'Align Left', category: 'Arrange', run: () => scene.alignSelected('left') },
      { id: 'align-center', label: 'Align Center Horizontally', category: 'Arrange', run: () => scene.alignSelected('center-h') },
      { id: 'align-right', label: 'Align Right', category: 'Arrange', run: () => scene.alignSelected('right') },
      { id: 'view-fit', label: 'Zoom to Fit Scene', category: 'View', shortcut: 'Shift+1', run: () => scene.zoomToFit(window.innerWidth, window.innerHeight) },
      { id: 'view-selection', label: 'Zoom to Selection', category: 'View', shortcut: 'Shift+2', run: () => scene.zoomToSelection(window.innerWidth, window.innerHeight) },
      { id: 'view-100', label: 'Reset Zoom to 100%', category: 'View', shortcut: 'Ctrl+0', run: () => scene.setViewport({ ...page.viewport, zoom: 1 }, true) },
      { id: 'view-grid', label: 'Toggle Grid', category: 'View', run: () => scene.setPageGrid({ enabled: !page.grid.enabled }) },
      { id: 'view-snap', label: 'Toggle Snap to Grid', category: 'View', run: () => scene.setPageGrid({ snap: !page.grid.snap }) },
      { id: 'view-rulers', label: 'Toggle Rulers', category: 'View', run: () => toggleRulers() },
      { id: 'view-minimap', label: 'Toggle Minimap', category: 'View', run: () => toggleMinimap() },
      { id: 'view-layers', label: 'Toggle Layers Panel', category: 'Panels', run: () => toggleLayersPanel() },
      { id: 'view-history', label: 'Toggle Visual History Panel', category: 'Panels', run: () => toggleHistoryPanel() },
      { id: 'view-library', label: 'Toggle Shape & Icon Library (9,352 Icons)', category: 'Panels', run: () => toggleLibraryPanel() },
      { id: 'view-code', label: 'Toggle Diagram as Code (Mermaid / PlantUML)', category: 'Panels', run: () => toggleCodePanel() },
      { id: 'view-ai', label: 'Toggle AI Assistant Panel', category: 'AI', run: () => toggleAIPanel() },
      { id: 'ai-settings', label: 'AI Provider & API Key Settings (BYOK)', category: 'AI', run: () => setAiSettingsModalOpen(true) },
      { id: 'collab-share', label: 'Share & Live Collaboration', category: 'Collaborate', run: () => setShareModalOpen(true) },
      { id: 'collab-comments', label: 'Toggle Comments Panel', category: 'Collaborate', run: () => toggleCommentsPanel() },
      { id: 'collab-snapshots', label: 'Toggle Version Snapshots', category: 'Collaborate', run: () => toggleSnapshotsPanel() },
      { id: 'present-start', label: 'Start Presentation Mode', category: 'Present', run: () => setPresentationMode(true) },
      { id: 'export-modal', label: 'Export PNG / SVG / PDF / Markdown', category: 'Export', run: () => setExportModalOpen(true) },
      { id: 'tool-table', label: 'Insert Table', category: 'Diagramming', run: () => setActiveTool('table') },
      { id: 'tool-swimlane', label: 'Draw Swimlanes', category: 'Diagramming', run: () => setActiveTool('swimlane') },
      { id: 'tool-sticky', label: 'Sticky Note Tool', category: 'Diagramming', shortcut: 'N', run: () => setActiveTool('sticky-note') },
      { id: 'tool-callout', label: 'Callout Bubble Tool', category: 'Diagramming', run: () => setActiveTool('callout') },
      { id: 'tool-code', label: 'Insert Code Block', category: 'Diagramming', run: () => setActiveTool('code') },
      { id: 'tool-math', label: 'Insert LaTeX Math Block', category: 'Diagramming', run: () => setActiveTool('math') },
      { id: 'tool-embed', label: 'Embed Website / Video', category: 'Media', run: () => setEmbedModalOpen(true) },
      { id: 'import-pdf', label: 'Import PDF Pages', category: 'Media', run: () => setPdfImportOpen(true) },
      { id: 'page-add', label: 'Add New Page', category: 'Pages', run: () => scene.addPage() },
      { id: 'open-dashboard', label: 'Open Boards Dashboard', category: 'Workspace', run: () => setDashboardOpen(true) },
      { id: 'open-templates', label: 'Open Templates Gallery', category: 'Workspace', run: () => setWelcomeModalOpen(true) },
      { id: 'start-tour', label: 'Start Interactive Tour', category: 'Workspace', run: () => startTour() },
      { id: 'open-preferences', label: 'Preferences, Accessibility & Plugins', category: 'Workspace', run: () => setPreferencesModalOpen(true) },
      { id: 'open-about', label: 'About Developer (@iamisharyan)', category: 'Workspace', run: () => setAboutModalOpen(true) },
      { id: 'lang-ar', label: 'Switch Language to Arabic (RTL)', category: 'Language', run: () => setLanguage('ar') },
      { id: 'lang-en', label: 'Switch Language to English', category: 'Language', run: () => setLanguage('en') },
      { id: 'theme-toggle', label: `Switch to ${resolvedTheme === 'dark' ? 'Light' : 'Dark'} Theme`, category: 'Appearance', run: () => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark') },
      ...pluginRegistry.getTools().map((tool) => ({
        id: `plugin-${tool.id}`,
        label: tool.label,
        category: 'Plugins',
        shortcut: tool.shortcut,
        run: () =>
          tool.onActivate({
            addElements: scene.addElements,
            activePage: scene.getActivePage(),
          }),
      })),
      ...extraCommands,
    ];
    return list;
  }, [
    extraCommands,
    resolvedTheme,
    scene,
    setActiveTool,
    setSelectionMode,
    setTheme,
    toggleHistoryPanel,
    toggleLayersPanel,
    toggleLibraryPanel,
    toggleCodePanel,
    toggleAIPanel,
    toggleCommentsPanel,
    toggleSnapshotsPanel,
    setExportModalOpen,
    setShareModalOpen,
    setPresentationMode,
    setAiSettingsModalOpen,
    setPdfImportOpen,
    setEmbedModalOpen,
    setDashboardOpen,
    setWelcomeModalOpen,
    startTour,
    setPreferencesModalOpen,
    setAboutModalOpen,
    setLanguage,
    toggleMinimap,
    toggleRulers,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (cmd) =>
        cmd.label.toLowerCase().includes(q) ||
        cmd.category.toLowerCase().includes(q),
    );
  }, [commands, query]);

  useEffect(() => {
    setSelectedIndex(0);
  }, [query, open]);

  const execute = (cmd: CommandAction | undefined) => {
    if (!cmd) return;
    setOpen(false);
    setQuery('');
    cmd.run();
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs" />
        <Dialog.Content
          data-testid="command-palette"
          aria-describedby={undefined}
          className="sf-panel fixed top-[15%] left-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 overflow-hidden rounded-2xl"
        >
          <Dialog.Title className="sr-only">Command Palette</Dialog.Title>
          <div className="flex items-center gap-2 border-b border-[var(--sf-border)] px-3.5 py-2.5">
            <Search className="h-4 w-4 text-[var(--sf-text-muted)]" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  setSelectedIndex((i) => Math.min(filtered.length - 1, i + 1));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  setSelectedIndex((i) => Math.max(0, i - 1));
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  execute(filtered[selectedIndex]);
                }
              }}
              placeholder="Type a command, tool, or action..."
              className="flex-1 bg-transparent text-sm text-[var(--sf-text)] outline-none placeholder:text-[var(--sf-text-muted)]"
            />
            <kbd className="rounded bg-[var(--sf-surface-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--sf-text-muted)]">
              ESC
            </kbd>
          </div>
          <div className="max-h-80 overflow-y-auto p-1.5">
            {filtered.length === 0 ? (
              <div className="py-8 text-center text-xs text-[var(--sf-text-muted)]">
                No matching commands
              </div>
            ) : (
              filtered.map((cmd, idx) => (
                <button
                  key={cmd.id}
                  type="button"
                  onClick={() => execute(cmd)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs ${
                    idx === selectedIndex
                      ? 'bg-[var(--sf-accent)] text-white'
                      : 'text-[var(--sf-text)] hover:bg-[var(--sf-surface-muted)]'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                        idx === selectedIndex
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--sf-surface-muted)] text-[var(--sf-text-muted)]'
                      }`}
                    >
                      {cmd.category}
                    </span>
                    <span className="font-medium">{cmd.label}</span>
                  </div>
                  {cmd.shortcut && (
                    <kbd
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] ${
                        idx === selectedIndex
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--sf-surface-muted)] text-[var(--sf-text-muted)]'
                      }`}
                    >
                      {cmd.shortcut}
                    </kbd>
                  )}
                </button>
              ))
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
