import { create } from 'zustand';
import type { EraserMode, SelectionMode, ToolType } from '@/types/tools';
import type { LanguageCode } from '@/i18n/locales';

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
  showLibraryPanel: boolean;
  showCodePanel: boolean;
  showAIPanel: boolean;
  showCommentsPanel: boolean;
  showSnapshotsPanel: boolean;
  commandPaletteOpen: boolean;
  shortcutsModalOpen: boolean;
  exportModalOpen: boolean;
  shareModalOpen: boolean;
  aiSettingsModalOpen: boolean;
  presentationMode: boolean;
  spotlightActive: boolean;
  readOnlyView: boolean;
  embedMode: boolean;
  imageEditElementId: string | null;
  mathCodeEditElementId: string | null;
  pdfImportOpen: boolean;
  embedModalOpen: boolean;
  selectedTableCell: { elementId: string; row: number; col: number; endRow?: number; endCol?: number } | null;
  editingTableCell: { elementId: string; row: number; col: number } | null;
  highContrast: boolean;
  reducedMotion: boolean;
  colorBlindPalette: boolean;
  language: LanguageCode;
  dashboardOpen: boolean;
  welcomeModalOpen: boolean;
  tourActive: boolean;
  tourStep: number;
  preferencesModalOpen: boolean;
  aboutModalOpen: boolean;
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
  toggleLibraryPanel: () => void;
  toggleCodePanel: () => void;
  toggleAIPanel: () => void;
  toggleCommentsPanel: () => void;
  toggleSnapshotsPanel: () => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setShortcutsModalOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;
  setShareModalOpen: (open: boolean) => void;
  setAiSettingsModalOpen: (open: boolean) => void;
  setPresentationMode: (active: boolean) => void;
  setSpotlightActive: (active: boolean) => void;
  setReadOnlyView: (readOnly: boolean) => void;
  setEmbedMode: (embed: boolean) => void;
  setImageEditElementId: (id: string | null) => void;
  setMathCodeEditElementId: (id: string | null) => void;
  setPdfImportOpen: (open: boolean) => void;
  setEmbedModalOpen: (open: boolean) => void;
  setSelectedTableCell: (cell: { elementId: string; row: number; col: number; endRow?: number; endCol?: number } | null) => void;
  setEditingTableCell: (cell: { elementId: string; row: number; col: number } | null) => void;
  setHighContrast: (enabled: boolean) => void;
  setReducedMotion: (enabled: boolean) => void;
  setColorBlindPalette: (enabled: boolean) => void;
  setLanguage: (language: LanguageCode) => void;
  setDashboardOpen: (open: boolean) => void;
  setWelcomeModalOpen: (open: boolean) => void;
  startTour: () => void;
  setTourStep: (step: number) => void;
  endTour: () => void;
  setPreferencesModalOpen: (open: boolean) => void;
  setAboutModalOpen: (open: boolean) => void;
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
  showLibraryPanel: false,
  showCodePanel: false,
  showAIPanel: false,
  showCommentsPanel: false,
  showSnapshotsPanel: false,
  commandPaletteOpen: false,
  shortcutsModalOpen: false,
  exportModalOpen: false,
  shareModalOpen: false,
  aiSettingsModalOpen: false,
  presentationMode: false,
  spotlightActive: false,
  readOnlyView: false,
  embedMode: false,
  imageEditElementId: null,
  mathCodeEditElementId: null,
  pdfImportOpen: false,
  embedModalOpen: false,
  selectedTableCell: null,
  editingTableCell: null,
  highContrast: false,
  reducedMotion: false,
  colorBlindPalette: false,
  language: 'en',
  dashboardOpen: false,
  welcomeModalOpen: false,
  tourActive: false,
  tourStep: 0,
  preferencesModalOpen: false,
  aboutModalOpen: false,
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
  toggleLayersPanel: () =>
    set((s) => ({
      showLayersPanel: !s.showLayersPanel,
      showHistoryPanel: false,
      showLibraryPanel: false,
      showCodePanel: false,
      showAIPanel: false,
      showCommentsPanel: false,
      showSnapshotsPanel: false,
    })),
  toggleHistoryPanel: () =>
    set((s) => ({
      showHistoryPanel: !s.showHistoryPanel,
      showLayersPanel: false,
      showLibraryPanel: false,
      showCodePanel: false,
      showAIPanel: false,
      showCommentsPanel: false,
      showSnapshotsPanel: false,
    })),
  toggleLibraryPanel: () =>
    set((s) => ({
      showLibraryPanel: !s.showLibraryPanel,
      showLayersPanel: false,
      showHistoryPanel: false,
      showCodePanel: false,
      showAIPanel: false,
      showCommentsPanel: false,
      showSnapshotsPanel: false,
    })),
  toggleCodePanel: () =>
    set((s) => ({
      showCodePanel: !s.showCodePanel,
      showLayersPanel: false,
      showHistoryPanel: false,
      showLibraryPanel: false,
      showAIPanel: false,
      showCommentsPanel: false,
      showSnapshotsPanel: false,
    })),
  toggleAIPanel: () =>
    set((s) => ({
      showAIPanel: !s.showAIPanel,
      showLayersPanel: false,
      showHistoryPanel: false,
      showLibraryPanel: false,
      showCodePanel: false,
      showCommentsPanel: false,
      showSnapshotsPanel: false,
    })),
  toggleCommentsPanel: () =>
    set((s) => ({
      showCommentsPanel: !s.showCommentsPanel,
      showLayersPanel: false,
      showHistoryPanel: false,
      showLibraryPanel: false,
      showCodePanel: false,
      showAIPanel: false,
      showSnapshotsPanel: false,
    })),
  toggleSnapshotsPanel: () =>
    set((s) => ({
      showSnapshotsPanel: !s.showSnapshotsPanel,
      showLayersPanel: false,
      showHistoryPanel: false,
      showLibraryPanel: false,
      showCodePanel: false,
      showAIPanel: false,
      showCommentsPanel: false,
    })),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),
  setShortcutsModalOpen: (shortcutsModalOpen) => set({ shortcutsModalOpen }),
  setExportModalOpen: (exportModalOpen) => set({ exportModalOpen }),
  setShareModalOpen: (shareModalOpen) => set({ shareModalOpen }),
  setAiSettingsModalOpen: (aiSettingsModalOpen) => set({ aiSettingsModalOpen }),
  setPresentationMode: (presentationMode) => set({ presentationMode }),
  setSpotlightActive: (spotlightActive) => set({ spotlightActive }),
  setReadOnlyView: (readOnlyView) => set({ readOnlyView }),
  setEmbedMode: (embedMode) => set({ embedMode }),
  setImageEditElementId: (imageEditElementId) => set({ imageEditElementId }),
  setMathCodeEditElementId: (mathCodeEditElementId) => set({ mathCodeEditElementId }),
  setPdfImportOpen: (pdfImportOpen) => set({ pdfImportOpen }),
  setEmbedModalOpen: (embedModalOpen) => set({ embedModalOpen }),
  setSelectedTableCell: (selectedTableCell) => set({ selectedTableCell }),
  setEditingTableCell: (editingTableCell) => set({ editingTableCell }),
  setHighContrast: (highContrast) => set({ highContrast }),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setColorBlindPalette: (colorBlindPalette) => set({ colorBlindPalette }),
  setLanguage: (language) => set({ language }),
  setDashboardOpen: (dashboardOpen) => set({ dashboardOpen }),
  setWelcomeModalOpen: (welcomeModalOpen) => set({ welcomeModalOpen }),
  startTour: () => set({ tourActive: true, tourStep: 0, welcomeModalOpen: false }),
  setTourStep: (tourStep) => set({ tourStep }),
  endTour: () => set({ tourActive: false, tourStep: 0 }),
  setPreferencesModalOpen: (preferencesModalOpen) => set({ preferencesModalOpen }),
  setAboutModalOpen: (aboutModalOpen) => set({ aboutModalOpen }),
  showToast: (toastMessage) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toastMessage });
    toastTimer = setTimeout(() => set({ toastMessage: null }), 2600);
  },
}));
