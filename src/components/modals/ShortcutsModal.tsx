import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';

const SHORTCUT_GROUPS = [
  {
    title: 'Tools',
    items: [
      ['Select', 'V'],
      ['Hand (Pan)', 'H or Space+Drag'],
      ['Rectangle / Rounded', 'R / Shift+R'],
      ['Ellipse / Diamond', 'O / D'],
      ['Triangle / Polygon / Star', 'Y / G / S'],
      ['Line / Arrow / Connector', 'L / A / C'],
      ['Pen / Highlighter', 'P / M'],
      ['Text / Eraser / Laser', 'T / E / K'],
      ['Frame / Image', 'F / I'],
    ],
  },
  {
    title: 'Canvas & Editing',
    items: [
      ['Command Palette', 'Ctrl/Cmd + K'],
      ['Undo / Redo', 'Ctrl+Z / Ctrl+Y'],
      ['Copy / Cut / Paste', 'Ctrl+C / X / V'],
      ['Duplicate Selection', 'Ctrl+D or Alt+Drag'],
      ['Group / Ungroup', 'Ctrl+G / Ctrl+Shift+G'],
      ['Zoom to Fit / Selection', 'Shift+1 / Shift+2'],
      ['Zoom 100% / In / Out', 'Ctrl+0 / + / -'],
      ['Lock / Unlock', 'Ctrl+Shift+L'],
      ['Delete Selected', 'Del or Backspace'],
    ],
  },
];

export const ShortcutsModal: React.FC = () => {
  const open = useAppStore((s) => s.shortcutsModalOpen);
  const setOpen = useAppStore((s) => s.setShortcutsModalOpen);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/35 backdrop-blur-xs" />
        <Dialog.Content
          aria-describedby={undefined}
          className="sf-panel fixed top-1/2 left-1/2 z-50 w-[92vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 rounded-2xl p-5"
        >
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="text-base font-bold text-[var(--sf-text)]">
              Keyboard Shortcuts
            </Dialog.Title>
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Close shortcuts"
                className="rounded-lg p-1.5 text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>
          <div className="grid gap-5 sm:grid-cols-2">
            {SHORTCUT_GROUPS.map((grp) => (
              <div key={grp.title}>
                <h3 className="mb-2 text-xs font-semibold tracking-wider text-[var(--sf-text-muted)] uppercase">
                  {grp.title}
                </h3>
                <div className="space-y-1.5">
                  {grp.items.map(([label, keys]) => (
                    <div
                      key={label}
                      className="flex items-center justify-between rounded-lg bg-[var(--sf-surface-muted)]/60 px-2.5 py-1.5 text-xs"
                    >
                      <span>{label}</span>
                      <kbd className="rounded bg-[var(--sf-surface-solid)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--sf-text-muted)] shadow-xs">
                        {keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
