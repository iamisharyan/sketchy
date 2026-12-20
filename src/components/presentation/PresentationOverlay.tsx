import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Highlighter,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  StickyNote,
  X,
} from 'lucide-react';
import type { FrameElement, SketchElement } from '@/types/elements';
import { getCombinedBounds } from '@/core/geometry/bounds';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export const PresentationOverlay: React.FC = () => {
  const presenting = useAppStore((s) => s.presentationMode);
  const setPresenting = useAppStore((s) => s.setPresentationMode);
  const spotlightActive = useAppStore((s) => s.spotlightActive);
  const setSpotlightActive = useAppStore((s) => s.setSpotlightActive);
  const setActiveTool = useAppStore((s) => s.setActiveTool);
  const activeTool = useAppStore((s) => s.activeTool);

  const doc = useSceneStore((s) => s.document);
  const setViewport = useSceneStore((s) => s.setViewport);
  const updateFramePresentation = useSceneStore((s) => s.updateFramePresentation);
  const activePage = doc.pages.find((p) => p.id === doc.activePageId) ?? doc.pages[0];

  const [slideIdx, setSlideIdx] = useState(0);
  const [showPresenterPane, setShowPresenterPane] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timerRunning, setTimerRunning] = useState(true);
  const [spotlightPos, setSpotlightPos] = useState<{ x: number; y: number } | null>(null);
  const [transitionClass, setTransitionClass] = useState('');

  const slides = useMemo(() => {
    const frames = activePage.elementOrder
      .map((id) => activePage.elements[id])
      .filter((el): el is FrameElement => Boolean(el && !el.isDeleted && el.type === 'frame'))
      .sort((a, b) => (Math.abs(a.y - b.y) > 80 ? a.y - b.y : a.x - b.x));
    return frames;
  }, [activePage]);

  const totalSlides = Math.max(1, slides.length);
  const currentFrame = slides[slideIdx] ?? null;

  // Animate viewport smoothly to current slide frame
  useEffect(() => {
    if (!presenting) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    let targetVp = { x: 0, y: 0, zoom: 1 };

    if (currentFrame) {
      const pad = 64;
      const zoom = Math.min(
        (w - pad * 2) / Math.max(1, currentFrame.width),
        (h - pad * 2) / Math.max(1, currentFrame.height),
      );
      const cx = currentFrame.x + currentFrame.width / 2;
      const cy = currentFrame.y + currentFrame.height / 2;
      targetVp = {
        x: w / 2 - cx * zoom,
        y: h / 2 - cy * zoom,
        zoom,
      };
    } else {
      const visible = activePage.elementOrder
        .map((id) => activePage.elements[id])
        .filter((el): el is SketchElement => Boolean(el && !el.isDeleted));
      const b = getCombinedBounds(visible);
      if (b) {
        const zoom = Math.min((w - 120) / Math.max(1, b.width), (h - 120) / Math.max(1, b.height), 2);
        targetVp = { x: w / 2 - b.cx * zoom, y: h / 2 - b.cy * zoom, zoom };
      }
    }

    const startVp = useSceneStore.getState().getActivePage().viewport;
    const transition = currentFrame?.transition ?? 'slide';
    if (transition === 'fade') {
      setTransitionClass('opacity-40');
      setTimeout(() => setTransitionClass('opacity-100'), 140);
    }

    if (transition === 'none') {
      setViewport(targetVp, true);
      return;
    }

    const duration = 380;
    const startT = performance.now();
    let raf = 0;
    const step = (now: number) => {
      const t = Math.min(1, (now - startT) / duration);
      const ease = 1 - Math.pow(1 - t, 3);
      setViewport(
        {
          x: startVp.x + (targetVp.x - startVp.x) * ease,
          y: startVp.y + (targetVp.y - startVp.y) * ease,
          zoom: startVp.zoom + (targetVp.zoom - startVp.zoom) * ease,
        },
        t >= 1,
      );
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [presenting, slideIdx, currentFrame?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  // Presentation Timer
  useEffect(() => {
    if (!presenting || !timerRunning) return;
    const interval = setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => clearInterval(interval);
  }, [presenting, timerRunning]);

  // Keyboard slide navigation
  useEffect(() => {
    if (!presenting) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
        e.preventDefault();
        setSlideIdx((i) => Math.min(totalSlides - 1, i + 1));
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        e.preventDefault();
        setSlideIdx((i) => Math.max(0, i - 1));
      } else if (e.key === 'Escape') {
        e.preventDefault();
        setPresenting(false);
        setSpotlightActive(false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [presenting, totalSlides, setPresenting, setSpotlightActive]);

  if (!presenting) return null;

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60).toString().padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <>
      {/* Spotlight Dimmer Layer */}
      {spotlightActive && (
        <div
          data-testid="presentation-spotlight"
          onPointerMove={(e) => setSpotlightPos({ x: e.clientX, y: e.clientY })}
          style={{
            background: spotlightPos
              ? `radial-gradient(circle 130px at ${spotlightPos.x}px ${spotlightPos.y}px, transparent 0%, rgba(2, 6, 23, 0.72) 100%)`
              : 'rgba(2, 6, 23, 0.55)',
          }}
          className={`fixed inset-0 z-30 transition-opacity duration-200 ${transitionClass}`}
        />
      )}

      {/* Presenter Notes & Next Slide View */}
      {showPresenterPane && (
        <aside
          data-testid="presenter-view"
          className="sf-panel pointer-events-auto fixed right-4 bottom-20 z-40 w-80 rounded-2xl p-3 text-xs"
        >
          <div className="mb-2 flex items-center justify-between font-bold">
            <span className="flex items-center gap-1.5">
              <StickyNote className="h-3.5 w-3.5 text-[var(--sf-accent)]" />
              Presenter View — Slide {slideIdx + 1}/{totalSlides}
            </span>
            <button
              type="button"
              onClick={() => setShowPresenterPane(false)}
              className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {currentFrame ? (
            <>
              <div className="mb-2 flex items-center justify-between text-[11px]">
                <span className="font-medium">Frame: {currentFrame.title}</span>
                <select
                  aria-label="Slide transition"
                  value={currentFrame.transition ?? 'slide'}
                  onChange={(e) =>
                    updateFramePresentation(currentFrame.id, {
                      transition: e.target.value as 'none' | 'fade' | 'slide' | 'zoom',
                    })
                  }
                  className="rounded border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-1.5 py-0.5 text-[10px]"
                >
                  <option value="slide">Slide</option>
                  <option value="fade">Fade</option>
                  <option value="zoom">Zoom</option>
                  <option value="none">None</option>
                </select>
              </div>
              <textarea
                rows={4}
                value={currentFrame.speakerNotes ?? ''}
                onChange={(e) =>
                  updateFramePresentation(currentFrame.id, { speakerNotes: e.target.value })
                }
                placeholder="Speaker notes for this slide..."
                className="mb-2 w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-2 text-xs outline-none"
              />
            </>
          ) : (
            <p className="mb-2 text-[11px] text-[var(--sf-text-muted)]">
              Add Frame elements to create multi-slide decks with speaker notes.
            </p>
          )}
          {slides[slideIdx + 1] && (
            <div className="rounded-lg bg-[var(--sf-surface-muted)] px-2.5 py-1.5 text-[11px]">
              Next Slide: <strong>{slides[slideIdx + 1].title}</strong>
            </div>
          )}
        </aside>
      )}

      {/* Floating Presentation Control Dock */}
      <div
        data-testid="presentation-controls"
        className="sf-panel pointer-events-auto fixed bottom-4 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-2xl px-3 py-2 text-xs"
      >
        <button
          type="button"
          data-testid="present-prev-btn"
          disabled={slideIdx === 0}
          onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
          aria-label="Previous slide"
          className="sf-btn rounded-lg p-1.5 hover:bg-[var(--sf-surface-muted)] disabled:opacity-35"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>

        <span className="min-w-[68px] text-center font-mono font-semibold">
          {slideIdx + 1} / {totalSlides}
        </span>

        <button
          type="button"
          data-testid="present-next-btn"
          disabled={slideIdx >= totalSlides - 1}
          onClick={() => setSlideIdx((i) => Math.min(totalSlides - 1, i + 1))}
          aria-label="Next slide"
          className="sf-btn rounded-lg p-1.5 hover:bg-[var(--sf-surface-muted)] disabled:opacity-35"
        >
          <ChevronRight className="h-4 w-4" />
        </button>

        <div className="h-5 w-px bg-[var(--sf-border)]" />

        <div className="flex items-center gap-1 font-mono text-[11px]">
          <Clock className="h-3.5 w-3.5 text-[var(--sf-text-muted)]" />
          <span>{formatTimer(elapsedSec)}</span>
          <button
            type="button"
            onClick={() => setTimerRunning((r) => !r)}
            aria-label={timerRunning ? 'Pause timer' : 'Resume timer'}
            className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
          >
            {timerRunning ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
          </button>
          <button
            type="button"
            onClick={() => setElapsedSec(0)}
            aria-label="Reset timer"
            className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
          >
            <RotateCcw className="h-3 w-3" />
          </button>
        </div>

        <div className="h-5 w-px bg-[var(--sf-border)]" />

        <button
          type="button"
          data-testid="present-laser-btn"
          onClick={() => setActiveTool(activeTool === 'laser' ? 'select' : 'laser')}
          className={`sf-btn flex items-center gap-1 rounded-lg px-2 py-1 ${
            activeTool === 'laser'
              ? 'bg-red-500 text-white'
              : 'hover:bg-[var(--sf-surface-muted)]'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" /> Laser
        </button>

        <button
          type="button"
          data-testid="present-spotlight-btn"
          onClick={() => setSpotlightActive(!spotlightActive)}
          className={`sf-btn flex items-center gap-1 rounded-lg px-2 py-1 ${
            spotlightActive
              ? 'bg-[var(--sf-accent)] text-white'
              : 'hover:bg-[var(--sf-surface-muted)]'
          }`}
        >
          <Highlighter className="h-3.5 w-3.5" /> Spotlight
        </button>

        <button
          type="button"
          data-testid="present-notes-btn"
          onClick={() => setShowPresenterPane((p) => !p)}
          className={`sf-btn flex items-center gap-1 rounded-lg px-2 py-1 ${
            showPresenterPane
              ? 'bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
              : 'hover:bg-[var(--sf-surface-muted)]'
          }`}
        >
          <Monitor className="h-3.5 w-3.5" /> Notes
        </button>

        <button
          type="button"
          data-testid="present-exit-btn"
          onClick={() => {
            setPresenting(false);
            setSpotlightActive(false);
          }}
          className="sf-btn rounded-xl bg-slate-900 px-3 py-1 font-semibold text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900"
        >
          Exit
        </button>
      </div>
    </>
  );
};
