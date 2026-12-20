export interface IconCatalogEntry {
  id: string;
  name: string;
  pack: 'tabler' | 'lucide';
  category: string;
  body: string;
  width: number;
  height: number;
}

export const ICON_CATEGORIES = [
  'All',
  'UI & Layout',
  'Arrows',
  'Cloud & Dev',
  'Files & Docs',
  'Users & Team',
  'Charts & Data',
  'Security',
  'Media & Comm',
] as const;

let cachedCatalog: IconCatalogEntry[] | null = null;
let loadingPromise: Promise<IconCatalogEntry[]> | null = null;

function inferIconCategory(name: string): string {
  if (/arrow|chevron|corner|move|refresh|repeat|undo|redo|switch|route/.test(name)) return 'Arrows';
  if (/cloud|server|database|cpu|code|terminal|git|api|bug|container|box|plug|webhook/.test(name)) return 'Cloud & Dev';
  if (/file|folder|doc|book|note|clipboard|archive|pdf|csv|page/.test(name)) return 'Files & Docs';
  if (/user|users|person|team|group|contact|badge|face/.test(name)) return 'Users & Team';
  if (/chart|graph|table|analytics|trending|pie|bar|activity|gauge/.test(name)) return 'Charts & Data';
  if (/lock|shield|key|security|fingerprint|eye|alert|ban/.test(name)) return 'Security';
  if (/mail|message|chat|phone|video|camera|mic|music|play|bell|share/.test(name)) return 'Media & Comm';
  return 'UI & Layout';
}

export async function loadIconCatalog(): Promise<IconCatalogEntry[]> {
  if (cachedCatalog) return cachedCatalog;
  if (loadingPromise) return loadingPromise;

  loadingPromise = (async () => {
    const [tablerMod, lucideMod] = await Promise.all([
      import('@iconify-json/tabler/icons.json'),
      import('@iconify-json/lucide/icons.json'),
    ]);

    const entries: IconCatalogEntry[] = [];

    const tablerIcons = tablerMod.icons as Record<string, { body: string; width?: number; height?: number }>;
    for (const [name, data] of Object.entries(tablerIcons)) {
      entries.push({
        id: `tabler:${name}`,
        name,
        pack: 'tabler',
        category: inferIconCategory(name),
        body: data.body,
        width: data.width ?? 24,
        height: data.height ?? 24,
      });
    }

    const lucideIcons = lucideMod.icons as Record<string, { body: string; width?: number; height?: number }>;
    for (const [name, data] of Object.entries(lucideIcons)) {
      entries.push({
        id: `lucide:${name}`,
        name,
        pack: 'lucide',
        category: inferIconCategory(name),
        body: data.body,
        width: data.width ?? 24,
        height: data.height ?? 24,
      });
    }

    cachedCatalog = entries;
    return entries;
  })();

  return loadingPromise;
}

export function filterIconCatalog(
  catalog: IconCatalogEntry[],
  query: string,
  category: string,
  favoritesOnly = false,
  favoriteIds?: Set<string>,
  limit = 160,
): IconCatalogEntry[] {
  const q = query.trim().toLowerCase();
  const out: IconCatalogEntry[] = [];
  for (let i = 0; i < catalog.length; i++) {
    const item = catalog[i];
    if (favoritesOnly && favoriteIds && !favoriteIds.has(item.id)) continue;
    if (category !== 'All' && item.category !== category) continue;
    if (q && !item.name.includes(q) && !item.id.includes(q)) continue;
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}
