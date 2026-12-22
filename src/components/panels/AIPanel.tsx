import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  Copy,
  Expand,
  FileText,
  ImagePlus,
  LayoutGrid,
  Send,
  Settings,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type { FreehandElement, ImageElement } from '@/types/elements';
import type { BinaryAsset } from '@/types/scene';
import {
  SYSTEM_DIAGRAM_PROMPT,
  buildProposalFromAIResponse,
  summarizeBoardForAI,
} from '@/ai/commandExecutor';
import { callAIProvider, generateAIImage } from '@/ai/providers';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { generateId } from '@/core/geometry/math';
import { cleanFreehandStrokes } from '@/core/geometry/sketchRecognizer';
import { applyLayoutPositions, extractGraphForLayout } from '@/core/layout/layoutClient';
import { runFlowchartLayout } from '@/core/layout/algorithms';
import { getImageDimensions } from '@/core/serialization/clipboard';
import { useAIStore } from '@/store/useAIStore';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

const STARTER_PROMPTS = [
  { mode: 'diagram' as const, label: 'OAuth2 login architecture flow' },
  { mode: 'diagram' as const, label: 'Mind map for product launch' },
  { mode: 'image' as const, label: 'Isometric 3D cloud server icon' },
  { mode: 'ask' as const, label: 'Summarize what is on my board' },
];

export const AIPanel: React.FC = () => {
  const showAIPanel = useAppStore((s) => s.showAIPanel);
  const toggleAIPanel = useAppStore((s) => s.toggleAIPanel);
  const setAiSettingsModalOpen = useAppStore((s) => s.setAiSettingsModalOpen);
  const showToast = useAppStore((s) => s.showToast);

  const settings = useAIStore((s) => s.settings);
  const messages = useAIStore((s) => s.messages);
  const pendingProposal = useAIStore((s) => s.pendingProposal);
  const loading = useAIStore((s) => s.loading);
  const error = useAIStore((s) => s.error);
  const addMessage = useAIStore((s) => s.addMessage);
  const setPendingProposal = useAIStore((s) => s.setPendingProposal);
  const setLoading = useAIStore((s) => s.setLoading);
  const setError = useAIStore((s) => s.setError);
  const acceptProposal = useAIStore((s) => s.acceptProposal);
  const rejectProposal = useAIStore((s) => s.rejectProposal);
  const clearMessages = useAIStore((s) => s.clearMessages);

  const [prompt, setPrompt] = useState('');
  const [aiMode, setAiMode] = useState<'diagram' | 'image' | 'ask'>('diagram');
  const feedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (feedRef.current) {
      feedRef.current.scrollTop = feedRef.current.scrollHeight;
    }
  }, [messages.length, loading, pendingProposal]);

  if (!showAIPanel) return null;

  const hasKey =
    settings.provider === 'ollama' ||
    settings.provider === 'pollinations' ||
    (settings.provider === 'gemini' && Boolean(settings.geminiKey.trim())) ||
    (settings.provider === 'openai' && Boolean(settings.openaiKey.trim())) ||
    (settings.provider === 'anthropic' && Boolean(settings.anthropicKey.trim()));

  const getViewportOrigin = () => {
    const page = useSceneStore.getState().getActivePage();
    const vp = page.viewport;
    return {
      x: Math.round((window.innerWidth / 2 - vp.x) / vp.zoom - 160),
      y: Math.round((window.innerHeight / 2 - vp.y) / vp.zoom - 120),
    };
  };

  const runAICommand = async (
    userLabel: string,
    instruction: string,
    options?: { connectFromSelectedId?: string; readOnlyExplain?: boolean },
  ) => {
    setError(null);
    addMessage('user', userLabel);
    if (!hasKey) {
      setError('No API key configured. Open AI Settings to add your Gemini, Pollinations, OpenAI, Anthropic, or Ollama config.');
      return;
    }

    setLoading(true);
    try {
      const scene = useSceneStore.getState();
      const page = scene.getActivePage();
      const boardJson = summarizeBoardForAI(page, scene.selectedIds);
      const sysPrompt = options?.readOnlyExplain
        ? 'You are Sketchy AI. Explain and summarize the user whiteboard clearly in concise bullet points based on the JSON scene.'
        : SYSTEM_DIAGRAM_PROMPT;

      const fullPrompt = `${instruction}\n\nCurrent Board State:\n${boardJson}`;
      const rawReply = await callAIProvider(settings, {
        systemPrompt: sysPrompt,
        userPrompt: fullPrompt,
      });

      if (options?.readOnlyExplain) {
        addMessage('assistant', rawReply);
        return;
      }

      const { proposal, assistantMessage } = buildProposalFromAIResponse(
        rawReply,
        page,
        scene.styleDefaults,
        userLabel,
        getViewportOrigin(),
        options?.connectFromSelectedId,
      );
      addMessage('assistant', assistantMessage);
      if (proposal) {
        setPendingProposal(proposal);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI request failed');
    } finally {
      setLoading(false);
    }
  };

  const handleSketchToClean = () => {
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const selectedSet = new Set(scene.selectedIds);
    const allStrokes = page.elementOrder
      .map((id) => page.elements[id])
      .filter(
        (el): el is FreehandElement =>
          Boolean(el && !el.isDeleted && (el.type === 'freehand' || el.type === 'highlighter')),
      );
    const selectedStrokes = allStrokes.filter((el) => selectedSet.has(el.id));
    const strokes = selectedStrokes.length > 0 ? selectedStrokes : allStrokes;

    if (strokes.length === 0) {
      setError('Draw or select rough freehand strokes first to run Sketch to Clean.');
      return;
    }

    const { cleaned, removedIds } = cleanFreehandStrokes(strokes, page.id, scene.styleDefaults);
    addMessage('user', `Sketch to clean (${strokes.length} stroke(s))`);
    setPendingProposal({
      id: generateId(),
      title: 'Sketch to Clean',
      summary: `${cleaned.length} tidy shape(s), removing ${removedIds.length} raw stroke(s)`,
      additions: cleaned,
      updates: [],
      deletions: removedIds,
    });
    addMessage(
      'assistant',
      `Recognized ${cleaned.length} clean shape(s)/connector(s) from your rough sketch. Review the green preview and click Accept or Reject.`,
    );
  };

  const handleCleanUpAndAlign = () => {
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const { nodes, edges } = extractGraphForLayout(page, scene.selectedIds);
    if (nodes.length < 2) {
      setError('Add or select at least 2 shapes to clean up & align.');
      return;
    }
    const positions = runFlowchartLayout(nodes, edges);
    const updates = applyLayoutPositions(page, positions);
    if (updates.length === 0) {
      addMessage('assistant', 'Shapes are already neatly aligned.');
      return;
    }
    addMessage('user', 'Clean up and align everything');
    setPendingProposal({
      id: generateId(),
      title: 'Clean up & align',
      summary: `Reposition ${updates.length} shape(s)`,
      additions: [],
      updates,
      deletions: [],
    });
    addMessage(
      'assistant',
      `Prepared tidy flowchart alignment for ${updates.length} element(s). Accept or Reject below.`,
    );
  };

  const handleExpandIdea = () => {
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const targetId = scene.selectedIds[0];
    const targetEl = targetId ? page.elements[targetId] : null;
    const topic =
      (targetEl && ('text' in targetEl ? targetEl.text : targetEl.boundText?.text)) ||
      page.name;

    void runAICommand(
      `Expand idea: "${topic}"`,
      `Generate 4 distinct child sub-ideas or action steps expanding on "${topic}" as diagram nodes (layout: "mindmap"). Only return new child nodes and edges connecting them.`,
      { connectFromSelectedId: targetEl?.id },
    );
  };

  const handleGenerateImage = async (imagePrompt: string) => {
    setError(null);
    const trimmed = imagePrompt.trim();
    if (!trimmed) {
      setAiMode('image');
      setError('Describe an image below (e.g. "Isometric cloud database illustration").');
      return;
    }
    addMessage('user', `Generate image: "${trimmed}"`);
    if (!hasKey) {
      setError('No API key configured. Open AI Settings to add your Gemini, Pollinations, or OpenAI key.');
      return;
    }
    setLoading(true);
    try {
      const generated = await generateAIImage(settings, trimmed);
      const dims = await getImageDimensions(generated.dataUrl);
      const maxSize = 420;
      const scale = Math.min(1, maxSize / Math.max(dims.width, dims.height, 1));
      const w = Math.max(160, Math.round(dims.width * scale));
      const h = Math.max(160, Math.round(dims.height * scale));
      const scene = useSceneStore.getState();
      const page = scene.getActivePage();
      const vp = page.viewport;
      const centerWorld = {
        x: (window.innerWidth / 2 - vp.x) / vp.zoom,
        y: (window.innerHeight / 2 - vp.y) / vp.zoom,
      };
      const assetId = generateId();
      const asset: BinaryAsset = {
        id: assetId,
        mimeType: generated.mimeType,
        dataUrl: generated.dataUrl,
        width: dims.width,
        height: dims.height,
        createdAt: Date.now(),
      };
      const imageEl: ImageElement = {
        ...createBaseElementProps(page.id, scene.styleDefaults, {
          x: Math.round(centerWorld.x - w / 2),
          y: Math.round(centerWorld.y - h / 2),
          width: w,
          height: h,
          fillColor: 'transparent',
          fillStyle: 'none',
          strokeColor: 'transparent',
          roughness: 0,
        }),
        type: 'image',
        assetId,
        naturalWidth: dims.width,
        naturalHeight: dims.height,
        maskShape: scene.styleDefaults.cornerRadius > 0 ? 'rounded' : 'none',
      };
      setPendingProposal({
        id: generateId(),
        title: 'AI Generated Image',
        summary: `${w}×${h}px image ready to place on board`,
        additions: [imageEl],
        updates: [],
        deletions: [],
        assets: { [assetId]: asset },
        previewImageUrl: generated.dataUrl,
      });
      addMessage('assistant', 'Generated image preview ready. Click Accept to place it on your board.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image generation failed');
    } finally {
      setLoading(false);
    }
  };

  const submitPrompt = (text: string, overrideMode?: 'diagram' | 'image' | 'ask') => {
    const trimmed = text.trim();
    if (!trimmed || loading) return;
    const mode = overrideMode ?? aiMode;
    setPrompt('');
    if (mode === 'image') {
      void handleGenerateImage(trimmed);
    } else if (mode === 'ask') {
      void runAICommand(trimmed, `Answer this question about the whiteboard: ${trimmed}`, {
        readOnlyExplain: true,
      });
    } else {
      void runAICommand(trimmed, `User request: ${trimmed}`);
    }
  };

  return (
    <aside
      data-testid="ai-panel"
      aria-label="AI Assistant"
      className="sf-ios-panel pointer-events-auto fixed top-16 right-2.5 bottom-24 z-30 flex w-[calc(100vw-20px)] flex-col overflow-hidden rounded-[22px] p-3 text-xs sm:top-20 sm:right-3 sm:bottom-24 sm:w-[356px]"
    >
      {/* Header */}
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500/15 to-indigo-500/15 text-[var(--sf-accent)] ring-1 ring-sky-400/25">
            <Bot className="h-4 w-4" />
          </div>
          <div>
            <div className="text-[13px] font-bold tracking-tight text-[var(--sf-text)]">
              Sketchy AI Copilot
            </div>
            <button
              type="button"
              onClick={() => setAiSettingsModalOpen(true)}
              className="flex items-center gap-1 text-[10px] font-medium text-[var(--sf-accent)] hover:underline"
            >
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-emerald-500" />
              <span className="capitalize">{settings.provider}</span>
              <span>• Configure keys</span>
            </button>
          </div>
        </div>

        <div className="flex items-center gap-1">
          {messages.length > 0 && (
            <button
              type="button"
              title="Clear chat"
              aria-label="Clear chat"
              onClick={clearMessages}
              className="sf-btn rounded-lg p-1.5 text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)] hover:text-[var(--sf-text)]"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <button
            type="button"
            data-testid="open-ai-settings-btn"
            title="AI API Key Settings"
            aria-label="AI Settings"
            onClick={() => setAiSettingsModalOpen(true)}
            className="sf-btn rounded-lg p-1.5 hover:bg-[var(--sf-surface-muted)]"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleAIPanel}
            aria-label="Close AI panel"
            className="sf-btn rounded-lg p-1.5 hover:bg-[var(--sf-surface-muted)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Mode Switcher Pill */}
      <div className="mb-2 grid grid-cols-3 gap-1 rounded-[12px] bg-black/[0.05] p-0.5 dark:bg-white/[0.08]">
        {(
          [
            ['diagram', 'Diagram'],
            ['image', 'Gen Image'],
            ['ask', 'Ask / Chat'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-testid={id === 'image' ? 'ai-generate-image-btn' : `ai-mode-${id}-btn`}
            onClick={() => setAiMode(id)}
            className={`sf-btn flex items-center justify-center gap-1 rounded-[10px] py-1 text-[11px] font-semibold ${
              aiMode === id
                ? 'bg-[var(--sf-surface-solid)] text-[var(--sf-accent)] shadow-xs'
                : 'text-[var(--sf-text-muted)] hover:text-[var(--sf-text)]'
            }`}
          >
            {id === 'image' && <ImagePlus className="h-3 w-3 text-pink-500" />}
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Quick Actions */}
      <div className="mb-2 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="ai-sketch-clean-btn"
          onClick={handleSketchToClean}
          className="sf-btn flex items-center gap-1.5 rounded-xl bg-black/[0.035] px-2.5 py-1.5 text-left font-medium hover:bg-black/[0.07] dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
        >
          <Wand2 className="h-3.5 w-3.5 text-indigo-500" /> Sketch → Clean
        </button>
        <button
          type="button"
          data-testid="ai-clean-align-btn"
          onClick={handleCleanUpAndAlign}
          className="sf-btn flex items-center gap-1.5 rounded-xl bg-black/[0.035] px-2.5 py-1.5 text-left font-medium hover:bg-black/[0.07] dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
        >
          <LayoutGrid className="h-3.5 w-3.5 text-emerald-500" /> Clean &amp; Align
        </button>
        <button
          type="button"
          data-testid="ai-explain-btn"
          onClick={() =>
            void runAICommand('Explain & summarize board', 'Explain and summarize this whiteboard clearly.', {
              readOnlyExplain: true,
            })
          }
          className="sf-btn flex items-center gap-1.5 rounded-xl bg-black/[0.035] px-2.5 py-1.5 text-left font-medium hover:bg-black/[0.07] dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
        >
          <FileText className="h-3.5 w-3.5 text-sky-500" /> Explain Board
        </button>
        <button
          type="button"
          data-testid="ai-expand-btn"
          onClick={handleExpandIdea}
          className="sf-btn flex items-center gap-1.5 rounded-xl bg-black/[0.035] px-2.5 py-1.5 text-left font-medium hover:bg-black/[0.07] dark:bg-white/[0.06] dark:hover:bg-white/[0.1]"
        >
          <Expand className="h-3.5 w-3.5 text-purple-500" /> Expand Idea
        </button>
      </div>

      {/* Chat Feed */}
      <div
        ref={feedRef}
        className="sf-scrollbar mb-2 flex-1 space-y-2.5 overflow-y-auto rounded-2xl bg-black/[0.03] p-2.5 dark:bg-white/[0.04]"
      >
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-center gap-2.5 py-2 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]">
              <Sparkles className="h-5 w-5" />
            </div>
            <p className="px-2 text-[11px] leading-relaxed text-[var(--sf-text-muted)]">
              Create diagrams from text, ask questions, or generate illustrations straight onto
              your board.
            </p>
            <div className="flex flex-wrap justify-center gap-1.5 px-1">
              {STARTER_PROMPTS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  onClick={() => {
                    setAiMode(chip.mode);
                    setPrompt(chip.label);
                  }}
                  className="sf-btn rounded-full border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2.5 py-1 text-[10px] font-medium text-[var(--sf-text)] hover:border-[var(--sf-accent)] hover:text-[var(--sf-accent)]"
                >
                  {chip.label}
                </button>
              ))}
            </div>
            {!hasKey && (
              <button
                type="button"
                onClick={() => setAiSettingsModalOpen(true)}
                className="mt-1 font-semibold text-[var(--sf-accent)] hover:underline"
              >
                Add Gemini / Pollinations / OpenAI Key →
              </button>
            )}
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`flex items-end gap-1.5 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.role === 'assistant' && (
                <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--sf-surface-solid)] text-[var(--sf-accent)] shadow-xs ring-1 ring-[var(--sf-border)]">
                  <Bot className="h-3.5 w-3.5" />
                </div>
              )}
              <div
                className={`group relative max-w-[84%] rounded-2xl px-3 py-2 text-[11px] leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'rounded-br-sm bg-gradient-to-br from-indigo-600 to-sky-600 text-white shadow-xs'
                    : 'rounded-bl-sm border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] text-[var(--sf-text)] shadow-xs'
                }`}
              >
                {m.text}
                {m.role === 'assistant' && (
                  <button
                    type="button"
                    aria-label="Copy message"
                    onClick={() => {
                      void navigator.clipboard?.writeText(m.text);
                      showToast('Copied AI reply');
                    }}
                    className="absolute -top-2 -right-2 hidden rounded-full border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-1 text-[var(--sf-text-muted)] shadow-xs group-hover:block hover:text-[var(--sf-text)]"
                  >
                    <Copy className="h-2.5 w-2.5" />
                  </button>
                )}
              </div>
            </div>
          ))
        )}

        {loading && (
          <div className="flex items-center gap-2 rounded-2xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 text-[11px] text-[var(--sf-text-muted)]">
            <span className="flex gap-1">
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-sky-500 [animation-delay:-0.3s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-indigo-500 [animation-delay:-0.15s]" />
              <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-cyan-500" />
            </span>
            <span>Generating response...</span>
          </div>
        )}

        {error && (
          <div className="space-y-1.5 rounded-2xl border border-red-300 bg-red-50/90 px-3 py-2 text-[11px] text-red-700 dark:border-red-900 dark:bg-red-950/50 dark:text-red-300">
            <div>{error}</div>
            <button
              type="button"
              onClick={() => setAiSettingsModalOpen(true)}
              className="font-semibold underline"
            >
              Open AI Settings
            </button>
          </div>
        )}
      </div>

      {/* Preview Accept / Reject Gate */}
      {pendingProposal && (
        <div
          data-testid="ai-proposal-preview"
          className="mb-2 rounded-2xl border-2 border-emerald-500 bg-emerald-50/95 p-2.5 dark:bg-emerald-950/60"
        >
          <div className="mb-1 flex items-center justify-between font-semibold text-emerald-900 dark:text-emerald-200">
            <span>Preview: {pendingProposal.title}</span>
          </div>
          <div className="mb-2 text-[11px] text-emerald-800 dark:text-emerald-300">
            {pendingProposal.summary}
          </div>
          {pendingProposal.previewImageUrl && (
            <img
              src={pendingProposal.previewImageUrl}
              alt="AI generated preview"
              className="mb-2 max-h-32 w-full rounded-xl border border-emerald-500/40 bg-black/5 object-contain"
            />
          )}
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="ai-accept-btn"
              onClick={acceptProposal}
              className="sf-btn flex items-center justify-center gap-1 rounded-xl bg-emerald-600 py-1.5 font-semibold text-white hover:bg-emerald-700"
            >
              <Check className="h-3.5 w-3.5" /> Accept
            </button>
            <button
              type="button"
              data-testid="ai-reject-btn"
              onClick={rejectProposal}
              className="sf-btn flex items-center justify-center gap-1 rounded-xl border border-red-300 bg-white py-1.5 font-semibold text-red-600 hover:bg-red-50 dark:bg-black"
            >
              <X className="h-3.5 w-3.5" /> Reject
            </button>
          </div>
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitPrompt(prompt);
        }}
        className="flex items-center gap-1.5 rounded-2xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-1 shadow-xs focus-within:border-[var(--sf-accent)]"
      >
        <input
          type="text"
          data-testid="ai-prompt-input"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder={
            aiMode === 'image'
              ? 'Describe an image to generate...'
              : aiMode === 'ask'
                ? 'Ask anything about your board...'
                : 'Describe a diagram to draw...'
          }
          className="min-w-0 flex-1 bg-transparent px-2.5 py-1.5 text-xs outline-none"
        />
        <button
          type="submit"
          data-testid="ai-send-btn"
          disabled={loading || !prompt.trim()}
          aria-label="Send AI prompt"
          className="sf-btn flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-sky-500 text-white shadow-xs hover:opacity-95 disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
};
