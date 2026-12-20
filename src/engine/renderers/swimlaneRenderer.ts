import type { SwimlaneElement } from '@/types/elements';

export function renderSwimlaneElement(ctx: CanvasRenderingContext2D, el: SwimlaneElement): void {
  const isHoriz = el.orientation === 'horizontal';
  const titleBar = 34;
  const laneHeader = 32;

  ctx.save();
  ctx.fillStyle =
    el.fillStyle !== 'none' && el.fillColor !== 'transparent'
      ? el.fillColor
      : 'rgba(248, 250, 252, 0.72)';
  ctx.strokeStyle = el.strokeColor !== 'transparent' ? el.strokeColor : '#64748b';
  ctx.lineWidth = Math.max(1.5, el.strokeWidth);

  ctx.fillRect(el.x, el.y, el.width, el.height);

  // Main title bar
  ctx.fillStyle = '#e2e8f0';
  if (isHoriz) {
    ctx.fillRect(el.x, el.y, el.width, titleBar);
    ctx.strokeRect(el.x, el.y, el.width, titleBar);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.title || 'Swimlanes', el.x + el.width / 2, el.y + titleBar / 2);
  } else {
    ctx.fillRect(el.x, el.y, el.width, titleBar);
    ctx.strokeRect(el.x, el.y, el.width, titleBar);
    ctx.fillStyle = '#0f172a';
    ctx.font = '700 13px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(el.title || 'Swimlanes', el.x + el.width / 2, el.y + titleBar / 2);
  }

  const lanes = el.lanes.length > 0 ? el.lanes : [{ id: '1', title: 'Lane 1', size: 1 }];
  const totalSize = lanes.reduce((s, l) => s + Math.max(1, l.size), 0);
  const availSpan = isHoriz ? Math.max(60, el.height - titleBar) : Math.max(60, el.width);

  let cursor = 0;
  lanes.forEach((lane, idx) => {
    const span = (Math.max(1, lane.size) / totalSize) * availSpan;
    const lx = isHoriz ? el.x : el.x + cursor;
    const ly = isHoriz ? el.y + titleBar + cursor : el.y + titleBar;
    const lw = isHoriz ? el.width : span;
    const lh = isHoriz ? span : Math.max(40, el.height - titleBar);

    if (lane.color) {
      ctx.fillStyle = lane.color;
      ctx.fillRect(lx, ly, lw, lh);
    } else if (idx % 2 === 1) {
      ctx.fillStyle = 'rgba(148, 163, 184, 0.08)';
      ctx.fillRect(lx, ly, lw, lh);
    }

    ctx.strokeStyle = el.strokeColor !== 'transparent' ? el.strokeColor : '#94a3b8';
    ctx.lineWidth = 1;
    ctx.strokeRect(lx, ly, lw, lh);

    // Lane header strip
    ctx.fillStyle = 'rgba(226, 232, 240, 0.6)';
    if (isHoriz) {
      ctx.fillRect(lx, ly, laneHeader, lh);
      ctx.strokeRect(lx, ly, laneHeader, lh);
      ctx.save();
      ctx.translate(lx + laneHeader / 2, ly + lh / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#1e293b';
      ctx.font = '600 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lane.title, 0, 0);
      ctx.restore();
    } else {
      ctx.fillRect(lx, ly, lw, laneHeader);
      ctx.strokeRect(lx, ly, lw, laneHeader);
      ctx.fillStyle = '#1e293b';
      ctx.font = '600 12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lane.title, lx + lw / 2, ly + laneHeader / 2);
    }

    cursor += span;
  });

  ctx.strokeStyle = el.strokeColor !== 'transparent' ? el.strokeColor : '#64748b';
  ctx.lineWidth = Math.max(1.5, el.strokeWidth);
  ctx.strokeRect(el.x, el.y, el.width, el.height);
  ctx.restore();
}
