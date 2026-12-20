import katex from 'katex';
import Prism from 'prismjs';
import 'prismjs/components/prism-typescript';
import 'prismjs/components/prism-python';
import 'prismjs/components/prism-rust';
import 'prismjs/components/prism-go';
import 'prismjs/components/prism-sql';
import 'prismjs/components/prism-json';
import 'prismjs/components/prism-bash';
import type { CodeElement, MathElement } from '@/types/elements';

const TOKEN_COLORS_DARK: Record<string, string> = {
  keyword: '#c084fc',
  builtin: '#38bdf8',
  string: '#4ade80',
  comment: '#64748b',
  number: '#fb923c',
  function: '#60a5fa',
  operator: '#f472b6',
  punctuation: '#94a3b8',
  boolean: '#fb923c',
  'class-name': '#fbbf24',
};

const TOKEN_COLORS_LIGHT: Record<string, string> = {
  keyword: '#7c3aed',
  builtin: '#0284c7',
  string: '#16a34a',
  comment: '#94a3b8',
  number: '#ea580c',
  function: '#2563eb',
  operator: '#db2777',
  punctuation: '#475569',
  boolean: '#ea580c',
  'class-name': '#d97706',
};

interface FlatToken {
  text: string;
  type: string;
}

function flattenTokens(tokens: (string | Prism.Token)[], inheritedType = 'plain'): FlatToken[] {
  const out: FlatToken[] = [];
  for (const tok of tokens) {
    if (typeof tok === 'string') {
      out.push({ text: tok, type: inheritedType });
    } else if (Array.isArray(tok.content)) {
      out.push(...flattenTokens(tok.content, tok.type));
    } else if (typeof tok.content === 'string') {
      out.push({ text: tok.content, type: tok.type });
    } else {
      out.push(...flattenTokens([tok.content], tok.type));
    }
  }
  return out;
}

export function renderCodeElement(ctx: CanvasRenderingContext2D, el: CodeElement): void {
  const isDark = el.theme !== 'light';
  const bg = isDark ? '#0f172a' : '#f8fafc';
  const headerBg = isDark ? '#1e293b' : '#e2e8f0';
  const border = isDark ? '#334155' : '#cbd5e1';
  const baseText = isDark ? '#e2e8f0' : '#0f172a';
  const gutterText = isDark ? '#64748b' : '#94a3b8';
  const palette = isDark ? TOKEN_COLORS_DARK : TOKEN_COLORS_LIGHT;

  ctx.save();
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(el.x, el.y, el.width, el.height, Math.max(8, el.cornerRadius));
  } else {
    ctx.rect(el.x, el.y, el.width, el.height);
  }
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.clip();

  // Header bar
  const headerH = 28;
  ctx.fillStyle = headerBg;
  ctx.fillRect(el.x, el.y, el.width, headerH);

  // Window dots
  const dotColors = ['#ef4444', '#f59e0b', '#22c55e'];
  dotColors.forEach((col, i) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(el.x + 14 + i * 14, el.y + headerH / 2, 4, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = isDark ? '#94a3b8' : '#475569';
  ctx.font = '600 11px Inter, sans-serif';
  ctx.textAlign = 'right';
  ctx.textBaseline = 'middle';
  ctx.fillText(el.language.toUpperCase(), el.x + el.width - 12, el.y + headerH / 2);

  // Tokenize & draw code lines
  const grammar = Prism.languages[el.language] ?? Prism.languages.javascript ?? Prism.languages.clike;
  const lines = el.code.split('\n');
  const fontSize = 13;
  const lineH = 20;
  const gutterW = el.showLineNumbers ? 38 : 12;
  ctx.font = `400 ${fontSize}px "JetBrains Mono", ui-monospace, monospace`;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';

  for (let i = 0; i < lines.length; i++) {
    const ly = el.y + headerH + 10 + i * lineH;
    if (ly > el.y + el.height) break;

    if (el.showLineNumbers) {
      ctx.fillStyle = gutterText;
      ctx.fillText(String(i + 1).padStart(2, ' '), el.x + 10, ly);
    }

    const lineText = lines[i];
    const tokens = grammar ? flattenTokens(Prism.tokenize(lineText, grammar)) : [{ text: lineText, type: 'plain' }];
    let cx = el.x + gutterW + 6;
    for (const t of tokens) {
      ctx.fillStyle = palette[t.type] ?? baseText;
      ctx.fillText(t.text, cx, ly);
      cx += ctx.measureText(t.text).width;
    }
  }

  ctx.restore();

  // Border
  ctx.save();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(el.x, el.y, el.width, el.height, Math.max(8, el.cornerRadius));
  } else {
    ctx.rect(el.x, el.y, el.width, el.height);
  }
  ctx.stroke();
  ctx.restore();
}

const mathSvgImageCache = new Map<string, HTMLImageElement>();

export function renderMathElement(
  ctx: CanvasRenderingContext2D,
  el: MathElement,
  onImageLoad?: () => void,
): void {
  ctx.save();
  ctx.fillStyle =
    el.fillStyle !== 'none' && el.fillColor !== 'transparent' ? el.fillColor : '#ffffff';
  ctx.strokeStyle = el.strokeColor !== 'transparent' ? el.strokeColor : '#cbd5e1';
  ctx.lineWidth = Math.max(1, el.strokeWidth);
  ctx.beginPath();
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(el.x, el.y, el.width, el.height, Math.max(8, el.cornerRadius));
  } else {
    ctx.rect(el.x, el.y, el.width, el.height);
  }
  ctx.fill();
  ctx.stroke();

  const textColor = el.strokeColor !== 'transparent' ? el.strokeColor : '#0f172a';
  const cacheKey = `${el.latex}:${el.fontSize}:${textColor}:${Math.round(el.width)}:${Math.round(el.height)}`;
  let img = mathSvgImageCache.get(cacheKey);

  if (!img && typeof Image !== 'undefined') {
    const mathml = katex.renderToString(el.latex || 'E = mc^2', {
      output: 'mathml',
      throwOnError: false,
      displayMode: true,
    });
    const cleanMath = mathml.replace(/<span class="katex">([\s\S]*)<\/span>/, '$1');
    const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.max(80, el.width)}" height="${Math.max(40, el.height)}">
      <foreignObject width="100%" height="100%">
        <div xmlns="http://www.w3.org/1999/xhtml" style="width:100%;height:100%;display:flex;align-items:center;justify-content:center;color:${textColor};font-size:${el.fontSize}px;font-family:'Cambria Math','STIX Two Math',serif;">
          ${cleanMath}
        </div>
      </foreignObject>
    </svg>`;
    const blobUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgStr)}`;
    img = new Image();
    img.onload = () => onImageLoad?.();
    img.src = blobUrl;
    mathSvgImageCache.set(cacheKey, img);
  }

  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, el.x, el.y, el.width, el.height);
  } else {
    // Immediate readable fallback while MathML SVG rasterizes
    ctx.fillStyle = textColor;
    ctx.font = `italic ${el.fontSize}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.latex || 'E = mc^2', el.x + el.width / 2, el.y + el.height / 2);
  }

  ctx.restore();
}
