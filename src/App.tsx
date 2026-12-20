import React, { useEffect } from 'react';
import { WhiteboardCanvas } from '@/components/canvas/WhiteboardCanvas';
import { AISettingsModal } from '@/components/modals/AISettingsModal';
import { CommandPalette } from '@/components/modals/CommandPalette';
import { ImageEditModal, PdfImportModal } from '@/components/modals/ImageEditModal';
import { EmbedModal, MathCodeModal } from '@/components/modals/MathCodeModal';
import { ShortcutsModal } from '@/components/modals/ShortcutsModal';
import { AIPanel } from '@/components/panels/AIPanel';
import { CodeDiagramPanel } from '@/components/panels/CodeDiagramPanel';
import { HistoryPanel } from '@/components/panels/HistoryPanel';
import { LayersPanel } from '@/components/panels/LayersPanel';
import { LibraryPanel } from '@/components/panels/LibraryPanel';
import { StylePanel } from '@/components/panels/StylePanel';
import { MainToolbar } from '@/components/toolbar/MainToolbar';
import { PageTabs } from '@/components/toolbar/PageTabs';
import { ZoomControls } from '@/components/toolbar/ZoomControls';
import { migrateDocument } from '@/core/serialization/migrate';
import { listBoardMetas, loadBoardFromDb, readCrashRecoverySnapshot } from '@/persistence/indexedDb';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export const App: React.FC = () => {
  const theme = useAppStore((s) => s.theme);
  const setResolvedTheme = useAppStore((s) => s.setResolvedTheme);
  const highContrast = useAppStore((s) => s.highContrast);
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const toastMessage = useAppStore((s) => s.toastMessage);
  const showToast = useAppStore((s) => s.showToast);

  // Sync theme & accessibility classes on root
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const resolved = theme === 'system' ? (mq.matches ? 'dark' : 'light') : theme;
      setResolvedTheme(resolved);
      document.documentElement.classList.toggle('dark', resolved === 'dark');
      document.documentElement.classList.toggle('high-contrast', highContrast);
      document.documentElement.classList.toggle('reduced-motion', reducedMotion);
    };
    apply();
    mq.addEventListener('change', apply);
    return () => mq.removeEventListener('change', apply);
  }, [theme, highContrast, reducedMotion, setResolvedTheme]);

  // Restore last board or crash recovery snapshot from IndexedDB on load
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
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
      <StylePanel />
      <LayersPanel />
      <HistoryPanel />
      <LibraryPanel />
      <CodeDiagramPanel />
      <AIPanel />
      <PageTabs />
      <ZoomControls />
      <CommandPalette />
      <ShortcutsModal />
      <AISettingsModal />
      <ImageEditModal />
      <PdfImportModal />
      <MathCodeModal />
      <EmbedModal />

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
