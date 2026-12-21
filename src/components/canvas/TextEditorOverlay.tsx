import React, { useEffect, useRef, useState } from 'react';
import { resolveFontStack } from '@/engine/renderers/fontUtils';
import { useAppStore } from '@/store/useAppStore';
import { useSceneStore } from '@/store/useSceneStore';

export const TextEditorOverlay: React.FC = () => {
  const resolvedTheme = useAppStore((s) => s.resolvedTheme);
  const editingElementId = useSceneStore((s) => s.editingElementId);
  const setEditingElementId = useSceneStore((s) => s.setEditingElementId);
  const updateElements = useSceneStore((s) => s.updateElements);
  const deleteElements = useSceneStore((s) => s.deleteElements);
  const styleDefaults = useSceneStore((s) => s.styleDefaults);
  const activePage = useSceneStore((s) =>
    s.document.pages.find((p) => p.id === s.document.activePageId) ?? s.document.pages[0],
  );

  const el = editingElementId ? activePage.elements[editingElementId] : null;
  const [value, setValue] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const wasInitiallyEmptyRef = useRef(false);

  useEffect(() => {
    if (!el) return;
    if (el.type === 'text') {
      wasInitiallyEmptyRef.current = el.text === '';
      setValue(el.text);
    } else if (el.type === 'frame') {
      wasInitiallyEmptyRef.current = false;
      setValue(el.title);
    } else if (el.type === 'arrow' || el.type === 'connector') {
      wasInitiallyEmptyRef.current = false;
      setValue(el.label ?? '');
    } else {
      wasInitiallyEmptyRef.current = false;
      setValue(el.boundText?.text ?? '');
    }
    const timer = setTimeout(() => {
      textareaRef.current?.focus();
      textareaRef.current?.select();
    }, 10);
    return () => clearTimeout(timer);
  }, [el?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!el) return null;

  const vp = activePage.viewport;
  const isFrameTitle = el.type === 'frame';
  const isLinear = el.type === 'arrow' || el.type === 'connector';

  const screenX = el.x * vp.zoom + vp.x;
  const screenY = isFrameTitle
    ? (el.y - 26) * vp.zoom + vp.y
    : isLinear
      ? (el.y + el.height / 2 - 18) * vp.zoom + vp.y
      : el.y * vp.zoom + vp.y;

  const screenW = isLinear
    ? Math.max(140, el.width * vp.zoom)
    : Math.max(100, el.width * vp.zoom);
  const screenH = isFrameTitle
    ? 28 * vp.zoom
    : isLinear
      ? 36 * vp.zoom
      : Math.max(40, el.height * vp.zoom);

  const fontSize =
    el.type === 'text'
      ? el.fontSize * vp.zoom
      : el.boundText
        ? el.boundText.fontSize * vp.zoom
        : styleDefaults.fontSize * vp.zoom;

  const fontFamily =
    el.type === 'text'
      ? resolveFontStack(el.fontFamily)
      : el.boundText
        ? resolveFontStack(el.boundText.fontFamily)
        : resolveFontStack(styleDefaults.fontFamily);

  const commit = () => {
    const trimmed = value;
    if (el.type === 'text') {
      if (trimmed.trim() === '') {
        deleteElements([el.id], 'Remove empty text', !wasInitiallyEmptyRef.current);
      } else {
        const lines = trimmed.split('\n');
        const maxLen = Math.max(...lines.map((l) => l.length), 4);
        const nextW = Math.max(el.width, maxLen * el.fontSize * 0.62 + 16);
        const nextH = Math.max(el.height, lines.length * el.fontSize * el.lineHeight + 12);
        updateElements(
          [{ ...el, text: trimmed, width: nextW, height: nextH }],
          wasInitiallyEmptyRef.current ? 'Add text' : 'Edit text',
          true,
        );
      }
    } else if (el.type === 'frame') {
      updateElements([{ ...el, title: trimmed.trim() || 'Frame' }], 'Rename frame');
    } else if (el.type === 'arrow' || el.type === 'connector') {
      updateElements([{ ...el, label: trimmed.trim() || undefined }], 'Edit connector label');
    } else {
      updateElements(
        [
          {
            ...el,
            boundText: trimmed.trim()
              ? {
                  text: trimmed,
                  fontFamily: el.boundText?.fontFamily ?? styleDefaults.fontFamily,
                  fontSize: el.boundText?.fontSize ?? styleDefaults.fontSize,
                  textColor: el.boundText?.textColor ?? el.strokeColor,
                  textAlign: el.boundText?.textAlign ?? 'center',
                  verticalAlign: el.boundText?.verticalAlign ?? 'middle',
                  lineHeight: el.boundText?.lineHeight ?? 1.25,
                }
              : undefined,
          },
        ],
        'Edit shape text',
      );
    }
    setEditingElementId(null);
  };

  return (
    <textarea
      ref={textareaRef}
      data-testid="inline-text-editor"
      aria-label="Edit text"
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === 'Escape' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey))) {
          e.preventDefault();
          commit();
        }
      }}
      dir="auto"
      style={{
        left: screenX,
        top: screenY,
        width: screenW,
        height: screenH,
        fontSize: Math.max(11, fontSize),
        fontFamily,
        color: (() => {
          const base =
            el.strokeColor === 'transparent' || el.type === 'frame' ? '#0f172a' : el.strokeColor;
          if (
            resolvedTheme === 'dark' &&
            ['#000000', '#0f172a', '#1e293b'].includes(base.toLowerCase())
          ) {
            return '#f8fafc';
          }
          return base;
        })(),
        textAlign: el.type === 'text' ? el.textAlign : 'center',
      }}
      className="fixed z-40 resize-none rounded-md border-2 border-[var(--sf-accent)] bg-white/95 px-2 py-1 leading-snug outline-none backdrop-blur-sm dark:bg-black/95"
    />
  );
};
