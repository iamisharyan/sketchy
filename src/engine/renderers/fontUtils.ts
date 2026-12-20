const loadedGoogleFonts = new Set<string>();

export const BUILTIN_FONTS: { id: string; label: string; stack: string }[] = [
  {
    id: 'hand',
    label: 'Hand-drawn',
    stack: '"Patrick Hand", "Caveat", "Segoe Print", "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", cursive, sans-serif',
  },
  {
    id: 'sans',
    label: 'Clean Sans',
    stack: '"Inter", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif',
  },
  {
    id: 'serif',
    label: 'Editorial Serif',
    stack: '"Merriweather", Georgia, Cambria, "Times New Roman", "Apple Color Emoji", "Segoe UI Emoji", serif',
  },
  {
    id: 'mono',
    label: 'Monospace',
    stack: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, "Apple Color Emoji", "Segoe UI Emoji", monospace',
  },
];

export const GOOGLE_FONT_CATALOG: string[] = [
  'Patrick Hand',
  'Caveat',
  'Architects Daughter',
  'Kalam',
  'Inter',
  'Plus Jakarta Sans',
  'Poppins',
  'Roboto',
  'Space Grotesk',
  'Merriweather',
  'Playfair Display',
  'Lora',
  'JetBrains Mono',
  'Fira Code',
  'Cairo',
  'Noto Sans Arabic',
  'Noto Sans Devanagari',
];

export function ensureGoogleFontLoaded(fontName: string): void {
  if (typeof document === 'undefined') return;
  const builtin = BUILTIN_FONTS.find((f) => f.id === fontName);
  if (builtin || loadedGoogleFonts.has(fontName)) return;
  loadedGoogleFonts.add(fontName);
  const encoded = encodeURIComponent(fontName).replace(/%20/g, '+');
  const id = `sf-gfont-${fontName.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id;
  link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encoded}:wght@400;500;600;700&display=swap`;
  document.head.appendChild(link);
}

export function resolveFontStack(fontFamily: string): string {
  const builtin = BUILTIN_FONTS.find((f) => f.id === fontFamily);
  if (builtin) return builtin.stack;
  ensureGoogleFontLoaded(fontFamily);
  return `"${fontFamily}", "Inter", system-ui, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`;
}
