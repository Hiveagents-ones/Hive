# 团队画板美化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把需求确认阶段「团队」tab 的 react-flow 画板美化为"配色分层 + 同色连线可追溯 + 角色去头像"，并加入 hover 联动与自适应布局。

**Architecture:** 把可测的纯逻辑（角色配色、布局坐标、hover 高亮）抽到 `teamCanvasModel.ts` 做 TDD；`TeamTab.tsx` 只负责订阅 store、量测宽度、管理 hover 态、用 react-flow 渲染自定义节点；视觉细节走 `TeamTab.module.css`。不动数据链路 / SSE / store / `visibleWhen`。

**Tech Stack:** React + TypeScript + Vite, `@xyflow/react@12`, `lucide-react@0.554`, vitest + @testing-library, 复用 `--color-chart-1..5` 设计 token。

**Spec:** `docs/superpowers/specs/2026-06-05-team-canvas-beautify-design.md`

---

## File Structure

- **Create** `src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.ts` — 纯逻辑：类型、`roleColorVar`、`buildTeamGraph`、`computeHighlight`。无 React 依赖。
- **Create** `src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.test.ts` — vitest 单测。
- **Modify (rewrite)** `src/pages/HomeV2/modules/tabs/tabs/TeamTab.tsx` — 用 model + 宽度量测 + hover 态 + 去头像节点。
- **Modify (rewrite)** `src/pages/HomeV2/modules/tabs/tabs/TeamTab.module.css` — 新样式（root 渐变、需求卡+拥有者圆点、角色彩色头条无头像、dim/active、三态、柔背景）。

不改：`team.tsx`（descriptor）、`manifest.ts`、store、SSE、测试 `manifest.test.ts` / `eventRouter.test.ts`。

---

### Task 1: 纯模型 — 配色 + 布局 (`buildTeamGraph`)

**Files:**
- Create: `src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.ts`
- Test: `src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.test.ts`

- [ ] **Step 1: 写失败测试**

写入 `teamCanvasModel.test.ts`：

```ts
import { describe, it, expect } from 'vitest';
import {
  roleColorVar,
  buildTeamGraph,
  ROLE_COLOR_COUNT,
} from './teamCanvasModel';

describe('roleColorVar', () => {
  it('maps index to chart token, 1-based', () => {
    expect(roleColorVar(0)).toBe('var(--color-chart-1)');
    expect(roleColorVar(2)).toBe('var(--color-chart-3)');
  });
  it('cycles every ROLE_COLOR_COUNT', () => {
    expect(roleColorVar(ROLE_COLOR_COUNT)).toBe('var(--color-chart-1)');
    expect(roleColorVar(ROLE_COLOR_COUNT + 1)).toBe('var(--color-chart-2)');
  });
});

describe('buildTeamGraph', () => {
  const roles = [
    { name: '前端', brief: 'b1', assignedRequirementIds: ['1', '2'] },
    { name: '后端', brief: 'b2', assignedRequirementIds: ['3'] },
  ];
  const reqs = [
    { id: '1', content: 'r1' },
    { id: '2', content: 'r2' },
    { id: '3', content: 'r3' },
  ];

  it('returns empty when no roles or no reqs', () => {
    expect(buildTeamGraph([], reqs, 600).nodes).toEqual([]);
    expect(buildTeamGraph(roles, [], 600).edges).toEqual([]);
  });

  it('creates root + one node per req + one per role', () => {
    const { nodes } = buildTeamGraph(roles, reqs, 600);
    expect(nodes.find((n) => n.id === 'root')).toBeTruthy();
    expect(nodes.filter((n) => n.type === 'req')).toHaveLength(3);
    expect(nodes.filter((n) => n.type === 'role')).toHaveLength(2);
  });

  it('numbers req nodes in order and carries content', () => {
    const { nodes } = buildTeamGraph(roles, reqs, 600);
    const r1 = nodes.find((n) => n.id === 'req-1')!;
    expect((r1.data as { order: number }).order).toBe(1);
    expect((r1.data as { content: string }).content).toBe('r1');
  });

  it('colors req owner dots by each owning role color', () => {
    const { nodes } = buildTeamGraph(roles, reqs, 600);
    const r1 = nodes.find((n) => n.id === 'req-1')!;
    const r3 = nodes.find((n) => n.id === 'req-3')!;
    expect((r1.data as { ownerColors: string[] }).ownerColors).toEqual([
      'var(--color-chart-1)',
    ]);
    expect((r3.data as { ownerColors: string[] }).ownerColors).toEqual([
      'var(--color-chart-2)',
    ]);
  });

  it('colors role node + its edges by role color', () => {
    const { nodes, edges } = buildTeamGraph(roles, reqs, 600);
    const role0 = nodes.find((n) => n.id === 'role-0')!;
    expect((role0.data as { color: string }).color).toBe('var(--color-chart-1)');
    const e = edges.find((x) => x.id === 'e-1-0')!;
    expect(e.source).toBe('req-1');
    expect(e.target).toBe('role-0');
    expect((e.style as { stroke: string }).stroke).toBe('var(--color-chart-1)');
  });

  it('aligns a role to the centroid x of its assigned reqs', () => {
    const { nodes } = buildTeamGraph(roles, reqs, 600);
    const req1 = nodes.find((n) => n.id === 'req-1')!;
    const req2 = nodes.find((n) => n.id === 'req-2')!;
    const role0 = nodes.find((n) => n.id === 'role-0')!;
    const req1Center = req1.position.x + 180 / 2;
    const req2Center = req2.position.x + 180 / 2;
    const role0Center = role0.position.x + 220 / 2;
    expect(role0Center).toBeCloseTo((req1Center + req2Center) / 2, 5);
  });

  it('adds root->req trunk edges', () => {
    const { edges } = buildTeamGraph(roles, reqs, 600);
    expect(edges.find((e) => e.id === 'e-root-1')).toBeTruthy();
    expect(edges.filter((e) => e.source === 'root')).toHaveLength(3);
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `cd /Users/prayer/yiju/yisui-staging/frontend && npx vitest run src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.test.ts`
Expected: FAIL（`Failed to resolve import './teamCanvasModel'`）

- [ ] **Step 3: 写实现**

写入 `teamCanvasModel.ts`：

```ts
import type { Node, Edge } from '@xyflow/react';

/** Number of distinct role colors (maps to --color-chart-1..5). */
export const ROLE_COLOR_COUNT = 5;

/** Stable CSS color token for a role by index (cycles every 5). */
export function roleColorVar(index: number): string {
  return `var(--color-chart-${(index % ROLE_COLOR_COUNT) + 1})`;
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

// Layout constants (canvas coordinate space).
const REQ_W = 180;
const ROLE_W = 220;
const ROOT_W = 150;
const Y_ROOT = 0;
const Y_REQ = 150;
const Y_ROLE = 360;
const SIDE_MARGIN_RATIO = 0.1;
const SIDE_MARGIN_MAX = 120;

/** Evenly-spaced center x for n items across the given width. */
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
  const w = width > 0 ? width : 600;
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
    const color = roleColorVar(j);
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
    const color = roleColorVar(j);
    nodes.push({
      id: `role-${j}`,
      type: 'role',
      position: { x: center - ROLE_W / 2, y: Y_ROLE },
      data: {
        kind: 'role',
        name: role.name,
        brief: role.brief,
        color,
      } satisfies RoleNodeData,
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
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.test.ts`
Expected: PASS（roleColorVar 2 项 + buildTeamGraph 7 项全绿）

- [ ] **Step 5: 提交**

```bash
cd /Users/prayer/yiju/yisui-staging/frontend
git add src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.ts src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.test.ts
git commit -m "feat(homev2): 团队画板纯模型(配色+自适应布局)+单测"
```

---

### Task 2: 纯模型 — hover 高亮 (`computeHighlight`)

**Files:**
- Modify: `src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.ts`
- Test: `src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.test.ts`

- [ ] **Step 1: 追加失败测试**

在 `teamCanvasModel.test.ts` 末尾追加（并在顶部 import 里补 `computeHighlight`）：

```ts
import { computeHighlight } from './teamCanvasModel';

describe('computeHighlight', () => {
  const roles = [
    { name: '前端', brief: 'b1', assignedRequirementIds: ['1', '2'] },
    { name: '后端', brief: 'b2', assignedRequirementIds: ['3'] },
  ];
  const reqs = [
    { id: '1', content: 'r1' },
    { id: '2', content: 'r2' },
    { id: '3', content: 'r3' },
  ];
  const { nodes, edges } = buildTeamGraph(roles, reqs, 600);

  it('returns empty sets when nothing hovered', () => {
    const hl = computeHighlight(null, nodes, edges);
    expect(hl.activeNodeIds.size).toBe(0);
    expect(hl.activeEdgeIds.size).toBe(0);
  });

  it('hovering a role activates its edges, owned reqs and root', () => {
    const hl = computeHighlight('role-0', nodes, edges);
    expect(hl.activeNodeIds.has('role-0')).toBe(true);
    expect(hl.activeNodeIds.has('req-1')).toBe(true);
    expect(hl.activeNodeIds.has('req-2')).toBe(true);
    expect(hl.activeNodeIds.has('req-3')).toBe(false);
    expect(hl.activeNodeIds.has('root')).toBe(true);
    expect(hl.activeEdgeIds.has('e-1-0')).toBe(true);
    expect(hl.activeEdgeIds.has('e-root-1')).toBe(true);
    expect(hl.activeEdgeIds.has('e-3-1')).toBe(false);
  });

  it('hovering a req activates its roles and edges', () => {
    const hl = computeHighlight('req-3', nodes, edges);
    expect(hl.activeNodeIds.has('req-3')).toBe(true);
    expect(hl.activeNodeIds.has('role-1')).toBe(true);
    expect(hl.activeNodeIds.has('role-0')).toBe(false);
    expect(hl.activeEdgeIds.has('e-3-1')).toBe(true);
  });
});
```

- [ ] **Step 2: 跑测试确认失败**

Run: `npx vitest run src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.test.ts`
Expected: FAIL（`computeHighlight` 未导出）

- [ ] **Step 3: 实现 `computeHighlight`**

在 `teamCanvasModel.ts` 末尾追加：

```ts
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
```

- [ ] **Step 4: 跑测试确认通过**

Run: `npx vitest run src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.test.ts`
Expected: PASS（全部用例绿）

- [ ] **Step 5: 提交**

```bash
git add src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.ts src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.test.ts
git commit -m "feat(homev2): 团队画板 hover 高亮派生(computeHighlight)+单测"
```

---

### Task 3: 重写样式 `TeamTab.module.css`

**Files:**
- Modify (rewrite): `src/pages/HomeV2/modules/tabs/tabs/TeamTab.module.css`

说明：角色色按 index 不同、且 `--color-chart-*` 明度不一，故角色节点不使用"白字铺满色头条"（浅色会对比不足），改为**节点上挂 `--role-color` 自定义属性**，CSS 用 `color-mix` 派生"浅底头条 + 深色名"，保证任意色都可读。

- [ ] **Step 1: 写入新 CSS（整文件替换）**

```css
/* React Flow needs an explicit height — the dashboard grid flex chain
   collapses (parent flex chain), so keep a fixed canvas height. */
.canvasWrap {
  width: 100%;
  height: 500px;
  min-height: 500px;
  border-radius: 10px;
  overflow: hidden;
  position: relative;
  background: var(--color-bg-card, #ffffff);
}

/* shared hover transition */
.rootNode,
.reqNode,
.roleNode {
  transition: opacity 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
}

.dimmed {
  opacity: 0.32;
}

/* ---------- root ---------- */
.rootNode {
  display: flex;
  align-items: center;
  gap: 8px;
  background: linear-gradient(
    135deg,
    var(--color-brand-primary, #14c9c9),
    color-mix(in oklch, var(--color-brand-primary, #14c9c9) 70%, black)
  );
  color: var(--color-text-inverse, #ffffff);
  padding: 12px 22px;
  border-radius: 999px;
  font-weight: 600;
  font-size: 14px;
  white-space: nowrap;
  box-shadow: 0 4px 14px rgba(20, 201, 201, 0.35);
}

/* ---------- requirement ---------- */
.reqNode {
  background: var(--color-bg-card, #ffffff);
  border: 1px solid var(--color-border-default, #d8dae3);
  border-radius: 10px;
  padding: 10px 12px;
  width: 180px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  color: var(--color-text-heading, #121520);
  box-shadow: 0 1px 4px rgba(18, 21, 32, 0.06);
}

.reqOrderChip {
  font-size: 10px;
  font-weight: 600;
  color: var(--color-text-secondary, #676d8d);
  background: var(--color-bg-tag-secondary, #f0f0f4);
  padding: 2px 8px;
  border-radius: 999px;
  width: fit-content;
}

.reqContent {
  font-size: 12px;
  line-height: 1.5;
  color: var(--color-text-body, #474c6b);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.reqOwners {
  display: flex;
  gap: 4px;
}

.reqOwnerDot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
}

/* ---------- role (no avatar) ---------- */
.roleNode {
  background: var(--color-bg-card, #ffffff);
  border: 1.5px solid var(--role-color, var(--color-brand-primary, #14c9c9));
  border-radius: 12px;
  width: 220px;
  overflow: hidden;
  color: var(--color-text-heading, #121520);
  box-shadow: 0 2px 12px rgba(18, 21, 32, 0.1);
}

.roleHeader {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
  background: color-mix(in oklch, var(--role-color, #14c9c9) 16%, transparent);
}

.roleHeader::before {
  content: '';
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--role-color, #14c9c9);
  flex-shrink: 0;
}

.roleName {
  font-size: 14px;
  font-weight: 600;
  color: color-mix(in oklch, var(--role-color, #14c9c9) 78%, black);
}

.roleBrief {
  padding: 10px 14px 12px;
  font-size: 11px;
  color: var(--color-text-body, #474c6b);
  line-height: 1.5;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

/* ---------- empty / loading / error ---------- */
.empty,
.error {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  height: 100%;
  min-height: 300px;
  gap: 10px;
  color: var(--color-text-body, #474c6b);
  font-size: 13px;
  padding: 40px 20px;
  text-align: center;
}

.error {
  color: var(--color-text-accent, #e32019);
}

.spin {
  animation: teamSpin 1s linear infinite;
  color: var(--color-brand-primary, #14c9c9);
}

@keyframes teamSpin {
  to {
    transform: rotate(360deg);
  }
}
```

- [ ] **Step 2: 提交**

```bash
git add src/pages/HomeV2/modules/tabs/tabs/TeamTab.module.css
git commit -m "style(homev2): 团队画板新样式(渐变root/拥有者圆点/角色彩色头条无头像/三态)"
```

---

### Task 4: 重写 `TeamTab.tsx`（接模型 + 宽度量测 + hover + 去头像）

**Files:**
- Modify (rewrite): `src/pages/HomeV2/modules/tabs/tabs/TeamTab.tsx`

- [ ] **Step 1: 整文件替换为新实现**

```tsx
import { useEffect, useMemo, useRef, useState } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Handle,
  Position,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Network, Users, Loader2, AlertTriangle } from "lucide-react";
import { useChatStreamStore } from "../../../store/chatStreamStore";
import {
  buildTeamGraph,
  computeHighlight,
  type RootNodeData,
  type ReqNodeData,
  type RoleNodeData,
} from "./teamCanvasModel";
import styles from "./TeamTab.module.css";

type WithDim<T> = T & { dimmed?: boolean };

function RootNode({ data }: { data: WithDim<RootNodeData> }) {
  return (
    <div className={`${styles.rootNode} ${data.dimmed ? styles.dimmed : ""}`}>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
      <Network size={16} strokeWidth={2.2} />
      <span>{data.label}</span>
    </div>
  );
}

function ReqNode({ data }: { data: WithDim<ReqNodeData> }) {
  return (
    <div className={`${styles.reqNode} ${data.dimmed ? styles.dimmed : ""}`}>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <div className={styles.reqOrderChip}>需求 {data.order}</div>
      <div className={styles.reqContent}>{data.content}</div>
      {data.ownerColors.length > 0 && (
        <div className={styles.reqOwners}>
          {data.ownerColors.map((c, i) => (
            <span
              key={i}
              className={styles.reqOwnerDot}
              style={{ background: c }}
            />
          ))}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  );
}

function RoleNode({ data }: { data: WithDim<RoleNodeData> }) {
  return (
    <div
      className={`${styles.roleNode} ${data.dimmed ? styles.dimmed : ""}`}
      style={{ ["--role-color" as string]: data.color } as React.CSSProperties}
    >
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <div className={styles.roleHeader}>
        <span className={styles.roleName}>{data.name}</span>
      </div>
      <div className={styles.roleBrief}>{data.brief}</div>
    </div>
  );
}

const nodeTypes = { root: RootNode, req: ReqNode, role: RoleNode };

function TeamCanvas() {
  const roles = useChatStreamStore((s) => s.teamEstimate.roles);
  const requirements = useChatStreamStore((s) => s.requirements.items);
  const explicitReqs = useMemo(
    () =>
      requirements
        .filter((r) => !r.isImplicit)
        .map((r) => ({ id: r.id, content: r.content })),
    [requirements],
  );

  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      setWidth(entries[0].contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { nodes: baseNodes, edges: baseEdges } = useMemo(
    () => buildTeamGraph(roles, explicitReqs, width),
    [roles, explicitReqs, width],
  );

  const hl = useMemo(
    () => computeHighlight(hoveredId, baseNodes, baseEdges),
    [hoveredId, baseNodes, baseEdges],
  );

  const dimming = hoveredId != null;

  const nodes = useMemo(
    () =>
      baseNodes.map((n) => ({
        ...n,
        data: { ...n.data, dimmed: dimming && !hl.activeNodeIds.has(n.id) },
      })),
    [baseNodes, hl, dimming],
  );

  const edges = useMemo(
    () =>
      baseEdges.map((e) => {
        const active = hl.activeEdgeIds.has(e.id);
        const faded = dimming && !active;
        const baseStroke = (e.style?.strokeWidth as number) ?? 1.6;
        return {
          ...e,
          animated: active,
          style: {
            ...e.style,
            opacity: faded ? 0.12 : 1,
            strokeWidth: active ? 2.6 : baseStroke,
          },
        };
      }),
    [baseEdges, hl, dimming],
  );

  return (
    <div className={styles.canvasWrap} ref={wrapRef}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        panOnDrag={false}
        nodesDraggable={false}
        nodesConnectable={false}
        zoomOnScroll={false}
        zoomOnPinch={false}
        panOnScroll={false}
        proOptions={{ hideAttribution: true }}
        onNodeMouseEnter={(_, node) => setHoveredId(node.id)}
        onNodeMouseLeave={() => setHoveredId(null)}
      >
        <Background gap={28} size={1} color="var(--color-border-default)" />
      </ReactFlow>
    </div>
  );
}

export default function TeamTab() {
  const isEstimating = useChatStreamStore((s) => s.teamEstimate.isEstimating);
  const roles = useChatStreamStore((s) => s.teamEstimate.roles);
  const error = useChatStreamStore((s) => s.teamEstimate.error);
  const requirements = useChatStreamStore((s) => s.requirements.items);
  const explicitReqs = requirements.filter((r) => !r.isImplicit);

  if (isEstimating && roles.length === 0) {
    return (
      <div className={styles.empty}>
        <Loader2 className={styles.spin} size={22} />
        <span>正在估算团队角色...</span>
      </div>
    );
  }
  if (error && roles.length === 0) {
    return (
      <div className={styles.error}>
        <AlertTriangle size={22} />
        <div>团队估算失败:{error}</div>
        <small>执行将使用通用工程师角色</small>
      </div>
    );
  }
  if (roles.length === 0 || explicitReqs.length === 0) {
    return (
      <div className={styles.empty}>
        <Users size={22} />
        <span>暂无团队估算结果</span>
      </div>
    );
  }

  return (
    <ReactFlowProvider>
      <TeamCanvas />
    </ReactFlowProvider>
  );
}
```

- [ ] **Step 2: 类型检查**

Run: `cd /Users/prayer/yiju/yisui-staging/frontend && npx tsc --noEmit 2>&1 | head -30`
Expected: 无 TeamTab.tsx / teamCanvasModel.ts 相关报错（若有既存无关报错可忽略，但本次新增文件必须 0 报错）

- [ ] **Step 3: Lint**

Run: `npx eslint src/pages/HomeV2/modules/tabs/tabs/TeamTab.tsx src/pages/HomeV2/modules/tabs/tabs/teamCanvasModel.ts`
Expected: 0 error

- [ ] **Step 4: 全量单测仍绿（无回归）**

Run: `npx vitest run src/pages/HomeV2/modules/tabs/`
Expected: PASS（`manifest.test.ts` / `index.test.tsx` / `teamCanvasModel.test.ts` 全绿）

- [ ] **Step 5: 提交**

```bash
git add src/pages/HomeV2/modules/tabs/tabs/TeamTab.tsx
git commit -m "feat(homev2): 团队画板接入模型(配色可追溯/hover联动/去头像/自适应布局)"
```

---

### Task 5: 构建 + 部署 staging + E2E before/after 验证

**Files:** 无（验证 + 部署）

- [ ] **Step 1: 生产构建确认无误**

Run: `cd /Users/prayer/yiju/yisui-staging/frontend && npm run build 2>&1 | tail -20`
Expected: build 成功（`vite build` 完成，无 TS 错误）

- [ ] **Step 2: 推送 beta（CI 自动部署到 test-hives）**

```bash
git push origin beta
```
说明：按 memory `project_frontend_ci_branch_deploy`，push `beta` 触发 CI 构建并部署到 OSS `test-hives`（bittest）。

- [ ] **Step 3: 等待 CI 部署完成并手动刷 CDN**

CI 不刷 CDN（见 memory `delivery_page_flex_collapse_fix`），手动刷：
```bash
aliyun cdn RefreshObjectCaches --ObjectPath 'https://bittest.yisuitec.com/' --ObjectType Directory
```

- [ ] **Step 4: 注入验证码**

```bash
ssh aliyun-staging 'cd /opt/hivecore-backend && source /opt/miniconda3/bin/activate venv-uv && DJANGO_SETTINGS_MODULE=backend.settings python -c "from django.core.cache import cache; cache.set(\"sms_verification_code:15312909181\", \"888888\", 600); print(\"OK\")"'
```
Expected: `OK`

- [ ] **Step 5: 跑 E2E（test-e2e 技能 / 手动 Playwright）到需求确认阶段，截图团队 tab**

走 staging（bittest）：登录 15312909181/888888 → 提交 medium-code 需求 → 等团队 tab 出现 → 切「团队」tab 截图。
Expected：团队 tab 渲染——root 渐变药丸、需求卡带「需求 N」+底部角色色圆点、角色卡彩色头条无头像、连线按角色色、hover 角色高亮其需求与连线。

- [ ] **Step 6: 边界目测**

确认：≥5 角色（色板 `%5` 循环不崩）、单角色、长角色名（头条/卡片不溢出）、一条需求多角色（底部多圆点 + 多条边）。

- [ ] **Step 7: before/after 对比归档**

与旧截图 `team-tab-role-graph.png` 对比，确认 9 项评估问题均改善。

---

## Self-Review

**1. Spec coverage：**
- 配色系统（`--color-chart-1..5` / 品牌 teal 留 root）→ Task 1 `roleColorVar` + Task 3 CSS ✅
- 节点重设计（root 渐变、需求去 ID 改序号 + 拥有者圆点、角色彩色头条**去头像**）→ Task 1 data + Task 3 CSS + Task 4 JSX ✅
- 连线同色可追溯 → Task 1 edges 着色 ✅
- 交互 hover 联动 → Task 2 `computeHighlight` + Task 4 nodes/edges 派生 ✅
- 布局算法（实测宽度 + 质心对齐 + 均匀分布）→ Task 1 `buildTeamGraph`/`spreadCenters` + Task 4 ResizeObserver ✅
- 三态美化 → Task 3 `.spin` + Task 4 三态 JSX ✅
- 验证（E2E/边界/lint/tsc）→ Task 5 ✅
- 画布高度：spec 提"由内容推算"，实现为遵循既有 flex-collapse 注意保留显式 500px（横向自适应 + fitView 解决空旷），已在 Task 3 注明——这是对 spec 的安全取舍，非遗漏。

**2. Placeholder scan：** 无 TBD/TODO；每个代码步给出完整代码；每个命令给出预期输出。

**3. Type consistency：** `RootNodeData/ReqNodeData/RoleNodeData`（含 `[k:string]: unknown` 以满足 react-flow `Node` 的 `Record<string,unknown>`）在 Task 1 定义、Task 4 import 一致；`buildTeamGraph(roles, reqs, width)`、`computeHighlight(hoveredId, nodes, edges)`、`roleColorVar(index)`、`ROLE_COLOR_COUNT` 签名前后一致；edge id 规则 `e-root-<id>` / `e-<id>-<j>` 在 model 与 highlight 测试一致；node id `root` / `req-<id>` / `role-<j>` 一致。

## 非目标（YAGNI）
不做角色拖拽/增删、不接 dagre/elkjs、不碰确认按钮/复杂度卡/精灵球、不改 store/SSE/visibleWhen。
