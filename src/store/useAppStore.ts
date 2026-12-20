import { create } from 'zustand';
import type { EraserMode, SelectionMode, ToolType } from '@/types/tools';

export type ThemeMode = 'light' | 'dark' | 'system';

interface AppState {
  activeTool: ToolType;
  toolLocked: boolean;
  selectionMode: SelectionMode;
  eraserMode: EraserMode;
  theme: ThemeMode;
  resolvedTheme: 'light' | 'dark';
  showRulers: boolean;
  showMinimap: boolean;
  showStylePanel: boolean;
  showLayersPanel: boolean;
  showHistoryPanel: boolean;
  commandPaletteOpen: boolean;
  shortcutsModalOpen: boolean;
  exportModalOpen: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  colorBlindPalette: boolean;
  toastMessage: string | null;

  setActiveTool: (tool: ToolType) => void;
  setToolLocked: (locked: boolean) => void;
  setSelectionMode: (mode: SelectionMode) => void;
  setEraserMode: (mode: EraserMode) => void;
  setTheme: (theme: ThemeMode) => void;
  setResolvedTheme: (resolved: 'light' | 'dark') => void;
  toggleRulers: () => void;
  toggleMinimap: () => void;
  toggleStylePanel: () => void;
  toggleLayersPanel: () => void;
  toggleHistoryPanel: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;
  setHighContrast: (enabled: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  setColorBlindPalette: (enabled: boolean) => void;
  showToast: (message: string) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useAppStore = create<AppState>((set) => ({
  activeTool: 'select',
  toolLocked: false,
  selectionMode: 'marquee',
  eraserMode: 'object',
  theme: 'light',
  resolvedTheme: 'light',
  showRulers: true,
  showMinimap: true,
  showStylePanel: true,
  showLayersPanel: false,
  showHistoryPanel: false,
  commandPaletteOpen: false,
  shortcutsModalOpen: false,
  exportModalOpen: false,
  highContrast: false,
  reducedMotion: false,
  colorBlindPalette: false,
  toastMessage: null,

  setActiveTool: (activeTool) => set({ activeTool }),
  setToolLocked: (toolLocked) => set({ toolLocked }),
  setSelectionMode: (selectionMode) => set({ selectionMode }),
  setEraserMode: (eraserMode) => set({ eraserMode }),
  setTheme: (theme) => set({ theme }),
  setResolvedTheme: (resolvedTheme) => set({ resolvedTheme }),
  toggleRulers: () => set((s) => ({ showRulers: !s.showRulers })),
  toggleMinimap: () => set((s) => ({ showMinimap: !s.showMinimap })),
  toggleStylePanel: () => set((s) => ({ showStylePanel: !s.showStylePanel })),
  toggleLayersPanel: () => set((s) => ({ showLayersPanel: !s.showLayersPanel })),
  toggleHistoryPanel: () => set((s) => ({ showHistoryPanel: !s.showHistoryPanel })),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setShortcutsModalOpen: (shortcutsModalOpen) => set({ shortcutsModalOpen }),
  setExportModalOpen: (exportModalOpen) => set({ exportModalOpen }),
  setHighContrast: (highContrast) => set({ highContrast }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setColorBlindPalette: (colorBlindPalette) => set({ colorBlindPalette }),
  showToast: (toastMessage) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage });
    toastTimer = setTimeout(() => set({ toastMessage: null }), 2600);
  },
}));
