import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  listSkills, getCreatorDashboardStats,
  decideSkillProposal, decideSkillProposalsBatch,
} from './skill';

vi.mock('./client', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));
import apiClient from './client';

describe('skill API extended (Wave 2)', () => {
  beforeEach(() => vi.clearAllMocks());

  it('listSkills with withMetrics adds query param', async () => {
    (apiClient.get as any).mockResolvedValue({ data: { results: [] } });
    await listSkills({ mine: true, withMetrics: true });
    expect(apiClient.get).toHaveBeenCalledWith(
      expect.stringMatching(/with_metrics=true/),
    );
  });

  it('getCreatorDashboardStats hits /me/dashboard-stats/', async () => {
    (apiClient.get as any).mockResolvedValue({
      data: {
        total_calls: 100, total_calls_trend_pct: 25.5,
        online_count: 2, promotion_count: 1,
        total_users: 50, total_users_trend_pct: 10.0,
        total_income: 5000, pending_income: 100,
        as_of: '2026-05-20T00:00:00Z',
      },
    });
    const r = await getCreatorDashboardStats();
    expect(apiClient.get).toHaveBeenCalledWith('/me/dashboard-stats/');
    expect(r.totalCalls).toBe(100);
    expect(r.pendingIncome).toBe(100);
  });

  it('decideSkillProposal routes through decide-batch (ids=[id])', async () => {
    // Single decide intentionally proxies decide-batch to keep one body schema.
    (apiClient.post as any).mockResolvedValue({
      data: { decided: 1, results: [{ id: 42, ok: true }] },
    });
    await decideSkillProposal('round-uuid', 42, 'approve');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/rounds/round-uuid/skill-proposals/decide-batch/',
      { ids: [42], action: 'approve' },
    );
  });

  it('decideSkillProposalsBatch posts batch decision', async () => {
    (apiClient.post as any).mockResolvedValue({
      data: { decided: 3, results: [{ id: 1, ok: true }] },
    });
    const r = await decideSkillProposalsBatch('round-uuid', [1, 2, 3], 'reject');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/rounds/round-uuid/skill-proposals/decide-batch/',
      { ids: [1, 2, 3], action: 'reject' },
    );
    expect(r.decided).toBe(3);
  });
});
