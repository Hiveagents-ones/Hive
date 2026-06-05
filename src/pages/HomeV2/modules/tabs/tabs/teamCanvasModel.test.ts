import { describe, it, expect } from 'vitest';
import { roleColorVar, buildTeamGraph, computeHighlight, ROLE_COLOR_COUNT } from './teamCanvasModel';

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
    expect((r1.data as { ownerColors: string[] }).ownerColors).toEqual(['var(--color-chart-1)']);
    expect((r3.data as { ownerColors: string[] }).ownerColors).toEqual(['var(--color-chart-2)']);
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
  it('accumulates ownerColors in ascending role index order when shared', () => {
    const sharedRoles = [
      { name: '前端', brief: 'b1', assignedRequirementIds: ['1', '2'] },
      { name: '后端', brief: 'b2', assignedRequirementIds: ['1', '3'] },
    ];
    const { nodes } = buildTeamGraph(sharedRoles, reqs, 600);
    const r1 = nodes.find((n) => n.id === 'req-1')!;
    expect((r1.data as { ownerColors: string[] }).ownerColors).toEqual([
      'var(--color-chart-1)',
      'var(--color-chart-2)',
    ]);
  });
  it('creates orphan role at fallback and skips edges to missing reqs', () => {
    const orphanRoles = [
      { name: '前端', brief: 'b1', assignedRequirementIds: ['1', '2'] },
      { name: '幽灵', brief: 'b2', assignedRequirementIds: ['999'] },
    ];
    const { nodes, edges } = buildTeamGraph(orphanRoles, reqs, 600);
    const role1 = nodes.find((n) => n.id === 'role-1')!;
    expect(role1).toBeTruthy();
    // role-1 has no resolvable reqs -> falls back to spreadCenters(2, 600)[1] = 540, x = 540 - 220/2
    expect(role1.position.x).toBeCloseTo(540 - 220 / 2, 5);
    expect(edges.find((e) => e.id === 'e-999-1')).toBeUndefined();
  });
  it('keeps req x positions strictly increasing under narrow width', () => {
    const { nodes } = buildTeamGraph(roles, reqs, 50);
    const xs = ['req-1', 'req-2', 'req-3'].map(
      (id) => nodes.find((n) => n.id === id)!.position.x,
    );
    expect(xs[0]).toBeLessThan(xs[1]);
    expect(xs[1]).toBeLessThan(xs[2]);
  });
});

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
