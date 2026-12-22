import React, { useState } from 'react';
import { Code2, Play, RefreshCw, X } from 'lucide-react';
import {
  buildElementsFromDiagramSpec,
  exportPageToMermaid,
  parseMermaidCode,
  parsePlantUmlCode,
} from '@/core/codeDiagram/mermaidParser';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

const SAMPLE_MERMAID = `flowchart TD
  A[Client App] -->|HTTPS| B(API Gateway)
  B --> C{Auth Valid?}
  C -->|Yes| D[Core Service]
  C -->|No| E((401 Error))`;

const SAMPLE_PLANTUML = `@startuml
Client -> Gateway : Request
Gateway -> Auth : Verify JWT
Auth --> Gateway : OK
Gateway -> Service : Forward
@enduml`;

export const CodeDiagramPanel: React.FC = () => {
  const showCodePanel = useAppStore((s) => s.showCodePanel);
  const toggleCodePanel = useAppStore((s) => s.toggleCodePanel);
  const showToast = useAppStore((s) => s.showToast);

  const [syntax, setSyntax] = useState<'mermaid' | 'plantuml'>('mermaid');
  const [code, setCode] = useState(SAMPLE_MERMAID);
  const [replaceGenerated, setReplaceGenerated] = useState(true);

  if (!showCodePanel) return null;

  const applyToCanvas = () => {
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const spec = syntax === 'mermaid' ? parseMermaidCode(code) : parsePlantUmlCode(code);
    if (spec.nodes.length === 0) {
      showToast('No nodes found in diagram code');
      return;
    }

    if (replaceGenerated) {
      const oldGenIds = page.elementOrder.filter(
        (id) => page.elements[id]?.customData?.fromCodeDiagram === true,
      );
      if (oldGenIds.length > 0) {
        scene.deleteElements(oldGenIds, 'Replace code diagram', false);
      }
    }

    const els = buildElementsFromDiagramSpec(spec, page.id, scene.styleDefaults, {
      x: 160,
      y: 120,
    }).map((el) => ({
      ...el,
      customData: { ...(el.customData ?? {}), fromCodeDiagram: true },
    }));

    scene.addElements(els, `Import ${syntax} diagram`, true);
    showToast(`Generated ${spec.nodes.length} nodes & ${spec.edges.length} links`);
  };

  const syncFromCanvas = () => {
    const page = useSceneStore.getState().getActivePage();
    const mermaid = exportPageToMermaid(page);
    setSyntax('mermaid');
    setCode(mermaid);
    showToast('Synced Mermaid code from canvas');
  };

  return (
    <aside
      data-testid="code-diagram-panel"
      aria-label="Diagram as Code"
      className="sf-panel pointer-events-auto fixed top-16 right-2.5 bottom-24 z-30 flex w-[calc(100vw-20px)] flex-col rounded-2xl p-3 text-xs sm:top-20 sm:right-3 sm:bottom-52 sm:z-20 sm:w-84"
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-semibold text-[var(--sf-text)]">
          <Code2 className="h-4 w-4 text-[var(--sf-accent)]" />
          <span>Diagram as Code</span>
        </div>
        <button
          type="button"
          onClick={toggleCodePanel}
          aria-label="Close diagram as code"
          className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="grid flex-1 grid-cols-2 gap-1 rounded-lg bg-[var(--sf-surface-muted)] p-0.5">
          <button
            type="button"
            onClick={() => {
              setSyntax('mermaid');
              if (code.includes('@startuml')) setCode(SAMPLE_MERMAID);
            }}
            className={`rounded-md py-1 font-medium ${
              syntax === 'mermaid' ? 'bg-[var(--sf-surface-solid)] shadow-xs' : 'text-[var(--sf-text-muted)]'
            }`}
          >
            Mermaid
          </button>
          <button
            type="button"
            onClick={() => {
              setSyntax('plantuml');
              if (!code.includes('@startuml')) setCode(SAMPLE_PLANTUML);
            }}
            className={`rounded-md py-1 font-medium ${
              syntax === 'plantuml' ? 'bg-[var(--sf-surface-solid)] shadow-xs' : 'text-[var(--sf-text-muted)]'
            }`}
          >
            PlantUML
          </button>
        </div>

        <button
          type="button"
          data-testid="sync-from-canvas-btn"
          title="Read current canvas shapes & arrows into Mermaid code"
          onClick={syncFromCanvas}
          className="sf-btn flex items-center gap-1 rounded-lg border border-[var(--sf-border)] px-2 py-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <RefreshCw className="h-3 w-3" />
          <span>From Canvas</span>
        </button>
      </div>

      <textarea
        data-testid="diagram-code-textarea"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        spellCheck={false}
        onKeyDown={(e) => e.stopPropagation()}
        className="mb-2 flex-1 resize-none rounded-xl border border-[var(--sf-border)] bg-slate-950 p-2.5 font-mono text-[11px] leading-relaxed text-emerald-300 outline-none focus:border-[var(--sf-accent)]"
      />

      <div className="flex items-center justify-between gap-2">
        <label className="flex items-center gap-1.5 text-[11px] text-[var(--sf-text-muted)]">
          <input
            type="checkbox"
            checked={replaceGenerated}
            onChange={(e) => setReplaceGenerated(e.target.checked)}
          />
          Replace prior
        </label>
        <button
          type="button"
          data-testid="apply-code-diagram-btn"
          onClick={applyToCanvas}
          className="sf-btn flex items-center gap-1.5 rounded-xl bg-[var(--sf-accent)] px-3 py-1.5 font-semibold text-white hover:bg-[var(--sf-accent-hover)]"
        >
          <Play className="h-3.5 w-3.5" />
          Render to Canvas
        </button>
      </div>
    </aside>
  );
};
