import type { Node, Edge } from '@xyflow/react';

/**
 * Cohesive cool-tone palette for team roles. Anchored on the brand teal and
 * kept within the teal/blue/indigo family on purpose: roles belong to one
 * team, so their colors should read as related. Warm/status-loaded hues
 * (red, orange, yellow) are deliberately excluded to avoid "error/warning"
 * ambiguity.
 */
export const ROLE_PALETTE = [
  '#14c9c9', // teal (brand)
  '#3b82f6', // blue
  '#6366f1', // indigo
  '#14b8a6', // teal-green
  '#0891b2', // deep cyan
];

/** Number of distinct role colors before the palette cycles. */
export const ROLE_COLOR_COUNT = ROLE_PALETTE.length;

/** Stable color for a role by index (cycles through ROLE_PALETTE). */
export function roleColor(index: number): string {
  return ROLE_PALETTE[index % ROLE_PALETTE.length];
}

export interface TeamRoleInput {
  name: string;
  brief: string;
  assignedRequirementIds: string[];
}
export interface TeamReqInput {
  id: string;
  content: string;
}
export interface RootNodeData {
  kind: 'root';
  label: string;
  [k: string]: unknown;
}
export interface ReqNodeData {
  kind: 'req';
  order: number;
  content: string;
  ownerColors: string[];
  [k: string]: unknown;
}
export interface RoleNodeData {
  kind: 'role';
  name: string;
  brief: string;
  color: string;
  [k: string]: unknown;
}

const REQ_W = 180;
const ROLE_W = 220;
const ROOT_W = 150;
const Y_ROOT = 0;
const Y_REQ = 150;
const Y_ROLE = 360;
const SIDE_MARGIN_RATIO = 0.1;
const SIDE_MARGIN_MAX = 120;

function spreadCenters(n: number, width: number): number[] {
  if (n <= 0) return [];
  if (n === 1) return [width / 2];
  const margin = Math.min(SIDE_MARGIN_MAX, width * SIDE_MARGIN_RATIO);
  const left = margin;
  const right = Math.max(margin + 1, width - margin);
  const step = (right - left) / (n - 1);
  return Array.from({ length: n }, (_, i) => left + i * step);
}

/** Build react-flow nodes + edges for the team canvas. Pure. */
export function buildTeamGraph(
  roles: TeamRoleInput[],
  reqs: TeamReqInput[],
  width: number,
): { nodes: Node[]; edges: Edge[] } {
  if (roles.length === 0 || reqs.length === 0) {
    return { nodes: [], edges: [] };
  }
  const w = width > 0 ? Math.max(width, 320) : 600;
  const nodes: Node[] = [];
  const edges: Edge[] = [];

  nodes.push({
    id: 'root',
    type: 'root',
    position: { x: w / 2 - ROOT_W / 2, y: Y_ROOT },
    data: { kind: 'root', label: '您的需求' } satisfies RootNodeData,
    draggable: false,
    selectable: false,
  });

  const reqCenters = spreadCenters(reqs.length, w);
  const centerById = new Map<string, number>();
  reqs.forEach((req, i) => centerById.set(req.id, reqCenters[i]));

  const ownerColors = new Map<string, string[]>();
  roles.forEach((role, j) => {
    const color = roleColor(j);
    role.assignedRequirementIds.forEach((rid) => {
      if (centerById.has(rid)) {
        const arr = ownerColors.get(rid) ?? [];
        arr.push(color);
        ownerColors.set(rid, arr);
      }
    });
  });

  reqs.forEach((req, i) => {
    nodes.push({
      id: `req-${req.id}`,
      type: 'req',
      position: { x: reqCenters[i] - REQ_W / 2, y: Y_REQ },
      data: {
        kind: 'req',
        order: i + 1,
        content: req.content,
        ownerColors: ownerColors.get(req.id) ?? [],
      } satisfies ReqNodeData,
      draggable: false,
      selectable: false,
    });
    edges.push({
      id: `e-root-${req.id}`,
      source: 'root',
      target: `req-${req.id}`,
      type: 'smoothstep',
      style: { stroke: 'var(--color-border-default)', strokeWidth: 1.4 },
      data: { color: 'var(--color-border-default)' },
    });
  });

  const roleFallback = spreadCenters(roles.length, w);
  roles.forEach((role, j) => {
    const xs = role.assignedRequirementIds
      .map((rid) => centerById.get(rid))
      .filter((x): x is number => typeof x === 'number');
    const center =
      xs.length > 0 ? xs.reduce((a, b) => a + b, 0) / xs.length : roleFallback[j];
    const color = roleColor(j);
    nodes.push({
      id: `role-${j}`,
      type: 'role',
      position: { x: center - ROLE_W / 2, y: Y_ROLE },
      data: { kind: 'role', name: role.name, brief: role.brief, color } satisfies RoleNodeData,
      draggable: false,
      selectable: false,
    });
    role.assignedRequirementIds.forEach((rid) => {
      if (!centerById.has(rid)) return;
      edges.push({
        id: `e-${rid}-${j}`,
        source: `req-${rid}`,
        target: `role-${j}`,
        type: 'smoothstep',
        style: { stroke: color, strokeWidth: 1.6 },
        data: { color },
      });
    });
  });

  return { nodes, edges };
}

export interface HighlightResult {
  activeNodeIds: Set<string>;
  activeEdgeIds: Set<string>;
}

/** Given the hovered node id, derive which nodes/edges stay in focus. Pure. */
export function computeHighlight(
  hoveredId: string | null,
  _nodes: Node[],
  edges: Edge[],
): HighlightResult {
  const activeNodeIds = new Set<string>();
  const activeEdgeIds = new Set<string>();
  if (!hoveredId || hoveredId === 'root') {
    return { activeNodeIds, activeEdgeIds };
  }
  if (hoveredId.startsWith('role-')) {
    activeNodeIds.add(hoveredId);
    activeNodeIds.add('root');
    edges.forEach((e) => {
      if (e.target === hoveredId) {
        activeEdgeIds.add(e.id);
        activeNodeIds.add(e.source);
      }
    });
    edges.forEach((e) => {
      if (e.source === 'root' && activeNodeIds.has(e.target)) {
        activeEdgeIds.add(e.id);
      }
    });
  } else if (hoveredId.startsWith('req-')) {
    activeNodeIds.add(hoveredId);
    activeNodeIds.add('root');
    edges.forEach((e) => {
      if (e.source === hoveredId) {
        activeEdgeIds.add(e.id);
        activeNodeIds.add(e.target);
      }
      if (e.source === 'root' && e.target === hoveredId) {
        activeEdgeIds.add(e.id);
      }
    });
  }
  return { activeNodeIds, activeEdgeIds };
}
