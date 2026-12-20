import React, { useEffect } from 'react';
import type { SketchForgePlugin } from '@/types/plugin';
import type { SketchForgeDocument } from '@/types/scene';
import type { LanguageCode } from '@/i18n/locales';
import { getLanguageDir } from '@/i18n';
import { WhiteboardCanvas } from '@/components/canvas/WhiteboardCanvas';
import { CommandPalette } from '@/components/modals/CommandPalette';
import { ExportModal } from '@/components/modals/ExportModal';
import { StylePanel } from '@/components/panels/StylePanel';
import { MainToolbar } from '@/components/toolbar/MainToolbar';
import { PageTabs } from '@/components/toolbar/PageTabs';
import { ZoomControls } from '@/components/toolbar/ZoomControls';
import { registerBuiltinPlugins } from '@/plugins/builtinPlugins';
import { pluginRegistry } from '@/plugins/PluginRegistry';
import { useAppStore, type ThemeMode } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export interface SketchForgeProps {
  /** Initial scene document loaded when mounted. */
  initialData?: SketchForgeDocument;
  /** Callback invoked whenever the scene document mutates. */
  onChange?: (doc: SketchForgeDocument) => void;
  /** Enables read-only viewer mode without editing tools or inspectors. */
  viewModeEnabled?: boolean;
  /** Light, dark, or system theme override. */
  theme?: ThemeMode;
  /** UI language (supports RTL for 'ar'). */
  language?: LanguageCode;
  /** Custom SketchForge plugins to register for this board instance. */
  plugins?: SketchForgePlugin[];
  /** Optional container CSS class. */
  className?: string;
}

export const SketchForge: React.FC<SketchForgeProps> = ({
  initialData,
  onChange,
  viewModeEnabled = false,
  theme = 'light',
  language = 'en',
  plugins,
  className = '',
}) => {
  useEffect(() => {
    registerBuiltinPlugins();
    if (plugins) {
      for (const p of plugins) {
        pluginRegistry.register(p, true);
      }
    }
  }, [plugins]);

  useEffect(() => {
    if (initialData) {
      useSceneStore.getState().loadDocument(initialData);
    }
  }, [initialData]);

  useEffect(() => {
    const store = useAppStore.getState();
    store.setReadOnlyView(viewModeEnabled);
    store.setTheme(theme);
    store.setLanguage(language);
    document.documentElement.lang = language;
    document.documentElement.dir = getLanguageDir(language);
  }, [viewModeEnabled, theme, language]);

  useEffect(() => {
    if (!onChange) return;
    let prevDoc = useSceneStore.getState().document;
    return useSceneStore.subscribe((state) => {
      if (state.document !== prevDoc) {
        prevDoc = state.document;
        onChange(state.document);
      }
    });
  }, [onChange]);

  return (
    <div
      data-testid="sketchforge-embed-root"
      className={`relative h-full min-h-[480px] w-full overflow-hidden bg-[var(--sf-bg)] text-[var(--sf-text)] ${className}`}
    >
      <WhiteboardCanvas />
      {!viewModeEnabled && <MainToolbar />}
      {!viewModeEnabled && <StylePanel />}
      <PageTabs />
      <ZoomControls />
      <CommandPalette />
      <ExportModal />
    </div>
  );
};
