import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor, act } from '@testing-library/react';
import { useRoundTableData } from './useRoundTableData';

vi.mock('@/api/client', () => ({
  default: {
    get: vi.fn(),
  },
}));
import apiClient from '@/api/client';

// Use vi.hoisted so the variable is available in the hoisted vi.mock factory
const { mockSubscribeToChannel } = vi.hoisted(() => ({
  mockSubscribeToChannel: vi.fn(),
}));

// Mock realtime so SSE useEffect doesn't try to connect in tests
vi.mock('@/api/realtime', () => ({
  getRealtimeClient: vi.fn().mockResolvedValue({}),
  makeChannel: vi.fn((_ns: string, id: string) => `execution:${id}`),
  subscribeToChannel: mockSubscribeToChannel,
}));

describe('useRoundTableData', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Default: subscribeToChannel returns a cleanup handle; onMessage captured via arg
    mockSubscribeToChannel.mockImplementation(
      (_client: unknown, _channel: string, _onMessage: (data: Record<string, unknown>) => void) => ({
        cleanup: vi.fn(),
        ready: Promise.resolve(),
      }),
    );
  });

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

  it('appends agent_thinking SSE event to liveThinkings', async () => {
    (apiClient.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      const map: Record<string, unknown> = {
        '/execution/rounds/round-sse/': {
          data: {
            id: 'round-sse', status: 'running', round_number: 2,
            started_at: null, completed_at: null, project: 99,
          },
        },
        '/team-members/?project=99': { data: { results: [] } },
        '/agent-thinkings/?project=99': { data: { results: [] } },
        '/agent-collaborations/?project=99&ordering=-created_at&page_size=50': { data: { results: [] } },
        '/agent-task-items/?project=99': { data: { results: [] } },
        '/decisions/?project=99': { data: { results: [] } },
      };
      return Promise.resolve(map[url] ?? { data: { results: [] } });
    });

    // Capture the onMessage callback that the hook passes to subscribeToChannel
    let capturedOnMessage: ((data: Record<string, unknown>) => void) | null = null;
    mockSubscribeToChannel.mockImplementation(
      (_client: unknown, _channel: string, onMessage: (data: Record<string, unknown>) => void) => {
        capturedOnMessage = onMessage;
        return { cleanup: vi.fn(), ready: Promise.resolve() };
      },
    );

    const { result } = renderHook(() => useRoundTableData('round-sse'));
    await waitFor(() => expect(result.current.loading).toBe(false));

    // Confirm liveThinkings starts empty
    expect(result.current.liveThinkings).toHaveLength(0);

    // Wait for SSE subscription to be set up (async getRealtimeClient)
    await waitFor(() => expect(capturedOnMessage).not.toBeNull());

    // Simulate backend publishing agent_thinking SSE event
    await act(async () => {
      capturedOnMessage!({
        type: 'agent_thinking',
        execution_round_id: 'round-sse',
        agent_name: 'BackendAgent',
        thinking_content: 'Evaluating API design...',
        thinking_type: 'reasoning',
      });
    });

    expect(result.current.liveThinkings).toHaveLength(1);
    expect(result.current.liveThinkings[0].agentName).toBe('BackendAgent');
    expect(result.current.liveThinkings[0].content).toBe('Evaluating API design...');
    expect(result.current.liveThinkings[0].thinkingType).toBe('reasoning');
  });

  it('sets skillProposalReadyAt to non-null on skill_proposal_ready SSE event (type field)', async () => {
    (apiClient.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      const map: Record<string, unknown> = {
        '/execution/rounds/round-proposal/': {
          data: {
            id: 'round-proposal', status: 'running', round_number: 3,
            started_at: null, completed_at: null, project: 77,
          },
        },
        '/team-members/?project=77': { data: { results: [] } },
        '/agent-thinkings/?project=77': { data: { results: [] } },
        '/agent-collaborations/?project=77&ordering=-created_at&page_size=50': { data: { results: [] } },
        '/agent-task-items/?project=77': { data: { results: [] } },
        '/decisions/?project=77': { data: { results: [] } },
      };
      return Promise.resolve(map[url] ?? { data: { results: [] } });
    });

    let capturedOnMessage: ((data: Record<string, unknown>) => void) | null = null;
    mockSubscribeToChannel.mockImplementation(
      (_client: unknown, _channel: string, onMessage: (data: Record<string, unknown>) => void) => {
        capturedOnMessage = onMessage;
        return { cleanup: vi.fn(), ready: Promise.resolve() };
      },
    );

    const { result } = renderHook(() => useRoundTableData('round-proposal'));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.skillProposalReadyAt).toBeNull();

    await waitFor(() => expect(capturedOnMessage).not.toBeNull());

    // Simulate Wave 3 SSE: type field
    await act(async () => {
      capturedOnMessage!({ type: 'skill_proposal_ready' });
    });

    expect(result.current.skillProposalReadyAt).not.toBeNull();
  });

  it('sets skillProposalReadyAt on skill_proposal_ready via legacy event field', async () => {
    (apiClient.get as ReturnType<typeof vi.fn>).mockImplementation((url: string) => {
      const map: Record<string, unknown> = {
        '/execution/rounds/round-legacy/': {
          data: {
            id: 'round-legacy', status: 'running', round_number: 4,
            started_at: null, completed_at: null, project: 88,
          },
        },
        '/team-members/?project=88': { data: { results: [] } },
        '/agent-thinkings/?project=88': { data: { results: [] } },
        '/agent-collaborations/?project=88&ordering=-created_at&page_size=50': { data: { results: [] } },
        '/agent-task-items/?project=88': { data: { results: [] } },
        '/decisions/?project=88': { data: { results: [] } },
      };
      return Promise.resolve(map[url] ?? { data: { results: [] } });
    });

    let capturedOnMessage: ((data: Record<string, unknown>) => void) | null = null;
    mockSubscribeToChannel.mockImplementation(
      (_client: unknown, _channel: string, onMessage: (data: Record<string, unknown>) => void) => {
        capturedOnMessage = onMessage;
        return { cleanup: vi.fn(), ready: Promise.resolve() };
      },
    );

    const { result } = renderHook(() => useRoundTableData('round-legacy'));
    await waitFor(() => expect(result.current.loading).toBe(false));

    expect(result.current.skillProposalReadyAt).toBeNull();

    await waitFor(() => expect(capturedOnMessage).not.toBeNull());

    // Simulate Wave 2 legacy: event field (type field absent / irrelevant)
    await act(async () => {
      capturedOnMessage!({ type: 'other_event', event: 'skill_proposal_ready' });
    });

    expect(result.current.skillProposalReadyAt).not.toBeNull();
  });
});
