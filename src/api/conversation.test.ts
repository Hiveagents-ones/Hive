import { describe, it, expect, vi } from 'vitest';

describe('chatStream event dispatch', () => {
  it('routes coupling_estimate event to onCouplingEstimate callback', async () => {
    const { _dispatchChatCentrifugoMessage } = await import('./conversation');
    const onCouplingEstimate = vi.fn();
    const data = {
      type: 'coupling_estimate',
      tier: 'B',
      project_archetype: 'spa_complex',
      expected_convergence: '70%',
      true_conflict_centrals: ['payment_flow'],
      reasoning: 'test',
      split_recommendations: [],
    };
    _dispatchChatCentrifugoMessage(data, { onCouplingEstimate });
    expect(onCouplingEstimate).toHaveBeenCalledWith(data);
  });

  it('routes blueprint event (with payload) to onBlueprintDone callback', async () => {
    const { _dispatchChatCentrifugoMessage } = await import('./conversation');
    const onBlueprintDone = vi.fn();
    const data = {
      type: 'blueprint',
      project_name: 'todo app',
      artifact_type: 'web',
      deployment_topology: 'static',
      deliverables: [{ name: 'index.html', format: 'html', description: '入口' }],
    };
    _dispatchChatCentrifugoMessage(data, { onBlueprintDone });
    expect(onBlueprintDone).toHaveBeenCalledWith(data);
  });

  it('blueprint_done event is a no-op (empty completion signal)', async () => {
    const { _dispatchChatCentrifugoMessage } = await import('./conversation');
    const onBlueprintDone = vi.fn();
    _dispatchChatCentrifugoMessage({ type: 'blueprint_done' }, { onBlueprintDone });
    expect(onBlueprintDone).not.toHaveBeenCalled();
  });

  it('routes coupling_done event to onCouplingDone callback', async () => {
    const { _dispatchChatCentrifugoMessage } = await import('./conversation');
    const onCouplingDone = vi.fn();
    const data = { type: 'coupling_done' };
    _dispatchChatCentrifugoMessage(data, { onCouplingDone });
    expect(onCouplingDone).toHaveBeenCalledWith(data);
  });
});

// Mock the realtime module so chatStream can import it without
// actually connecting to Centrifugo during these tests. The mock
// subscribeToChannel synchronously fires a 'done' event so the
// stream-completion Promise inside chatStream resolves immediately.
vi.mock('../api/realtime', () => ({
  makeChannel: vi.fn(() => 'chat:test:stream-id'),
  getRealtimeClient: vi.fn(async () => ({})),
  subscribeToChannel: vi.fn(
    (
      _client: unknown,
      _channel: string,
      onMessage: (data: Record<string, unknown>) => void,
    ) => {
      // Fire 'done' on next tick so chatStream awaits resolve.
      setTimeout(() => onMessage({ type: 'done' }), 0);
      return {
        ready: Promise.resolve(),
        cleanup: vi.fn(),
      };
    },
  ),
}));

