import React, { useEffect, useMemo, useState } from 'react';
import { Search, Shapes, Sparkles, Star, X } from 'lucide-react';
import {
  ICON_CATEGORIES,
  filterIconCatalog,
  loadIconCatalog,
  type IconCatalogEntry,
} from '@/core/libraries/iconLibrary';
import {
  SHAPE_CATEGORIES,
  SHAPE_LIBRARY_ITEMS,
  type ShapeCategory,
} from '@/core/libraries/shapeLibraries';
import { createVectorElementFromSvg } from '@/core/serialization/svgImport';
import { loadPreference, savePreference } from '@/persistence/indexedDb';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export const LibraryPanel: React.FC = () => {
  const showLibraryPanel = useAppStore((s) => s.showLibraryPanel);
  const toggleLibraryPanel = useAppStore((s) => s.toggleLibraryPanel);
  const showToast = useAppStore((s) => s.showToast);

  const [tab, setTab] = useState<'shapes' | 'icons'>('shapes');
  const [query, setQuery] = useState('');
  const [shapeCategory, setShapeCategory] = useState<ShapeCategory | 'All'>('All');
  const [iconCategory, setIconCategory] = useState<string>('All');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [iconCatalog, setIconCatalog] = useState<IconCatalogEntry[]>([]);
  const [loadingIcons, setLoadingIcons] = useState(false);

  useEffect(() => {
    void loadPreference<string[]>('favoriteIcons').then((saved) => {
      if (Array.isArray(saved)) setFavoriteIds(new Set(saved));
    });
  }, []);

  useEffect(() => {
    if (!showLibraryPanel || tab !== 'icons' || iconCatalog.length > 0) return;
    setLoadingIcons(true);
    void loadIconCatalog()
      .then((catalog) => {
        setIconCatalog(catalog);
      })
      .finally(() => setLoadingIcons(false));
  }, [showLibraryPanel, tab, iconCatalog.length]);

  const filteredShapes = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SHAPE_LIBRARY_ITEMS.filter((item) => {
      if (favoritesOnly && !favoriteIds.has(item.id)) return false;
      if (shapeCategory !== 'All' && item.category !== shapeCategory) return false;
      if (q) {
        return (
          item.name.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q) ||
          item.tags.some((t) => t.includes(q))
        );
      }
      return true;
    });
  }, [favoritesOnly, favoriteIds, query, shapeCategory]);

  const filteredIcons = useMemo(() => {
    if (tab !== 'icons' || iconCatalog.length === 0) return [];
    return filterIconCatalog(iconCatalog, query, iconCategory, favoritesOnly, favoriteIds, 180);
  }, [tab, iconCatalog, query, iconCategory, favoritesOnly, favoriteIds]);

  if (!showLibraryPanel) return null;

  const toggleFavorite = (id: string) => {
    const next = new Set(favoriteIds);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setFavoriteIds(next);
    void savePreference('favoriteIcons', Array.from(next));
  };

  const getViewportCenter = () => {
    const scene = useSceneStore.getState();
    const vp = scene.getActivePage().viewport;
    return {
      x: (window.innerWidth / 2 - vp.x) / vp.zoom,
      y: (window.innerHeight / 2 - vp.y) / vp.zoom,
    };
  };

  const insertShapeItem = (id: string) => {
    const item = SHAPE_LIBRARY_ITEMS.find((s) => s.id === id);
    if (!item) return;
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const els = item.instantiate(page.id, scene.styleDefaults, getViewportCenter());
    scene.addElements(els, `Insert ${item.name}`, true);
    showToast(`Inserted ${item.name}`);
  };

  const insertIconItem = (icon: IconCatalogEntry) => {
    const scene = useSceneStore.getState();
    const page = scene.getActivePage();
    const svg = `<svg viewBox="0 0 ${icon.width} ${icon.height}">${icon.body}</svg>`;
    const el = createVectorElementFromSvg(svg, page.id, scene.styleDefaults, getViewportCenter(), {
      size: 72,
      name: icon.name,
      iconId: icon.id,
    });
    scene.addElement(el, `Insert icon ${icon.name}`, true);
    showToast(`Inserted ${icon.name}`);
  };

  return (
    <aside
      data-testid="library-panel"
      aria-label="Shape & Icon Libraries"
      className="sf-panel pointer-events-auto fixed top-16 right-2.5 bottom-24 z-30 flex w-[calc(100vw-20px)] flex-col rounded-2xl p-3 text-xs sm:top-20 sm:right-3 sm:bottom-52 sm:z-20 sm:w-80"
    >
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-semibold text-[var(--sf-text)]">
          <Shapes className="h-4 w-4 text-[var(--sf-accent)]" />
          <span>Shape &amp; Icon Library</span>
        </div>
        <button
          type="button"
          onClick={toggleLibraryPanel}
          aria-label="Close library panel"
          className="rounded p-1 hover:bg-[var(--sf-surface-muted)]"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="mb-2 grid grid-cols-2 gap-1 rounded-xl bg-[var(--sf-surface-muted)] p-1">
        <button
          type="button"
          data-testid="library-tab-shapes"
          onClick={() => setTab('shapes')}
          className={`rounded-lg py-1 font-medium ${
            tab === 'shapes'
              ? 'bg-[var(--sf-surface-solid)] text-[var(--sf-text)] shadow-xs'
              : 'text-[var(--sf-text-muted)]'
          }`}
        >
          Diagram Shapes
        </button>
        <button
          type="button"
          data-testid="library-tab-icons"
          onClick={() => setTab('icons')}
          className={`flex items-center justify-center gap-1 rounded-lg py-1 font-medium ${
            tab === 'icons'
              ? 'bg-[var(--sf-surface-solid)] text-[var(--sf-text)] shadow-xs'
              : 'text-[var(--sf-text-muted)]'
          }`}
        >
          <Sparkles className="h-3 w-3" />
          Icons {iconCatalog.length > 0 ? `(${iconCatalog.length.toLocaleString()})` : '(9,352)'}
        </button>
      </div>

      {/* Search & Favorites */}
      <div className="mb-2 flex items-center gap-1.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-[var(--sf-text-muted)]" />
          <input
            type="text"
            data-testid="library-search-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={tab === 'shapes' ? 'Search Flowchart, UML, AWS...' : 'Search 9,352 icons...'}
            className="w-full rounded-lg border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] py-1.5 pr-2 pl-8 text-xs outline-none focus:border-[var(--sf-accent)]"
          />
        </div>
        <button
          type="button"
          title="Filter favorites"
          aria-pressed={favoritesOnly}
          onClick={() => setFavoritesOnly(!favoritesOnly)}
          className={`rounded-lg border p-1.5 ${
            favoritesOnly
              ? 'border-amber-400 bg-amber-50 text-amber-600 dark:bg-amber-950/30'
              : 'border-[var(--sf-border)] text-[var(--sf-text-muted)] hover:bg-[var(--sf-surface-muted)]'
          }`}
        >
          <Star className="h-3.5 w-3.5" fill={favoritesOnly ? 'currentColor' : 'none'} />
        </button>
      </div>

      {/* Categories */}
      <div className="mb-2 flex flex-wrap gap-1">
        {tab === 'shapes' ? (
          <>
            <button
              type="button"
              onClick={() => setShapeCategory('All')}
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                shapeCategory === 'All'
                  ? 'bg-[var(--sf-accent)] text-white'
                  : 'bg-[var(--sf-surface-muted)] text-[var(--sf-text-muted)]'
              }`}
            >
              All
            </button>
            {SHAPE_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setShapeCategory(cat)}
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  shapeCategory === cat
                    ? 'bg-[var(--sf-accent)] text-white'
                    : 'bg-[var(--sf-surface-muted)] text-[var(--sf-text-muted)]'
                }`}
              >
                {cat}
              </button>
            ))}
          </>
        ) : (
          ICON_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setIconCategory(cat)}
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                iconCategory === cat
                  ? 'bg-[var(--sf-accent)] text-white'
                  : 'bg-[var(--sf-surface-muted)] text-[var(--sf-text-muted)]'
              }`}
            >
              {cat}
            </button>
          ))
        )}
      </div>

      {/* Grid Results */}
      <div className="flex-1 overflow-y-auto pr-1">
        {tab === 'shapes' ? (
          <div className="grid grid-cols-3 gap-1.5">
            {filteredShapes.map((item) => (
              <div
                key={item.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(
                    'application/x-sketchforge-library',
                    JSON.stringify({ kind: 'shape', id: item.id }),
                  );
                }}
                className="group relative flex flex-col items-center rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-2 hover:border-[var(--sf-accent)]"
              >
                <button
                  type="button"
                  onClick={() => toggleFavorite(item.id)}
                  aria-label={`Favorite ${item.name}`}
                  className="absolute top-1 right-1 opacity-0 transition-opacity group-hover:opacity-100"
                >
                  <Star
                    className={`h-3 w-3 ${favoriteIds.has(item.id) ? 'text-amber-500 opacity-100' : 'text-[var(--sf-text-muted)]'}`}
                    fill={favoriteIds.has(item.id) ? 'currentColor' : 'none'}
                  />
                </button>
                <button
                  type="button"
                  data-testid={`lib-shape-${item.id}`}
                  onClick={() => insertShapeItem(item.id)}
                  className="flex w-full cursor-pointer flex-col items-center gap-1"
                >
                  <svg viewBox="0 0 24 24" className="h-7 w-7 stroke-current text-[var(--sf-text)]" fill="none" strokeWidth="1.7">
                    <path d={item.previewPath} />
                  </svg>
                  <span className="w-full truncate text-center text-[10px] font-medium text-[var(--sf-text)]">
                    {item.name}
                  </span>
                </button>
              </div>
            ))}
          </div>
        ) : loadingIcons ? (
          <div className="py-10 text-center text-[var(--sf-text-muted)]">Loading 9,352 icons...</div>
        ) : (
          <div className="grid grid-cols-4 gap-1.5">
            {filteredIcons.map((icon) => (
              <div
                key={icon.id}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(
                    'application/x-sketchforge-library',
                    JSON.stringify({
                      kind: 'icon',
                      name: icon.name,
                      iconId: icon.id,
                      width: icon.width,
                      height: icon.height,
                      body: icon.body,
                    }),
                  );
                }}
                className="group relative flex flex-col items-center rounded-xl border border-[var(--sf-border)] bg-[var(--sf-surface-solid)] p-1.5 hover:border-[var(--sf-accent)]"
              >
                <button
                  type="button"
                  onClick={() => toggleFavorite(icon.id)}
                  aria-label={`Favorite ${icon.name}`}
                  className="absolute top-0.5 right-0.5 opacity-0 group-hover:opacity-100"
                >
                  <Star
                    className={`h-2.5 w-2.5 ${favoriteIds.has(icon.id) ? 'text-amber-500' : 'text-[var(--sf-text-muted)]'}`}
                    fill={favoriteIds.has(icon.id) ? 'currentColor' : 'none'}
                  />
                </button>
                <button
                  type="button"
                  title={`${icon.name} (${icon.pack})`}
                  data-testid={`lib-icon-${icon.name}`}
                  onClick={() => insertIconItem(icon)}
                  className="flex w-full cursor-pointer flex-col items-center gap-1"
                >
                  <svg
                    viewBox={`0 0 ${icon.width} ${icon.height}`}
                    className="h-6 w-6 text-[var(--sf-text)]"
                    dangerouslySetInnerHTML={{ __html: icon.body }}
                  />
                  <span className="w-full truncate text-center text-[9px] text-[var(--sf-text-muted)]">
                    {icon.name}
                  </span>
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
};
