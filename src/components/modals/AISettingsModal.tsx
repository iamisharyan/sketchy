import React, { useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { CheckCircle2, KeyRound, ShieldCheck, X } from 'lucide-react';
import type { AIProviderId } from '@/types/ai';
import { testAIProviderConnection } from '@/ai/providers';
import { useAIStore } from '@/store/useAIStore';
import { useAppStore } from '@/store/useAppStore';

const PROVIDERS: { id: AIProviderId; label: string }[] = [
  { id: 'gemini', label: 'Google Gemini' },
  { id: 'pollinations', label: 'Pollinations AI' },
  { id: 'openai', label: 'OpenAI' },
  { id: 'anthropic', label: 'Anthropic Claude' },
  { id: 'ollama', label: 'Local Ollama' },
];

export const AISettingsModal: React.FC = () => {
  const open = useAppStore((s) => s.aiSettingsModalOpen);
  const setOpen = useAppStore((s) => s.setAiSettingsModalOpen);
  const settings = useAIStore((s) => s.settings);
  const updateSettings = useAIStore((s) => s.updateSettings);

  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<string | null>(null);

  const runTest = async () => {
    setTesting(true);
    setTestResult(null);
    try {
      const res = await testAIProviderConnection(settings);
      setTestResult(`Success: ${res}`);
    } catch (err) {
      setTestResult(err instanceof Error ? err.message : 'Connection failed');
    } finally {
      setTesting(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs" />
        <Dialog.Content
          data-testid="ai-settings-modal"
          aria-describedby={undefined}
          className="sf-panel fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl p-5 text-xs"
        >
          <div className="mb-3 flex items-center justify-between">
            <Dialog.Title className="flex items-center gap-2 text-sm font-bold">
              <KeyRound className="h-4 w-4 text-[var(--sf-accent)]" />
              BYOK AI Settings
            </Dialog.Title>
            <Dialog.Close asChild>
              <button type="button" aria-label="Close" className="rounded p-1 hover:bg-[var(--sf-surface-muted)]">
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mb-4 flex items-start gap-2 rounded-xl bg-emerald-50 p-2.5 text-[11px] text-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              Your API keys stay strictly in your browser&apos;s localStorage and call your chosen
              provider directly. Sketchy never sees or proxies your keys.
            </span>
          </div>

          <div className="mb-3 grid grid-cols-2 gap-1.5">
            {PROVIDERS.map((p) => (
              <button
                key={p.id}
                type="button"
                data-testid={`ai-provider-${p.id}`}
                onClick={() => updateSettings({ provider: p.id })}
                className={`rounded-xl border py-2 font-medium ${
                  settings.provider === p.id
                    ? 'border-[var(--sf-accent)] bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                    : 'border-[var(--sf-border)] hover:bg-[var(--sf-surface-muted)]'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {settings.provider === 'gemini' && (
            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">Gemini API Key</span>
                <input
                  type="password"
                  data-testid="ai-key-input"
                  value={settings.geminiKey}
                  onChange={(e) => updateSettings({ geminiKey: e.target.value })}
                  placeholder="AIza..."
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">Model</span>
                <input
                  type="text"
                  value={settings.geminiModel}
                  onChange={(e) => updateSettings({ geminiModel: e.target.value })}
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                />
              </label>
            </div>
          )}

          {settings.provider === 'pollinations' && (
            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">
                  Pollinations API Key (pk_ / sk_, optional for free tier)
                </span>
                <input
                  type="password"
                  data-testid="ai-key-input"
                  value={settings.pollinationsKey}
                  onChange={(e) => updateSettings({ pollinationsKey: e.target.value })}
                  placeholder="pk_... or sk_... (from enter.pollinations.ai)"
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--sf-text-muted)]">Text Model</span>
                  <input
                    type="text"
                    value={settings.pollinationsModel}
                    onChange={(e) => updateSettings({ pollinationsModel: e.target.value })}
                    placeholder="openai"
                    className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="font-semibold text-[var(--sf-text-muted)]">Image Model</span>
                  <input
                    type="text"
                    value={settings.pollinationsImageModel}
                    onChange={(e) => updateSettings({ pollinationsImageModel: e.target.value })}
                    placeholder="flux"
                    className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                  />
                </label>
              </div>
            </div>
          )}

          {settings.provider === 'openai' && (
            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">OpenAI API Key</span>
                <input
                  type="password"
                  data-testid="ai-key-input"
                  value={settings.openaiKey}
                  onChange={(e) => updateSettings({ openaiKey: e.target.value })}
                  placeholder="sk-..."
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">Base URL</span>
                <input
                  type="url"
                  value={settings.openaiBaseUrl}
                  onChange={(e) => updateSettings({ openaiBaseUrl: e.target.value })}
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">Model</span>
                <input
                  type="text"
                  value={settings.openaiModel}
                  onChange={(e) => updateSettings({ openaiModel: e.target.value })}
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                />
              </label>
            </div>
          )}

          {settings.provider === 'anthropic' && (
            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">Anthropic API Key</span>
                <input
                  type="password"
                  data-testid="ai-key-input"
                  value={settings.anthropicKey}
                  onChange={(e) => updateSettings({ anthropicKey: e.target.value })}
                  placeholder="sk-ant-..."
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">Model</span>
                <input
                  type="text"
                  value={settings.anthropicModel}
                  onChange={(e) => updateSettings({ anthropicModel: e.target.value })}
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                />
              </label>
            </div>
          )}

          {settings.provider === 'ollama' && (
            <div className="space-y-2.5">
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">Ollama Endpoint URL</span>
                <input
                  type="url"
                  data-testid="ai-key-input"
                  value={settings.ollamaUrl}
                  onChange={(e) => updateSettings({ ollamaUrl: e.target.value })}
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="font-semibold text-[var(--sf-text-muted)]">Model</span>
                <input
                  type="text"
                  value={settings.ollamaModel}
                  onChange={(e) => updateSettings({ ollamaModel: e.target.value })}
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none"
                />
              </label>
            </div>
          )}

          {testResult && (
            <div className="mt-3 rounded-xl bg-[var(--sf-surface-muted)] p-2 text-[11px]">
              {testResult}
            </div>
          )}

          <div className="mt-4 flex items-center justify-between">
            <button
              type="button"
              disabled={testing}
              onClick={runTest}
              className="sf-btn rounded-xl border border-[var(--sf-border)] px-3 py-1.5 font-medium hover:bg-[var(--sf-surface-muted)] disabled:opacity-50"
            >
              {testing ? 'Testing...' : 'Test Connection'}
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="sf-btn flex items-center gap-1 rounded-xl bg-[var(--sf-accent)] px-4 py-1.5 font-semibold text-white hover:bg-[var(--sf-accent-hover)]"
            >
              <CheckCircle2 className="h-3.5 w-3.5" /> Save
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
