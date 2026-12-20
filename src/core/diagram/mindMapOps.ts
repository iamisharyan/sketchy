import type { LinearElement, ShapeElement, SketchElement } from '@/types/elements';
import type { SketchPage } from '@/types/scene';
import type { StyleDefaults } from '@/types/tools';
import {
  bumpVersion,
  createBaseElementProps,
  updateBoundConnectorEndpoints,
} from '@/core/geometry/elementOps';
import { applyLayoutPositions, extractGraphForLayout } from '@/core/layout/layoutClient';
import { runMindMapLayout } from '@/core/layout/algorithms';

export function createMindMapRoot(
  pageId: string,
  style: StyleDefaults,
  x: number,
  y: number,
  text = 'Central Idea',
): ShapeElement {
  return {
    ...createBaseElementProps(pageId, style, {
      x,
      y,
      width: 180,
      height: 58,
      fillColor: '#4f46e5',
      fillStyle: 'solid',
      strokeColor: '#312e81',
      cornerRadius: 16,
      roughness: 0.4,
    }),
    type: 'rounded-rectangle',
    boundText: {
      text,
      fontFamily: style.fontFamily,
      fontSize: 16,
      fontWeight: 600,
      textColor: '#ffffff',
      textAlign: 'center',
      verticalAlign: 'middle',
      lineHeight: 1.25,
    },
    mindMap: {
      parentId: null,
      collapsed: false,
    },
  };
}

export function createMindMapChildAndEdge(
  page: SketchPage,
  parent: SketchElement,
  style: StyleDefaults,
  text = 'Topic',
): { child: ShapeElement; connector: LinearElement; allUpdated: SketchElement[] } {
  const existingChildren = page.elementOrder
    .map((id) => page.elements[id])
    .filter((el) => el && !el.isDeleted && el.mindMap?.parentId === parent.id);

  const side =
    parent.mindMap?.parentId === null
      ? existingChildren.length % 2 === 0
        ? 'right'
        : 'left'
      : parent.mindMap?.side ?? 'right';

  const child: ShapeElement = {
    ...createBaseElementProps(page.id, style, {
      x: side === 'right' ? parent.x + parent.width + 86 : parent.x - 236,
      y: parent.y + existingChildren.length * 76,
      width: 150,
      height: 46,
      fillColor: '#eef2ff',
      fillStyle: 'solid',
      strokeColor: '#4f46e5',
      cornerRadius: 12,
      roughness: 0.6,
    }),
    type: 'rounded-rectangle',
    boundText: {
      text,
      fontFamily: style.fontFamily,
      fontSize: 14,
      textColor: '#1e293b',
      textAlign: 'center',
      verticalAlign: 'middle',
      lineHeight: 1.25,
    },
    mindMap: {
      parentId: parent.id,
      collapsed: false,
      side,
    },
  };

  const connector: LinearElement = {
    ...createBaseElementProps(page.id, style, {
      x: parent.x + parent.width,
      y: parent.y + parent.height / 2,
      width: 86,
      height: 2,
      fillColor: 'transparent',
      fillStyle: 'none',
      strokeColor: '#6366f1',
      strokeWidth: 2,
      roughness: 0.5,
    }),
    type: 'connector',
    points: [
      { x: 0, y: 0 },
      { x: 86, y: 0 },
    ],
    routingMode: 'curved',
    startArrowhead: 'none',
    endArrowhead: 'none',
    startBinding: {
      elementId: parent.id,
      anchor: side === 'right' ? 'right' : 'left',
      focus: 0,
      gap: 4,
    },
    endBinding: {
      elementId: child.id,
      anchor: side === 'right' ? 'left' : 'right',
      focus: 0,
      gap: 4,
    },
  };

  // Run mindmap layout across the subtree
  const tempElements: Record<string, SketchElement> = {
    ...page.elements,
    [parent.id]: parent.mindMap ? parent : bumpVersion({ ...parent, mindMap: { parentId: null, collapsed: false } }),
    [child.id]: child,
    [connector.id]: connector,
  };
  const tempPage: SketchPage = {
    ...page,
    elements: tempElements,
    elementOrder: [...page.elementOrder, child.id, connector.id],
  };

  const { nodes, edges } = extractGraphForLayout(tempPage, []);
  const mindNodes = nodes.filter((n) => tempElements[n.id]?.mindMap);
  const positions = runMindMapLayout(mindNodes, edges);
  const laidOut = applyLayoutPositions(tempPage, positions);
  for (const upd of laidOut) tempElements[upd.id] = upd;

  const finalChild = tempElements[child.id] as ShapeElement;
  const finalConn = updateBoundConnectorEndpoints(connector, tempElements);
  const updatedOthers = laidOut.filter((u) => u.id !== child.id);

  // Propagate connected edges for moved nodes
  const movedSet = new Set(updatedOthers.map((u) => u.id));
  for (const id of page.elementOrder) {
    const el = tempElements[id];
    if (
      el &&
      (el.type === 'connector' || el.type === 'arrow') &&
      ((el.startBinding && movedSet.has(el.startBinding.elementId)) ||
        (el.endBinding && movedSet.has(el.endBinding.elementId)))
    ) {
      updatedOthers.push(updateBoundConnectorEndpoints(el, tempElements));
    }
  }

  return { child: finalChild, connector: finalConn, allUpdated: updatedOthers };
}
