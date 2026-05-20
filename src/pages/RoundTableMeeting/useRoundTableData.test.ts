import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { useRoundTableData } from './useRoundTableData';

vi.mock('@/api/client', () => ({
  default: {
    get: vi.fn(),
  },
}));
import apiClient from '@/api/client';

describe('useRoundTableData', () => {
  beforeEach(() => vi.clearAllMocks());

  it('fetches round detail first then 5 project-scoped endpoints', async () => {
    (apiClient.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      const map: Record<string, unknown> = {
        '/execution/rounds/round-uuid/': {
          data: {
            id: 'round-uuid', status: 'running', round_number: 1,
            started_at: '2026-05-20T00:00:00Z', completed_at: null,
            project: 42, project_name: 'demo',
          },
        },
        '/team-members/?project=42': { data: { results: [{ id: 1, role: 'frontend' }] } },
        '/agent-thinkings/?project=42': { data: { results: [] } },
        '/agent-collaborations/?project=42&ordering=-created_at&page_size=50': { data: { results: [] } },
        '/agent-task-items/?project=42': { data: { results: [] } },
        '/decisions/?project=42': { data: { results: [] } },
      };
      return Promise.resolve(map[url] ?? { data: { results: [] } });
    });

    const { result } = renderHook(() => useRoundTableData('round-uuid'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.round?.roundNumber).toBe(1);
    expect(result.current.round?.project).toBe(42);
    expect(result.current.teamMembers).toHaveLength(1);
    expect(result.current.teamMembers[0].role).toBe('frontend');
  });

  it('skips fetch when roundId is null', async () => {
    const { result } = renderHook(() => useRoundTableData(null));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(apiClient.get).not.toHaveBeenCalled();
  });

  it('surfaces error when round has no project', async () => {
    (apiClient.get as ReturnType<typeof vi.fn>).mockResolvedValue({
      data: { id: 'r', round_number: 1, status: 'running', project: null },
    });
    const { result } = renderHook(() => useRoundTableData('r'));
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.error).toContain('project');
  });
});
