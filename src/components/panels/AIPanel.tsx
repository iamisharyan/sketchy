import React, { useState } from 'react';
import {
  Check,
  Expand,
  FileText,
  LayoutGrid,
  Send,
  Settings,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import type { FreehandElement } from '@/types/elements';
import {
  SYSTEM_DIAGRAM_PROMPT,
  buildProposalFromAIResponse,
  summarizeBoardForAI,
} from '@/ai/commandExecutor';
import { callAIProvider } from '@/ai/providers';
import { generateId } from '@/core/geometry/math';
import { cleanFreehandStrokes } from '@/core/geometry/sketchRecognizer';
import { applyLayoutPositions, extractGraphForLayout } from '@/core/layout/layoutClient';
import { runFlowchartLayout } from '@/core/layout/algorithms';
import { useAIStore } from '@/store/useAIStore';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export const AIPanel: React.FC = () => {
  const showAIPanel = useAppStore((s) => s.showAIPanel);
  const toggleAIPanel = useAppStore((s) => s.toggleAIPanel);
  const setAiSettingsModalOpen = useAppStore((s) => s.setAiSettingsModalOpen);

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

  const [prompt, setPrompt] = useState('');

  if (!showAIPanel) return null;

  const hasKey =
    settings.provider === 'ollama' ||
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
      setError('No API key configured. Open AI Settings to add your Gemini, OpenAI, Anthropic, or Ollama config.');
      return;
    }

    setLoading(true);
    try {
      const scene = useSceneStore.getState();
      const page = scene.getActivePage();
      const boardJson = summarizeBoardForAI(page, scene.selectedIds);
      const sysPrompt = options?.readOnlyExplain
        ? 'You are SketchForge AI. Explain and summarize the user whiteboard clearly in concise bullet points based on the JSON scene.'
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

  return (
    <aside
      data-testid="ai-panel"
      aria-label="AI Assistant"
      className="sf-panel pointer-events-auto fixed top-20 right-3 bottom-52 z-20 flex w-84 flex-col rounded-2xl p-3 text-xs"
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-semibold text-[var(--sf-text)]">
          <Sparkles className="h-4 w-4 text-[var(--sf-accent)]" />
          <span>AI Assistant ({settings.provider})</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            data-testid="open-ai-settings-btn"
            title="AI API Key Settings"
            aria-label="AI Settings"
            onClick={() => setAiSettingsModalOpen(true)}
            className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={toggleAIPanel}
            aria-label="Close AI panel"
            className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="mb-2 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-testid="ai-sketch-clean-btn"
          onClick={handleSketchToClean}
          className="sf-btn flex items-center gap-1.5 rounded-xl border border-[var(--sf-border)] px-2.5 py-1.5 text-left font-medium hover:bg-[var(--sf-surface-muted)]"
        >
          <Wand2 className="h-3.5 w-3.5 text-indigo-500" /> Sketch → Clean
        </button>
        <button
          type="button"
          data-testid="ai-clean-align-btn"
          onClick={handleCleanUpAndAlign}
          className="sf-btn flex items-center gap-1.5 rounded-xl border border-[var(--sf-border)] px-2.5 py-1.5 text-left font-medium hover:bg-[var(--sf-surface-muted)]"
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
          className="sf-btn flex items-center gap-1.5 rounded-xl border border-[var(--sf-border)] px-2.5 py-1.5 text-left font-medium hover:bg-[var(--sf-surface-muted)]"
        >
          <FileText className="h-3.5 w-3.5 text-sky-500" /> Explain Board
        </button>
        <button
          type="button"
          data-testid="ai-expand-btn"
          onClick={handleExpandIdea}
          className="sf-btn flex items-center gap-1.5 rounded-xl border border-[var(--sf-border)] px-2.5 py-1.5 text-left font-medium hover:bg-[var(--sf-surface-muted)]"
        >
          <Expand className="h-3.5 w-3.5 text-purple-500" /> Expand Idea
        </button>
      </div>

      {/* Chat Transcript */}
      <div className="mb-2 flex-1 space-y-2 overflow-y-auto rounded-xl bg-[var(--sf-surface-muted)]/50 p-2">
        {messages.length === 0 ? (
          <div className="py-6 text-center text-[11px] text-[var(--sf-text-muted)]">
            Describe a diagram (e.g. &ldquo;Draw an OAuth2 login flow&rdquo;) or use a quick action above.
            {!hasKey && (
              <button
                type="button"
                onClick={() => setAiSettingsModalOpen(true)}
                className="mt-2 block w-full font-semibold text-[var(--sf-accent)] hover:underline"
              >
                Configure BYOK API Key →
              </button>
            )}
          </div>
        ) : (
          messages.map((m) => (
            <div
              key={m.id}
              className={`rounded-xl px-2.5 py-2 text-[11px] leading-relaxed whitespace-pre-wrap ${
                m.role === 'user'
                  ? 'ml-6 bg-[var(--sf-accent)] text-white'
                  : 'mr-4 border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] text-[var(--sf-text)]'
              }`}
            >
              {m.text}
            </div>
          ))
        )}
        {loading && (
          <div className="rounded-xl bg-[var(--sf-surface-solid)] px-3 py-2 text-[11px] text-[var(--sf-text-muted)]">
            Thinking...
          </div>
        )}
        {error && (
          <div className="rounded-xl border border-red-300 bg-red-50 px-2.5 py-2 text-[11px] text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </div>
        )}
      </div>

      {/* Preview Accept / Reject Gate */}
      {pendingProposal && (
        <div
          data-testid="ai-proposal-preview"
          className="mb-2 rounded-xl border-2 border-emerald-500 bg-emerald-50/90 p-2.5 dark:bg-emerald-950/50"
        >
          <div className="mb-1 flex items-center justify-between font-semibold text-emerald-900 dark:text-emerald-200">
            <span>Preview: {pendingProposal.title}</span>
          </div>
          <div className="mb-2 text-[11px] text-emerald-800 dark:text-emerald-300">
            {pendingProposal.summary}
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              data-testid="ai-accept-btn"
              onClick={acceptProposal}
              className="sf-btn flex items-center justify-center gap-1 rounded-lg bg-emerald-600 py-1.5 font-semibold text-white hover:bg-emerald-700"
            >
              <Check className="h-3.5 w-3.5" /> Accept
            </button>
            <button
              type="button"
              data-testid="ai-reject-btn"
              onClick={rejectProposal}
              className="sf-btn flex items-center justify-center gap-1 rounded-lg border border-red-300 bg-white py-1.5 font-semibold text-red-600 hover:bg-red-50 dark:bg-slate-900"
            >
              <X className="h-3.5 w-3.5" /> Reject
            </button>
          </div>
        </div>
      )}

      {/* Prompt Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmed = prompt.trim();
          if (!trimmed || loading) return;
          setPrompt('');
          void runAICommand(trimmed, `User request: ${trimmed}`);
        }}
        className="flex items-center gap-1.5"
      >
        <input
          type="text"
          data-testid="ai-prompt-input"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => e.stopPropagation()}
          placeholder="Text to diagram or edit..."
          className="flex-1 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 text-xs outline-none focus:border-[var(--sf-accent)]"
        />
        <button
          type="submit"
          data-testid="ai-send-btn"
          disabled={loading || !prompt.trim()}
          aria-label="Send AI prompt"
          className="sf-btn flex h-8 w-8 items-center justify-center rounded-xl bg-[var(--sf-accent)] text-white hover:bg-[var(--sf-accent-hover)] disabled:opacity-40"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </aside>
  );
};
