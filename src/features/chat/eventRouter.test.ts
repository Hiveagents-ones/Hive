import { describe, it, expect, beforeEach } from 'vitest';
import { buildEventRouter } from './eventRouter';
import { useChatStreamStore } from './chatStreamStore';

describe('eventRouter', () => {
  beforeEach(() => {
    useChatStreamStore.getState().reset();
  });

  it('onToken accumulates into store.dialog.streamingContent', () => {
    const r = buildEventRouter();
    r.onToken?.('Hi');
    r.onToken?.(' there');
    expect(useChatStreamStore.getState().dialog.streamingContent).toBe('Hi there');
  });

  it('onCouplingEstimate sets coupling slice ready', () => {
    const r = buildEventRouter();
    r.onCouplingEstimate?.({
      type: 'coupling_estimate',
      tier: 'B',
      project_archetype: 'spa_complex',
      expected_convergence: '70%',
      true_conflict_centrals: ['x'],
      reasoning: 'r',
      split_recommendations: [],
    });
    expect(useChatStreamStore.getState().coupling.ready).toBe(true);
    expect(useChatStreamStore.getState().coupling.tier).toBe('B');
  });

  it('onBlueprintDone sets blueprint slice ready', () => {
    const r = buildEventRouter();
    r.onBlueprintDone?.({
      type: 'blueprint_done',
      project_name: 'todo',
      artifact_type: 'web',
      deployment_topology: 'static',
      deliverables: [{ name: 'i.html', format: 'html', description: 'x' }],
    });
    expect(useChatStreamStore.getState().blueprint.ready).toBe(true);
    expect(useChatStreamStore.getState().blueprint.project_name).toBe('todo');
  });

  // 实际字段: ChatStreamRequirementStartEvent={index,isImplicit}
  // ChatStreamRequirementTokenEvent={content,index}
  // ChatStreamRequirementEndEvent={index,isImplicit}
  // id 在 store 里是 String(index)
  it('onRequirementStart and onRequirementToken stream into items', () => {
    const r = buildEventRouter();
    r.onRequirementStart?.({ index: 0, isImplicit: false });
    r.onRequirementToken?.({ content: 'todo ', index: 0 });
    r.onRequirementToken?.({ content: 'list', index: 0 });
    const item = useChatStreamStore.getState().requirements.items.find(x => x.id === '0');
    expect(item?.content).toBe('todo list');
  });

  it('onRequirementEnd finalises the requirement', () => {
    const r = buildEventRouter();
    r.onRequirementStart?.({ index: 1, isImplicit: true });
    r.onRequirementToken?.({ content: 'implicit req', index: 1 });
    r.onRequirementEnd?.({ index: 1, isImplicit: true });
    const item = useChatStreamStore.getState().requirements.items.find(x => x.id === '1');
    expect(item).toBeDefined();
    expect(item?.isImplicit).toBe(true);
  });

  it('onFeatureDecisions stores decisions with generate_prototype mapped', () => {
    const r = buildEventRouter();
    r.onFeatureDecisions?.({ decisions: { generatePrototype: true, prototypeAction: 'create' } });
    expect(useChatStreamStore.getState().requirements.decisions?.generate_prototype).toBe(true);
  });

  it('onDesignSessionReady sets design sessionId', () => {
    const r = buildEventRouter();
    r.onDesignSessionReady?.({ sessionId: 'sess-123', action: 'create' });
    expect(useChatStreamStore.getState().design.sessionId).toBe('sess-123');
  });

  it('onDesignError sets design phase to error', () => {
    const r = buildEventRouter();
    r.onDesignError?.({ error: 'design failed' });
    expect(useChatStreamStore.getState().design.phase).toBe('error');
    expect(useChatStreamStore.getState().design.error).toBe('design failed');
  });

  it('onError sets conversation status=error', () => {
    const r = buildEventRouter();
    r.onError?.('boom');
    expect(useChatStreamStore.getState().conversation.status).toBe('error');
    expect(useChatStreamStore.getState().conversation.error).toBe('boom');
  });

  // P-F: team estimate + project_attached events
  it('onTeamEstimateStart flips teamEstimate.isEstimating', () => {
    const r = buildEventRouter();
    r.onTeamEstimateStart?.({ message: '正在估算' });
    expect(useChatStreamStore.getState().teamEstimate.isEstimating).toBe(true);
  });

  it('onRoleEstimate appends role with assignedRequirementIds', () => {
    const r = buildEventRouter();
    r.onTeamEstimateStart?.({ message: 'starting' });
    r.onRoleEstimate?.({
      role: { name: 'frontend', brief: 'UI', assignedRequirementIds: ['1', '2'] },
      index: 0,
      total: 1,
    });
    const state = useChatStreamStore.getState().teamEstimate;
    expect(state.roles).toHaveLength(1);
    expect(state.roles[0].name).toBe('frontend');
    expect(state.roles[0].assignedRequirementIds).toEqual(['1', '2']);
  });

  it('onTeamEstimateEnd clears isEstimating and stores error', () => {
    const r = buildEventRouter();
    r.onTeamEstimateStart?.({ message: 'go' });
    r.onTeamEstimateEnd?.({ roleCount: 0, error: 'llm timeout' });
    const state = useChatStreamStore.getState().teamEstimate;
    expect(state.isEstimating).toBe(false);
    expect(state.error).toBe('llm timeout');
  });

  it('onProjectAttached stores projectId', () => {
    const r = buildEventRouter();
    r.onProjectAttached?.({ projectId: 42, name: 'todo' });
    expect(useChatStreamStore.getState().projectId).toBe(42);
  });
});
