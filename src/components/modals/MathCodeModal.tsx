import React, { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import katex from 'katex';
import { Code2, Globe, Sigma, X } from 'lucide-react';
import type { CodeElement, EmbedElement, MathElement } from '@/types/elements';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

const CODE_LANGUAGES = [
  'typescript',
  'javascript',
  'python',
  'rust',
  'go',
  'sql',
  'json',
  'bash',
];

export const MathCodeModal: React.FC = () => {
  const editId = useAppStore((s) => s.mathCodeEditElementId);
  const setEditId = useAppStore((s) => s.setMathCodeEditElementId);

  const activePage = useSceneStore((s) =>
    s.document.pages.find((p) => p.id === s.document.activePageId) ?? s.document.pages[0],
  );
  const updateElements = useSceneStore((s) => s.updateElements);

  const el = editId ? activePage.elements[editId] : null;
  const isCode = el?.type === 'code';
  const isMath = el?.type === 'math';

  const [codeText, setCodeText] = useState('');
  const [language, setLanguage] = useState('typescript');
  const [showLineNumbers, setShowLineNumbers] = useState(true);
  const [codeTheme, setCodeTheme] = useState<'dark' | 'light'>('dark');

  const [latex, setLatex] = useState('');
  const [mathFontSize, setMathFontSize] = useState(22);

  useEffect(() => {
    if (!el) return;
    if (el.type === 'code') {
      setCodeText(el.code);
      setLanguage(el.language);
      setShowLineNumbers(el.showLineNumbers);
      setCodeTheme(el.theme);
    } else if (el.type === 'math') {
      setLatex(el.latex);
      setMathFontSize(el.fontSize);
    }
  }, [el]);

  if (!isCode && !isMath) return null;

  const save = () => {
    if (!el) return;
    if (el.type === 'code') {
      const lines = codeText.split('\n');
      const next: CodeElement = {
        ...el,
        code: codeText,
        language,
        showLineNumbers,
        theme: codeTheme,
        height: Math.max(120, lines.length * 20 + 52),
      };
      updateElements([next], 'Edit code block');
    } else if (el.type === 'math') {
      const next: MathElement = {
        ...el,
        latex,
        fontSize: mathFontSize,
      };
      updateElements([next], 'Edit math formula');
    }
    setEditId(null);
  };

  const mathPreviewHtml = isMath
    ? katex.renderToString(latex || 'E = mc^2', { throwOnError: false, output: 'mathml', displayMode: true })
    : '';

  return (
    <Dialog.Root open={Boolean(el)} onOpenChange={(o) => !o && setEditId(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs" />
        <Dialog.Content
          aria-describedby={undefined}
          className="sf-panel fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-2xl p-5 text-xs"
        >
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="flex items-center gap-2 text-sm font-bold">
              {isCode ? <Code2 className="h-4 w-4 text-[var(--sf-accent)]" /> : <Sigma className="h-4 w-4 text-[var(--sf-accent)]" />}
              {isCode ? 'Edit Code Block' : 'Edit LaTeX Formula'}
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded p-1 hover:bg-[var(--sf-surface-muted)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          {isCode ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Language"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2 py-1"
                >
                  {CODE_LANGUAGES.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>
                <label className="flex items-center gap-1">
                  <input
                    type="checkbox"
                    checked={showLineNumbers}
                    onChange={(e) => setShowLineNumbers(e.target.checked)}
                  />
                  Line numbers
                </label>
                <select
                  aria-label="Code theme"
                  value={codeTheme}
                  onChange={(e) => setCodeTheme(e.target.value as 'dark' | 'light')}
                  className="rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2 py-1"
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
              </div>
              <textarea
                rows={10}
                value={codeText}
                onChange={(e) => setCodeText(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                className="w-full rounded-xl border border-[var(--sf-border)] bg-slate-950 p-3 font-mono text-xs text-slate-100 outline-none"
              />
            </div>
          ) : (
            <div className="space-y-3">
              <textarea
                rows={3}
                value={latex}
                onChange={(e) => setLatex(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                placeholder="e.g. \int_{0}^{\infty} e^{-x^2}\,dx = \frac{\sqrt{\pi}}{2}"
                className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-2.5 font-mono text-xs outline-none"
              />
              <div className="flex items-center justify-between">
                <span>Font size</span>
                <input
                  type="number"
                  min={12}
                  max={64}
                  value={mathFontSize}
                  onChange={(e) => setMathFontSize(Math.max(12, Number(e.target.value) || 20))}
                  className="w-16 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2 py-1 text-center"
                />
              </div>
              <div
                className="flex min-h-[72px] items-center justify-center rounded-xl border border-[var(--sf-border)] bg-white p-4 text-lg text-slate-900"
                dangerouslySetInnerHTML={{ __html: mathPreviewHtml }}
              />
            </div>
          )}

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditId(null)}
              className="rounded-xl border border-[var(--sf-border)] px-3 py-1.5 hover:bg-[var(--sf-surface-muted)]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={save}
              className="sf-btn rounded-xl bg-[var(--sf-accent)] px-4 py-1.5 font-semibold text-white hover:bg-[var(--sf-accent-hover)]"
            >
              Apply
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

export const EmbedModal: React.FC = () => {
  const open = useAppStore((s) => s.embedModalOpen);
  const setOpen = useAppStore((s) => s.setEmbedModalOpen);
  const [url, setUrl] = useState('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  const [title, setTitle] = useState('Embedded Video / Site');

  const insertEmbed = () => {
    const trimmed = url.trim();
    if (!trimmed) return;
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const vp = page.viewport;
    const cx = (window.innerWidth / 2 - vp.x) / vp.zoom;
    const cy = (window.innerHeight / 2 - vp.y) / vp.zoom;
    const provider: EmbedElement['provider'] = trimmed.includes('youtu')
      ? 'youtube'
      : trimmed.includes('loom.com')
        ? 'loom'
        : 'web';

    const el: EmbedElement = {
      ...createBaseElementProps(page.id, scene.styleDefaults, {
        x: cx - 220,
        y: cy - 140,
        width: 440,
        height: 280,
        fillColor: '#0f172a',
        fillStyle: 'solid',
        roughness: 0,
      }),
      type: 'embed',
      url: trimmed,
      provider,
      title: title.trim() || trimmed,
      interactive: false,
    };
    scene.addElement(el, 'Insert embed', true);
    setOpen(false);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs" />
        <Dialog.Content
          aria-describedby={undefined}
          className="sf-panel fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl p-5 text-xs"
        >
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="flex items-center gap-2 text-sm font-bold">
              <Globe className="h-4 w-4 text-[var(--sf-accent)]" />
              Embed Website / YouTube / Loom
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded p-1 hover:bg-[var(--sf-surface-muted)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="space-y-3">
            <label className="block space-y-1">
              <span className="font-semibold text-[var(--sf-text-muted)]">URL (YouTube, Loom, or HTTPS site)</span>
              <input
                type="url"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="font-semibold text-[var(--sf-text-muted)]">Card Title</span>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
                className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
              />
            </label>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={insertEmbed}
              className="sf-btn rounded-xl bg-[var(--sf-accent)] px-4 py-1.5 font-semibold text-white hover:bg-[var(--sf-accent-hover)]"
            >
              Insert Embed
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
