import React, { useEffect } from 'react';
import type { CollabRole } from '@/types/collab';
import { decompressTokenToDocument } from '@/collab/crypto';
import { WhiteboardCanvas } from '@/components/canvas/WhiteboardCanvas';
import { BoardsDashboard } from '@/components/dashboard/BoardsDashboard';
import { AISettingsModal } from '@/components/modals/AISettingsModal';
import { AboutDeveloperModal } from '@/components/modals/AboutDeveloperModal';
import { CommandPalette } from '@/components/modals/CommandPalette';
import { ExportModal } from '@/components/modals/ExportModal';
import { ImageEditModal, PdfImportModal } from '@/components/modals/ImageEditModal';
import { EmbedModal, MathCodeModal } from '@/components/modals/MathCodeModal';
import { PreferencesAndPluginsModal } from '@/components/modals/PreferencesAndPluginsModal';
import { ShareModal } from '@/components/modals/ShareModal';
import { ShortcutsModal } from '@/components/modals/ShortcutsModal';
import { WelcomeTemplatesModal } from '@/components/modals/WelcomeTemplatesModal';
import { OnboardingTour } from '@/components/onboarding/OnboardingTour';
import { AIPanel } from '@/components/panels/AIPanel';
import { CodeDiagramPanel } from '@/components/panels/CodeDiagramPanel';
import { CommentsPanel } from '@/components/panels/CommentsPanel';
import { HistoryPanel } from '@/components/panels/HistoryPanel';
import { LayersPanel } from '@/components/panels/LayersPanel';
import { LibraryPanel } from '@/components/panels/LibraryPanel';
import { StylePanel } from '@/components/panels/StylePanel';
import { VersionHistoryPanel } from '@/components/panels/VersionHistoryPanel';
import { PresentationOverlay } from '@/components/presentation/PresentationOverlay';
import { MainToolbar } from '@/components/toolbar/MainToolbar';
import { PageTabs } from '@/components/toolbar/PageTabs';
import { ZoomControls } from '@/components/toolbar/ZoomControls';
import { migrateDocument } from '@/core/serialization/migrate';
import { getLanguageDir } from '@/i18n';
import type { LanguageCode } from '@/i18n/locales';
import { registerBuiltinPlugins } from '@/plugins/builtinPlugins';
import {
  listBoardMetas,
  loadBoardFromDb,
  loadPreference,
  readCrashRecoverySnapshot,
} from '@/persistence/indexedDb';
import { useAppStore, type ThemeMode } from '@/store/useAppStore';
import { useCollabStore } from '@/store/useCollabStore';
import { useSceneStore } from '@/store/useSceneStore';

export const App: React.FC = () => {
  const theme = useAppStore((s) => s.theme);
  const setResolvedTheme = useAppStore((s) => s.setResolvedTheme);
  const highContrast = useAppStore((s) => s.highContrast);
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const language = useAppStore((s) => s.language);
  const toastMessage = useAppStore((s) => s.toastMessage);
  const showToast = useAppStore((s) => s.showToast);
  const presentationMode = useAppStore((s) => s.presentationMode);
  const embedMode = useAppStore((s) => s.embedMode);
  const readOnlyView = useAppStore((s) => s.readOnlyView);

  // Sync theme, accessibility & i18n RTL classes on root
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme;
      setResolvedTheme(resolved);
      document.documentElement.classList.toggle('dark', resolved === 'dark');
      document.documentElement.classList.toggle('high-contrast', highContrast);
      document.documentElement.classList.toggle('reduced-motion', reducedMotion);
      document.documentElement.lang = language;
      document.documentElement.dir = getLanguageDir(language);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme, highContrast, reducedMotion, language, setResolvedTheme]);

  // Register built-in plugins and load UI preferences on mount
  useEffect(() => {
    registerBuiltinPlugins();
    void (async () => {
      const prefs = await loadPreference<{
        theme?: ThemeMode;
        language?: LanguageCode;
        highContrast?: boolean;
        reducedMotion?: boolean;
        colorBlindPalette?: boolean;
      }>('ui-prefs');
      if (!prefs) return;
      const store = useAppStore.getState();
      if (prefs.theme) store.setTheme(prefs.theme);
      if (prefs.language) store.setLanguage(prefs.language);
      if (typeof prefs.highContrast === 'boolean') store.setHighContrast(prefs.highContrast);
      if (typeof prefs.reducedMotion === 'boolean') store.setReducedMotion(prefs.reducedMotion);
      if (typeof prefs.colorBlindPalette === 'boolean') {
        store.setColorBlindPalette(prefs.colorBlindPalette);
      }
    })();
  }, []);

  // Handle URL-based read-only snapshots, embed mode, or collab room links; else restore local IndexedDB board
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const hash = window.location.hash.replace(/^#/, '');
        const hashParams = new URLSearchParams(hash);

        if (params.get('view') === 'readonly') {
          useAppStore.getState().setReadOnlyView(true);
        }
        if (params.get('embed') === '1') {
          useAppStore.getState().setEmbedMode(true);
          useAppStore.getState().setReadOnlyView(true);
        }

        const sceneToken = hashParams.get('scene');
        if (sceneToken) {
          const sharedDoc = decompressTokenToDocument(sceneToken);
          useSceneStore.getState().loadDocument(sharedDoc);
          showToast('Loaded shared read-only board');
          return;
        }

        const roomId = params.get('room');
        if (roomId) {
          const role = (params.get('role') as CollabRole) || 'editor';
          const defaultWs =
            window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
              ? `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`
              : 'ws://127.0.0.1:1234';
          const wsUrl = params.get('ws') || defaultWs;
          const e2eeKey = hashParams.get('key') || undefined;
          let pw: string | undefined;
          if (params.get('pwProtected') === '1') {
            pw = window.prompt('Enter room password:') || undefined;
          }
          await useCollabStore.getState().startRoom({
            roomId,
            role,
            serverUrl: wsUrl,
            e2eeKey,
            password: pw,
          });
          showToast(`Joined room ${roomId} as ${role}`);
          return;
        }

        const recovery = await readCrashRecoverySnapshot();
        if (cancelled) return;
        if (recovery?.document) {
          const doc = migrateDocument(recovery.document);
          useSceneStore.getState().loadDocument(doc);
          if (recovery.dirty) {
            showToast('Recovered unsaved work from local backup');
          }
          return;
        }
        const metas = await listBoardMetas();
        if (cancelled || metas.length === 0) return;
        const latest = await loadBoardFromDb(metas[0].id);
        if (cancelled || !latest) return;
        useSceneStore.getState().loadDocument(migrateDocument(latest));
      } catch {
        // Ignore IndexedDB unavailability in restricted contexts
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showToast]);

  return (
    <main className="relative h-screen w-screen overflow-hidden bg-[var(--sf-bg)] text-[var(--sf-text)]">
      <WhiteboardCanvas />
      <MainToolbar />
      {!presentationMode && !embedMode && !readOnlyView && <StylePanel />}
      {!presentationMode && !embedMode && (
        <>
          <LayersPanel />
          <HistoryPanel />
          <LibraryPanel />
          <CodeDiagramPanel />
          <AIPanel />
          <CommentsPanel />
          <VersionHistoryPanel />
          <PageTabs />
          <ZoomControls />
        </>
      )}
      <PresentationOverlay />
      {readOnlyView && !embedMode && !presentationMode && (
        <div className="sf-panel fixed top-4 left-1/2 z-30 flex -translate-x-1/2 items-center gap-3 rounded-full px-4 py-1.5 text-xs font-medium">
          <span>Read-Only Mode</span>
          <button
            type="button"
            onClick={() => useAppStore.getState().setExportModalOpen(true)}
            className="text-[var(--sf-accent)] hover:underline"
          >
            Export
          </button>
          <button
            type="button"
            onClick={() => useAppStore.getState().setPresentationMode(true)}
            className="text-[var(--sf-accent)] hover:underline"
          >
            Present
          </button>
        </div>
      )}
      <CommandPalette />
      <ShortcutsModal />
      <AISettingsModal />
      <ExportModal />
      <ShareModal />
      <ImageEditModal />
      <PdfImportModal />
      <MathCodeModal />
      <EmbedModal />
      <WelcomeTemplatesModal />
      <BoardsDashboard />
      <PreferencesAndPluginsModal />
      <AboutDeveloperModal />
      <OnboardingTour />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          data-testid="toast-banner"
          className="sf-panel pointer-events-none fixed bottom-16 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-1.5 text-xs font-medium shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </main>
  );
};

export default App;
