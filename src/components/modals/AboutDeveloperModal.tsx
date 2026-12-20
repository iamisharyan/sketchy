import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { Code2, ExternalLink, Github, Globe, Sparkles, User, X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

const DEVELOPER_LINKS = [
  {
    id: 'portfolio',
    label: 'Portfolio',
    handle: 'amisharyan.go-live.me',
    href: 'https://amisharyan.go-live.me',
    description: 'Projects, architecture write-ups & live demos',
    icon: Globe,
    accent: 'from-indigo-500 to-sky-500',
  },
  {
    id: 'github',
    label: 'GitHub',
    handle: 'github.com/iamisharyan',
    href: 'https://github.com/iamisharyan',
    description: 'Open-source repositories & Sketchy source code',
    icon: Github,
    accent: 'from-slate-700 to-slate-900',
  },
  {
    id: 'x',
    label: 'X (Twitter)',
    handle: '@iamisharyan',
    href: 'https://x.com/iamisharyan',
    description: 'Updates, engineering notes & product builds',
    icon: Code2,
    accent: 'from-sky-500 to-blue-600',
  },
] as const;

export const DeveloperCard: React.FC = () => {
  return (
    <div
      data-testid="developer-card"
      className="space-y-4 rounded-2xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-4"
    >
      {/* Profile Hero Card */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-gradient-to-br from-indigo-500/12 via-sky-500/10 to-transparent p-3.5 border border-[var(--sf-accent)]/20">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-sky-500 text-lg font-extrabold text-white shadow-md">
            A
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[var(--sf-text)]">Aryan</h3>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--sf-accent-soft)] px-2 py-0.5 text-[10px] font-semibold text-[var(--sf-accent)]">
                <Sparkles className="h-2.5 w-2.5" /> Creator
              </span>
            </div>
            <p className="mt-0.5 text-[11px] text-[var(--sf-text-muted)]">
              @iamisharyan • Builder of Sketchy
            </p>
          </div>
        </div>

        <a
          href="https://github.com/iamisharyan/sketchy"
          target="_blank"
          rel="noopener noreferrer"
          className="sf-btn inline-flex items-center gap-1.5 rounded-lg bg-[var(--sf-accent)] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-90"
        >
          <Github className="h-3.5 w-3.5" />
          Star on GitHub
        </a>
      </div>

      <p className="text-[11px] leading-relaxed text-[var(--sf-text-muted)]">
        Sketchy is an open-source, local-first infinite whiteboard and engineering diagramming
        studio designed for speed, hand-drawn expressiveness, and privacy-first collaboration.
      </p>

      {/* Profile Links Grid */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        {DEVELOPER_LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <a
              key={item.id}
              data-testid={`dev-link-${item.id}`}
              href={item.href}
              target="_blank"
              rel="noopener noreferrer"
              className="sf-btn group flex flex-col justify-between rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-muted)]/35 p-3 transition hover:border-[var(--sf-accent)] hover:bg-[var(--sf-accent-soft)]/40"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br ${item.accent} text-white shadow-xs`}
                >
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <ExternalLink className="h-3.5 w-3.5 text-[var(--sf-text-muted)] opacity-60 transition group-hover:text-[var(--sf-accent)] group-hover:opacity-100" />
              </div>
              <div className="mt-2.5">
                <div className="text-xs font-bold text-[var(--sf-text)] group-hover:text-[var(--sf-accent)]">
                  {item.label}
                </div>
                <div className="mt-0.5 truncate font-mono text-[10px] text-[var(--sf-text)]">
                  {item.handle}
                </div>
                <p className="mt-1 text-[10px] leading-snug text-[var(--sf-text-muted)]">
                  {item.description}
                </p>
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
};

export const AboutDeveloperModal: React.FC = () => {
  const open = useAppStore((s) => s.aboutModalOpen);
  const setOpen = useAppStore((s) => s.setAboutModalOpen);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs" />
        <Dialog.Content
          data-testid="about-developer-modal"
          aria-describedby={undefined}
          className="sf-panel sf-animate fixed top-1/2 left-1/2 z-50 max-h-[88vh] w-[94vw] max-w-xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-5 text-xs"
        >
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="flex items-center gap-2 text-sm font-bold">
              <User className="h-4 w-4 text-[var(--sf-accent)]" />
              About Developer
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="rounded-lg p-1 hover:bg-[var(--sf-surface-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <DeveloperCard />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
