import { describe, it, expect, beforeEach } from 'vitest';
import { useChatStreamStore, teamPlanToRoles } from './chatStreamStore';
import { INITIAL_STATE } from './chatStreamStore.types';

describe('chatStreamStore', () => {
  beforeEach(() => {
    useChatStreamStore.setState({ ...INITIAL_STATE }, true);
  });

  it('starts at INITIAL_STATE', () => {
    expect(useChatStreamStore.getState().conversation.status).toBe('idle');
    expect(useChatStreamStore.getState().dialog.messages).toEqual([]);
  });

  it('startSend transitions status to sending and clears streamingContent', () => {
    useChatStreamStore.setState({ dialog: { ...INITIAL_STATE.dialog, streamingContent: 'leftover' } });
    useChatStreamStore.getState().startSend('hello');
    expect(useChatStreamStore.getState().conversation.status).toBe('sending');
    expect(useChatStreamStore.getState().dialog.streamingContent).toBe('');
  });

  it('appendToken accumulates tokens', () => {
    useChatStreamStore.getState().appendToken('Hel');
    useChatStreamStore.getState().appendToken('lo');
    expect(useChatStreamStore.getState().dialog.streamingContent).toBe('Hello');
  });

  it('startRequirement and appendRequirementToken stream into items', () => {
    const s = useChatStreamStore.getState();
    s.startRequirement('r1');
    s.appendRequirementToken('r1', 'todo ');
    s.appendRequirementToken('r1', 'list');
    const item = useChatStreamStore.getState().requirements.items.find(r => r.id === 'r1');
    expect(item?.content).toBe('todo list');
    expect(useChatStreamStore.getState().requirements.streamingId).toBe('r1');
  });

  it('endRequirement finalizes content and clears streamingId', () => {
    const s = useChatStreamStore.getState();
    s.startRequirement('r1');
    s.endRequirement('r1', {
      id: 'r1', content: '需求 1', type: 'requirement',
      isImplicit: false, deliveryStandards: ['标准 A'],
    });
    expect(useChatStreamStore.getState().requirements.items[0].content).toBe('需求 1');
    expect(useChatStreamStore.getState().requirements.streamingId).toBeNull();
  });

  it('setBlueprint marks ready=true', () => {
    useChatStreamStore.getState().setBlueprint({
      project_name: 'todo', artifact_type: 'web',
      deployment_topology: 'static',
      deliverables: [{ name: 'index.html', format: 'html', description: 'x' }],
    });
    expect(useChatStreamStore.getState().blueprint.ready).toBe(true);
    expect(useChatStreamStore.getState().blueprint.project_name).toBe('todo');
  });

  it('setCouplingEstimate marks ready=true with tier', () => {
    useChatStreamStore.getState().setCouplingEstimate({
      tier: 'B', archetype: 'spa_complex', expected_convergence: '70%',
      true_conflict_centrals: ['payment'], reasoning: 'x', split_recommendations: [],
    });
    expect(useChatStreamStore.getState().coupling.ready).toBe(true);
    expect(useChatStreamStore.getState().coupling.tier).toBe('B');
  });

  it('setDesignPhase with error sets error field', () => {
    useChatStreamStore.getState().setDesignPhase('error', 'oops');
    expect(useChatStreamStore.getState().design.phase).toBe('error');
    expect(useChatStreamStore.getState().design.error).toBe('oops');
  });

  it('markError sets status=error and conversation.error', () => {
    useChatStreamStore.getState().markError('boom');
    expect(useChatStreamStore.getState().conversation.status).toBe('error');
    expect(useChatStreamStore.getState().conversation.error).toBe('boom');
  });

  it('reset returns to INITIAL_STATE', () => {
    useChatStreamStore.getState().appendToken('hi');
    useChatStreamStore.getState().reset();
    expect(useChatStreamStore.getState().dialog.streamingContent).toBe('');
  });

  it('hydrateTeamEstimate populates roles and clears estimating/error', () => {
    useChatStreamStore.setState({
      teamEstimate: { isEstimating: true, roles: [], error: 'old' },
    });
    useChatStreamStore.getState().hydrateTeamEstimate([
      { name: '前端', brief: 'b', assignedRequirementIds: ['1'] },
    ]);
    const te = useChatStreamStore.getState().teamEstimate;
    expect(te.isEstimating).toBe(false);
    expect(te.error).toBe('');
    expect(te.roles).toHaveLength(1);
    expect(te.roles[0].name).toBe('前端');
  });

  it('hydrates only active persisted requirements', () => {
    useChatStreamStore.getState().hydrateFromConversation({
      id: 42,
      requirements: [
        {
          id: 1,
          content: '历史已通过需求',
          status: 'passed',
          deliveryStandards: ['旧标准'],
        },
        {
          id: 2,
          content: '当前待执行需求',
          status: 'active',
          role: '前端开发',
          deliveryStandards: ['新标准'],
        },
      ],
    });

    expect(useChatStreamStore.getState().requirements.items).toEqual([
      expect.objectContaining({
        id: '2',
        content: '当前待执行需求',
        status: 'active',
        role: '前端开发',
      }),
    ]);
  });
});

describe('teamPlanToRoles', () => {
  it('maps persisted team_plan to EstimatedRole, coercing ids to string', () => {
    const raw = [
      { name: '前端工程师', brief: '负责 UI', assignedRequirementIds: [1, '2'] },
      { name: '后端工程师', brief: '负责 API', assignedRequirementIds: ['3'] },
    ];
    expect(teamPlanToRoles(raw)).toEqual([
      { name: '前端工程师', brief: '负责 UI', assignedRequirementIds: ['1', '2'] },
      { name: '后端工程师', brief: '负责 API', assignedRequirementIds: ['3'] },
    ]);
  });

  it('drops entries without a name and tolerates missing fields', () => {
    const raw = [
      { name: '', brief: 'x', assignedRequirementIds: ['1'] },
      { brief: 'no name' },
      { name: '运维', brief: '' },
    ];
    expect(teamPlanToRoles(raw)).toEqual([
      { name: '运维', brief: '', assignedRequirementIds: [] },
    ]);
  });

  it('returns [] for null / undefined / non-array', () => {
    expect(teamPlanToRoles(null)).toEqual([]);
    expect(teamPlanToRoles(undefined)).toEqual([]);
    expect(teamPlanToRoles({})).toEqual([]);
  });
});
