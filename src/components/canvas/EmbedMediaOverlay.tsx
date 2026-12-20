import React from 'react';
import { ExternalLink, X } from 'lucide-react';
import type { EmbedElement } from '@/types/elements';
import { useSceneStore } from '@/store/useSceneStore';

function toEmbedIframeUrl(rawUrl: string): string {
  try {
    const u = new URL(rawUrl);
    if (u.hostname.includes('youtube.com') && u.searchParams.get('v')) {
      return `https://www.youtube.com/embed/${u.searchParams.get('v')}`;
    }
    if (u.hostname === 'youtu.be') {
      return `https://www.youtube.com/embed/${u.pathname.slice(1)}`;
    }
    if (u.hostname.includes('loom.com') && u.pathname.includes('/share/')) {
      return rawUrl.replace('/share/', '/embed/');
    }
    return rawUrl;
  } catch {
    return rawUrl;
  }
}

export const EmbedMediaOverlay: React.FC = () => {
  const activePage = useSceneStore((s) =>
    s.document.pages.find((p) => p.id === s.document.activePageId) ?? s.document.pages[0],
  );
  const updateElements = useSceneStore((s) => s.updateElements);
  const vp = activePage.viewport;

  const activeEmbeds = activePage.elementOrder
    .map((id) => activePage.elements[id])
    .filter(
      (el): el is EmbedElement =>
        Boolean(el && !el.isDeleted && el.visible && el.type === 'embed' && el.interactive),
    );

  if (activeEmbeds.length === 0) return null;

  return (
    <>
      {activeEmbeds.map((el) => {
        const sx = el.x * vp.zoom + vp.x;
        const sy = el.y * vp.zoom + vp.y;
        const sw = el.width * vp.zoom;
        const sh = el.height * vp.zoom;
        const headerH = 32 * vp.zoom;
        const iframeUrl = toEmbedIframeUrl(el.url);

        return (
          <div
            key={el.id}
            style={{ left: sx, top: sy, width: sw, height: sh }}
            className="fixed z-20 overflow-hidden rounded-lg border border-slate-700 bg-slate-900 shadow-lg"
          >
            <div
              style={{ height: Math.max(24, headerH) }}
              className="flex items-center justify-between bg-slate-800 px-2 text-xs text-slate-200"
            >
              <span className="truncate font-medium">{el.title || el.url}</span>
              <div className="flex items-center gap-1">
                <a
                  href={el.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Open in new tab"
                  className="rounded p-1 hover:bg-slate-700"
                >
                  <ExternalLink className="h-3 w-3" />
                </a>
                <button
                  type="button"
                  title="Deactivate embed"
                  onClick={() => updateElements([{ ...el, interactive: false }], 'Close embed preview')}
                  className="rounded p-1 hover:bg-slate-700"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            </div>
            <iframe
              src={iframeUrl}
              title={el.title || 'Embedded media'}
              className="h-[calc(100%-32px)] w-full border-0 bg-white"
              sandbox="allow-scripts allow-same-origin allow-presentation"
              allowFullScreen
            />
          </div>
        );
      })}
    </>
  );
};
