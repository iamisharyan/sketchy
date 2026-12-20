import React from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Compass, Sparkles, X } from 'lucide-react';
import { getTranslations } from '@/i18n';
import { useAppStore } from '@/store/useAppStore';

interface TourStepDef {
  title: string;
  body: string;
  shortcutHint: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const OnboardingTour: React.FC = () => {
  const tourActive = useAppStore((s) => s.tourActive);
  const tourStep = useAppStore((s) => s.tourStep);
  const setTourStep = useAppStore((s) => s.setTourStep);
  const endTour = useAppStore((s) => s.endTour);
  const language = useAppStore((s) => s.language);

  if (!tourActive) return null;

  const t = getTranslations(language);

  const steps: TourStepDef[] = [
    {
      title: '1. Hand-Drawn & Crisp Vector Tools',
      body: 'Draw rectangles, diamonds, sticky notes, frames, freehand pens, or smooth curves. Dial Roughness to 0 for crisp engineering diagrams or raise it for playful sketches.',
      shortcutHint: 'Press 1–9 for tools • Space+Drag to pan • Ctrl+Wheel to zoom',
      actionLabel: 'Select Rectangle Tool',
      onAction: () => useAppStore.getState().setActiveTool('rectangle'),
    },
    {
      title: '2. Smart Connectors, Mind Maps & Real Tables',
      body: 'Connect shapes with obstacle-avoiding elbow arrows, press Tab/Enter on a mind-map node to branch rapidly, or drop CSV-compatible tables & 9,300+ Lucide/Tabler icons.',
      shortcutHint: 'Press 7 for Connector • Open Shape & Icon Library on the top bar',
      actionLabel: 'Open Shape Library',
      onAction: () => useAppStore.getState().toggleLibraryPanel(),
    },
    {
      title: '3. Diagram-as-Code & Bring-Your-Own-Key AI',
      body: 'Convert Mermaid or PlantUML into editable native elements, render LaTeX math & Prism code blocks, or connect Gemini/OpenAI/Anthropic/Ollama keys kept strictly in your browser.',
      shortcutHint: 'Press Ctrl/Cmd+K anytime for the searchable Command Palette',
      actionLabel: 'Open Command Palette',
      onAction: () => useAppStore.getState().setCommandPaletteOpen(true),
    },
    {
      title: '4. Offline PWA, E2EE Collaboration & Slide Mode',
      body: 'Every stroke autosaves to IndexedDB for instant offline recovery. Share encrypted Yjs rooms with roles, turn Frames into slide decks with spotlight mode, and export to PNG/SVG/PDF/Markdown.',
      shortcutHint: 'Install as a desktop/mobile PWA • Use Preferences for Dark Mode & RTL',
      actionLabel: 'Browse Templates',
      onAction: () => {
        endTour();
        useAppStore.getState().setWelcomeModalOpen(true);
      },
    },
  ];

  const current = steps[Math.min(tourStep, steps.length - 1)];
  const isFirst = tourStep === 0;
  const isLast = tourStep >= steps.length - 1;

  return (
    <aside
      role="dialog"
      aria-label={t.onboardingTour}
      data-testid="onboarding-tour"
      className="sf-panel sf-animate fixed right-6 bottom-16 z-40 w-[340px] max-w-[92vw] rounded-2xl p-4 text-xs shadow-2xl"
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-bold text-[var(--sf-accent)]">
          <Compass className="h-4 w-4" />
          <span>{t.onboardingTour}</span>
          <span className="rounded-full bg-[var(--sf-accent-soft)] px-2 py-0.5 text-[10px]">
            {tourStep + 1} / {steps.length}
          </span>
        </div>
        <button
          type="button"
          aria-label="Close tour"
          onClick={() => endTour()}
          className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Progress dots */}
      <div className="mb-3 flex gap-1.5">
        {steps.map((_, idx) => (
          <button
            key={idx}
            type="button"
            aria-label={`Tour step ${idx + 1}`}
            onClick={() => setTourStep(idx)}
            className={`h-1.5 flex-1 rounded-full transition ${
              idx <= tourStep ? 'bg-[var(--sf-accent)]' : 'bg-[var(--sf-border)]'
            }`}
          />
        ))}
      </div>

      <h3 className="text-sm font-semibold">{current.title}</h3>
      <p className="mt-1.5 leading-relaxed text-[var(--sf-text-muted)]">{current.body}</p>

      <div className="mt-2.5 rounded-lg bg-[var(--sf-surface-muted)]/70 px-2.5 py-1.5 text-[11px] font-medium">
        {current.shortcutHint}
      </div>

      {current.actionLabel && current.onAction && (
        <button
          type="button"
          onClick={current.onAction}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--sf-accent)]/40 bg-[var(--sf-accent-soft)] px-3 py-1.5 text-[11px] font-semibold text-[var(--sf-accent)] hover:opacity-90"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {current.actionLabel}
        </button>
      )}

      <div className="mt-3 flex items-center justify-between border-t border-[var(--sf-border)] pt-3">
        <button
          type="button"
          disabled={isFirst}
          onClick={() => setTourStep(Math.max(0, tourStep - 1))}
          className="sf-btn flex items-center gap-1 rounded-lg border border-[var(--sf-border)] px-2.5 py-1 font-medium disabled:opacity-40"
        >
          <ArrowLeft className="h-3 w-3" />
          {t.tourPrev}
        </button>
        {isLast ? (
          <button
            type="button"
            data-testid="tour-finish-btn"
            onClick={() => endTour()}
            className="sf-btn flex items-center gap-1 rounded-lg bg-[var(--sf-accent)] px-3 py-1 font-semibold text-white hover:opacity-90"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {t.tourDone}
          </button>
        ) : (
          <button
            type="button"
            data-testid="tour-next-btn"
            onClick={() => setTourStep(tourStep + 1)}
            className="sf-btn flex items-center gap-1 rounded-lg bg-[var(--sf-accent)] px-3 py-1 font-semibold text-white hover:opacity-90"
          >
            {t.tourNext}
            <ArrowRight className="h-3 w-3" />
          </button>
        )}
      </div>
    </aside>
  );
};
