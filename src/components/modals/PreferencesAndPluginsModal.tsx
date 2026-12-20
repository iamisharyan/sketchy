import React, { useEffect, useState } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Switch from '@radix-ui/react-switch';
import * as Tabs from '@radix-ui/react-tabs';
import {
  Accessibility,
  Compass,
  Globe,
  Monitor,
  Moon,
  Play,
  Plug,
  Plus,
  Sun,
  User,
  X,
} from 'lucide-react';
import { DeveloperCard } from '@/components/modals/AboutDeveloperModal';
import { createBaseElementProps } from '@/core/geometry/elementOps';
import { getTranslations, LANGUAGES } from '@/i18n';
import type { LanguageCode } from '@/i18n/locales';
import { pluginRegistry } from '@/plugins/PluginRegistry';
import { savePreference } from '@/persistence/indexedDb';
import { useAppStore, type ThemeMode } from '@/store/useAppStore';
import { DEFAULT_STYLE, useSceneStore } from '@/store/useSceneStore';

export const PreferencesAndPluginsModal: React.FC = () => {
  const open = useAppStore((s) => s.preferencesModalOpen);
  const setOpen = useAppStore((s) => s.setPreferencesModalOpen);
  const theme = useAppStore((s) => s.theme);
  const setTheme = useAppStore((s) => s.setTheme);
  const language = useAppStore((s) => s.language);
  const setLanguage = useAppStore((s) => s.setLanguage);
  const highContrast = useAppStore((s) => s.highContrast);
  const setHighContrast = useAppStore((s) => s.setHighContrast);
  const reducedMotion = useAppStore((s) => s.reducedMotion);
  const setReducedMotion = useAppStore((s) => s.setReducedMotion);
  const colorBlindPalette = useAppStore((s) => s.colorBlindPalette);
  const setColorBlindPalette = useAppStore((s) => s.setColorBlindPalette);
  const startTour = useAppStore((s) => s.startTour);
  const setWelcomeOpen = useAppStore((s) => s.setWelcomeModalOpen);
  const showToast = useAppStore((s) => s.showToast);

  const addElements = useSceneStore((s) => s.addElements);
  const getActivePage = useSceneStore((s) => s.getActivePage);

  const t = getTranslations(language);

  const [plugins, setPlugins] = useState(() => pluginRegistry.list());
  const [customPluginName, setCustomPluginName] = useState('');
  const [customBadgeText, setCustomBadgeText] = useState('Approved ✓');

  useEffect(() => {
    setPlugins(pluginRegistry.list());
    return pluginRegistry.subscribe(() => setPlugins(pluginRegistry.list()));
  }, []);

  const persistPrefs = (patch: Record<string, unknown>) => {
    void savePreference('ui-prefs', {
      theme,
      language,
      highContrast,
      reducedMotion,
      colorBlindPalette,
      ...patch,
    });
  };

  const handleRegisterCustomStampPlugin = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customPluginName.trim() || 'Custom Stamp Pack';
    const stampLabel = customBadgeText.trim() || 'Stamped';
    const id = `custom.${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    pluginRegistry.register({
      id,
      name,
      version: '1.0.0',
      description: `User-registered stamp tool inserting "${stampLabel}" badges.`,
      tools: [
        {
          id: `${id}.tool`,
          label: `Insert "${stampLabel}" Badge`,
          onActivate: ({ addElements: add, activePage }) => {
            const badge = {
              ...createBaseElementProps(activePage.id, DEFAULT_STYLE, {
                x: (window.innerWidth / 2 - activePage.viewport.x) / activePage.viewport.zoom - 75,
                y: (window.innerHeight / 2 - activePage.viewport.y) / activePage.viewport.zoom - 26,
                width: 150,
                height: 52,
                fillColor: '#dcfce7',
                fillStyle: 'solid' as const,
                strokeColor: '#15803d',
                roughness: 0.4,
                cornerRadius: 26,
              }),
              type: 'rounded-rectangle' as const,
              boundText: {
                text: stampLabel,
                fontFamily: 'sans',
                fontSize: 16,
                textColor: '#14532d',
                textAlign: 'center' as const,
                verticalAlign: 'middle' as const,
                lineHeight: 1.2,
              },
            };
            add([badge], `Plugin: ${stampLabel}`);
          },
        },
      ],
    });
    setCustomPluginName('');
    showToast(`Registered plugin "${name}"`);
  };

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs" />
        <Dialog.Content
          data-testid="preferences-modal"
          aria-describedby={undefined}
          className="sf-panel sf-animate fixed top-1/2 left-1/2 z-50 max-h-[86vh] w-[94vw] max-w-2xl -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl p-5 text-xs"
        >
          <div className="mb-4 flex items-center justify-between">
            <Dialog.Title className="flex items-center gap-2 text-sm font-bold">
              <Accessibility className="h-4 w-4 text-[var(--sf-accent)]" />
              {t.accessibility}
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

          <Tabs.Root defaultValue="general">
            <Tabs.List className="mb-4 flex gap-1 rounded-xl bg-[var(--sf-surface-muted)] p-1">
              <Tabs.Trigger
                value="general"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-medium data-[state=active]:bg-[var(--sf-surface-solid)] data-[state=active]:shadow-xs"
              >
                <Globe className="h-3.5 w-3.5" />
                {t.theme} &amp; {t.language}
              </Tabs.Trigger>
              <Tabs.Trigger
                value="a11y"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-medium data-[state=active]:bg-[var(--sf-surface-solid)] data-[state=active]:shadow-xs"
              >
                <Accessibility className="h-3.5 w-3.5" />
                Accessibility
              </Tabs.Trigger>
              <Tabs.Trigger
                value="plugins"
                data-testid="tab-plugins"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-medium data-[state=active]:bg-[var(--sf-surface-solid)] data-[state=active]:shadow-xs"
              >
                <Plug className="h-3.5 w-3.5" />
                {t.plugins} ({plugins.length})
              </Tabs.Trigger>
              <Tabs.Trigger
                value="developer"
                data-testid="tab-developer"
                className="flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 font-medium data-[state=active]:bg-[var(--sf-surface-solid)] data-[state=active]:shadow-xs"
              >
                <User className="h-3.5 w-3.5" />
                Developer
              </Tabs.Trigger>
            </Tabs.List>

            <Tabs.Content value="general" className="space-y-4">
              <div>
                <div className="mb-2 font-semibold">{t.theme}</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" /> },
                      { id: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" /> },
                      { id: 'system', label: 'System', icon: <Monitor className="h-3.5 w-3.5" /> },
                    ] as { id: ThemeMode; label: string; icon: React.ReactNode }[]
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      data-testid={`pref-theme-${item.id}`}
                      onClick={() => {
                        setTheme(item.id);
                        persistPrefs({ theme: item.id });
                      }}
                      className={`sf-btn flex items-center justify-center gap-1.5 rounded-xl border py-2 font-medium ${
                        theme === item.id
                          ? 'border-[var(--sf-accent)] bg-[var(--sf-accent-soft)] text-[var(--sf-accent)]'
                          : 'border-[var(--sf-border)] hover:bg-[var(--sf-surface-muted)]'
                      }`}
                    >
                      {item.icon}
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="sf-lang-select" className="mb-2 block font-semibold">
                  {t.language} (RTL supported for Arabic)
                </label>
                <select
                  id="sf-lang-select"
                  data-testid="language-select"
                  value={language}
                  onChange={(e) => {
                    const nextLang = e.target.value as LanguageCode;
                    setLanguage(nextLang);
                    persistPrefs({ language: nextLang });
                    showToast(`Language: ${LANGUAGES.find((l) => l.code === nextLang)?.label ?? nextLang}`);
                  }}
                  className="w-full rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-3 py-2 outline-none focus:border-[var(--sf-accent)]"
                >
                  {LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label} {lang.dir === 'rtl' ? '— RTL' : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[var(--sf-border)] pt-3">
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    setWelcomeOpen(true);
                  }}
                  className="sf-btn rounded-lg border border-[var(--sf-border)] px-3 py-1.5 font-medium hover:bg-[var(--sf-surface-muted)]"
                >
                  {t.templates}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false);
                    startTour();
                  }}
                  className="sf-btn flex items-center gap-1.5 rounded-lg border border-[var(--sf-border)] px-3 py-1.5 font-medium hover:bg-[var(--sf-surface-muted)]"
                >
                  <Compass className="h-3.5 w-3.5 text-[var(--sf-accent)]" />
                  {t.startTour}
                </button>
              </div>
            </Tabs.Content>

            <Tabs.Content value="a11y" className="space-y-3">
              {[
                {
                  id: 'switch-high-contrast',
                  label: t.highContrast,
                  desc: 'Maximizes border and text contrast across panels and toolbars.',
                  checked: highContrast,
                  onChange: (val: boolean) => {
                    setHighContrast(val);
                    persistPrefs({ highContrast: val });
                  },
                },
                {
                  id: 'switch-reduced-motion',
                  label: t.reducedMotion,
                  desc: 'Disables non-essential micro-animations and smooth zoom easing.',
                  checked: reducedMotion,
                  onChange: (val: boolean) => {
                    setReducedMotion(val);
                    persistPrefs({ reducedMotion: val });
                  },
                },
                {
                  id: 'switch-color-blind',
                  label: t.colorBlindPalette,
                  desc: 'Switches canvas stroke & fill swatches to the Okabe-Ito color-blind-safe set.',
                  checked: colorBlindPalette,
                  onChange: (val: boolean) => {
                    setColorBlindPalette(val);
                    persistPrefs({ colorBlindPalette: val });
                  },
                },
              ].map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-4 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-3"
                >
                  <div>
                    <div className="font-semibold">{row.label}</div>
                    <p className="mt-0.5 text-[11px] text-[var(--sf-text-muted)]">{row.desc}</p>
                  </div>
                  <Switch.Root
                    id={row.id}
                    data-testid={row.id}
                    checked={row.checked}
                    onCheckedChange={row.onChange}
                    aria-label={row.label}
                    className="relative h-5 w-9 shrink-0 rounded-full bg-[var(--sf-border)] transition data-[state=checked]:bg-[var(--sf-accent)]"
                  >
                    <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow-xs transition-transform data-[state=checked]:translate-x-4" />
                  </Switch.Root>
                </div>
              ))}
            </Tabs.Content>

            <Tabs.Content value="plugins" className="space-y-4">
              <div className="space-y-2">
                {plugins.map(({ plugin, enabled }) => (
                  <div
                    key={plugin.id}
                    data-testid={`plugin-item-${plugin.id}`}
                    className="flex flex-col gap-2 rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2 font-semibold">
                          <span>{plugin.name}</span>
                          <span className="rounded bg-[var(--sf-surface-muted)] px-1.5 py-0.5 text-[10px] text-[var(--sf-text-muted)]">
                            v{plugin.version}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[var(--sf-text-muted)]">
                          {plugin.description}
                        </p>
                      </div>
                      <Switch.Root
                        checked={enabled}
                        onCheckedChange={(val) => pluginRegistry.setEnabled(plugin.id, val)}
                        aria-label={`Enable ${plugin.name}`}
                        className="relative h-5 w-9 shrink-0 rounded-full bg-[var(--sf-border)] transition data-[state=checked]:bg-[var(--sf-accent)]"
                      >
                        <Switch.Thumb className="block h-4 w-4 translate-x-0.5 rounded-full bg-white shadow-xs transition-transform data-[state=checked]:translate-x-4" />
                      </Switch.Root>
                    </div>

                    {enabled && plugin.tools && plugin.tools.length > 0 && (
                      <div className="flex flex-wrap gap-1.5">
                        {plugin.tools.map((tool) => (
                          <button
                            key={tool.id}
                            type="button"
                            data-testid={`run-plugin-tool-${tool.id}`}
                            onClick={() => {
                              tool.onActivate({
                                addElements,
                                activePage: getActivePage(),
                              });
                              setOpen(false);
                              showToast(`Ran ${tool.label}`);
                            }}
                            className="sf-btn flex items-center gap-1 rounded-lg bg-[var(--sf-accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--sf-accent)] hover:opacity-90"
                          >
                            <Play className="h-3 w-3" />
                            {tool.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={handleRegisterCustomStampPlugin}
                className="space-y-2 rounded-xl border border-dashed border-[var(--sf-border)] p-3"
              >
                <div className="font-semibold">Quick-Register Custom Stamp Plugin</div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    value={customPluginName}
                    onChange={(e) => setCustomPluginName(e.target.value)}
                    placeholder="Plugin name (e.g. Sprint Badges)"
                    className="flex-1 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2.5 py-1.5 outline-none"
                  />
                  <input
                    type="text"
                    value={customBadgeText}
                    onChange={(e) => setCustomBadgeText(e.target.value)}
                    placeholder="Badge label"
                    className="w-36 rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] px-2.5 py-1.5 outline-none"
                  />
                  <button
                    type="submit"
                    className="sf-btn flex items-center gap-1 rounded-lg bg-[var(--sf-accent)] px-3 py-1.5 font-semibold text-white hover:opacity-90"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Register
                  </button>
                </div>
              </form>
            </Tabs.Content>

            <Tabs.Content value="developer">
              <DeveloperCard />
            </Tabs.Content>
          </Tabs.Root>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};
