import type { ChatStreamCallbacks } from '@/api/conversation';
import { useChatStreamStore } from './chatStreamStore';

/**
 * 1:1 把 chatStream 回调路由到 store actions。
 * 唯一的 SSE → state 桥梁。
 *
 * 字段名说明（来源: src/api/conversation.ts）：
 * - ChatStreamRequirementStartEvent: { index: number; isImplicit?: boolean }
 * - ChatStreamRequirementTokenEvent: { content: string; index: number }
 * - ChatStreamRequirementEndEvent:   { index: number; isImplicit?: boolean }
 * - ChatStreamDesignSessionReadyEvent: { sessionId: string; action: 'create'|'modify' }
 * - ChatStreamDesignErrorEvent: { error: string }
 * - ChatStreamFeatureDecisionsEvent: { decisions: { generatePrototype: boolean; ... } }
 * - ChatStreamDoneEvent: { type, userMessage, assistantMessage, requirementsCreated, ... }
 *   （无 completeness 字段，markDone 传空 payload）
 */
export function buildEventRouter(): ChatStreamCallbacks {
  const s = useChatStreamStore.getState;
  return {
    onToken: (token) => s().appendToken(token),

    onStatus: () => {
      // 状态切换由 onToken/onDone 等驱动，noop
    },

    // ChatStreamRequirementStartEvent: { index, isImplicit? }
    // store.startRequirement 接受 id: string，用 String(index) 作为 id
    onRequirementStart: (data) => s().startRequirement(String(data.index)),

    // ChatStreamRequirementTokenEvent: { content, index }
    onRequirementToken: (data) => s().appendRequirementToken(String(data.index), data.content),

    // ChatStreamRequirementEndEvent: { index, isImplicit? }
    // endRequirement 需要完整 Requirement 对象；从 store 中取当前已流式内容合并
    onRequirementEnd: (data) => {
      const id = String(data.index);
      const existing = s().requirements.items.find(r => r.id === id);
      s().endRequirement(id, {
        id,
        content: existing?.content ?? '',
        type: existing?.type ?? 'requirement',
        isImplicit: data.isImplicit ?? false,
        deliveryStandards: existing?.deliveryStandards ?? [],
      });
    },

    // Bulk save event (qwen feature_decisions path emits no per-token
    // requirement_* stream, only this one). Replace store items wholesale
    // with DB-backed list so TeamTab's explicitReqs filter has data.
    onRequirementsSaved: (data) => {
      s().replaceRequirements(
        data.requirements.map((r) => ({
          id: r.id,
          content: r.content,
          type: r.type,
          isImplicit: r.isImplicit,
          deliveryStandards: r.deliveryStandards,
        })),
      );
    },

    // ChatStreamFeatureDecisionsEvent: { decisions: { generatePrototype: boolean; ... } }
    // store.FeatureDecisions 用 generate_prototype（snake_case），需映射
    onFeatureDecisions: (data) => s().setDecisions({
      generate_prototype: data.decisions.generatePrototype,
      prototypeAction: data.decisions.prototypeAction,
      generateImage: data.decisions.generateImage,
      triggerReason: data.decisions.triggerReason,
    }),

    // ChatStreamBlueprintDoneEvent: { type, project_name, artifact_type, deployment_topology, deliverables }
    // Defensive: any field may be missing if backend mixes the 'blueprint'
    // and 'blueprint_done' events; fall back so .length / .map don't blow up
    // downstream visibleWhen filters (filesTab reads deliverables.length).
    onBlueprintDone: (data) => s().setBlueprint({
      project_name: data.project_name ?? '',
      artifact_type: data.artifact_type ?? '',
      deployment_topology: data.deployment_topology ?? '',
      deliverables: Array.isArray(data.deliverables) ? data.deliverables : [],
    }),

    // ChatStreamCouplingEstimateEvent: { type, tier, project_archetype, expected_convergence, ... }
    onCouplingEstimate: (data) => s().setCouplingEstimate({
      tier: data.tier,
      archetype: data.project_archetype,
      expected_convergence: data.expected_convergence,
      true_conflict_centrals: data.true_conflict_centrals,
      reasoning: data.reasoning,
      split_recommendations: data.split_recommendations,
    }),

    onCouplingDone: () => {
      // coupling.ready 已经在 setCouplingEstimate 中标 true，noop
    },

    // ChatStreamDesignSessionReadyEvent: { sessionId: string; action: 'create'|'modify' }
    onDesignSessionReady: (data) => s().setDesignSession(data.sessionId),

    onDesignStart: () => s().setDesignPhase('streaming'),

    onDesignDone: () => s().setDesignPhase('done'),

    // ChatStreamDesignErrorEvent: { error: string }
    onDesignError: (data) => s().setDesignPhase('error', data.error ?? 'design failed'),

    // P-F: in-stream team estimator events
    // ChatStreamTeamEstimateStartEvent: { message }
    onTeamEstimateStart: () => s().setTeamEstimating(),

    // ChatStreamRoleEstimateEvent: { role: { name, brief, assignedRequirementIds }, index, total }
    onRoleEstimate: (data) => s().appendRole({
      name: data.role.name,
      brief: data.role.brief,
      assignedRequirementIds: data.role.assignedRequirementIds,
    }),

    // ChatStreamTeamEstimateEndEvent: { roleCount, error }
    onTeamEstimateEnd: (data) => s().finishTeamEstimate(data.error ?? ''),

    // ProjectAttachedEvent: { projectId, name }
    onProjectAttached: (data) => s().setProjectId(data.projectId),

    // ChatStreamDoneEvent: { type, userMessage, assistantMessage, requirementsCreated, ... }
    // 无 completeness 字段；传空 payload 让 markDone 用 store 默认值
    onDone: () => {
      s().markDone({});
    },

    onError: (err) => s().markError(err),
  };
}
