import type { ChatStreamCallbacks } from '@/api/conversation';
import { useChatStreamStore } from './chatStreamStore';
import { cleanRequirementContent } from './cleanRequirementContent';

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
    // 仅标记流式结束；最终内容由 onRequirement 写入。
    // 若没收到 onRequirement (例如纯 token 流模式)，保留 token 累积内容。
    onRequirementEnd: (data) => {
      const id = String(data.index);
      const existing = s().requirements.items.find(r => r.id === id);
      s().endRequirement(id, {
        id,
        // token 累积值可能是整段 JSON（onRequirement 未到达时）——
        // 落库前清洗成人类可读文本
        content: cleanRequirementContent(existing?.content ?? ''),
        type: existing?.type ?? 'requirement',
        isImplicit: data.isImplicit ?? existing?.isImplicit ?? false,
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

    // ChatStreamRequirementEvent: 解析好的完整 Requirement 对象。
    // 用 index 匹配 store 中的 streamingId 项,覆盖累积的 raw token 内容。
    onRequirement: (data) => {
      const id = String(data.index);
      s().endRequirement(id, {
        id,
        content: data.requirement.content ?? '',
        type: data.requirement.type ?? 'requirement',
        isImplicit: data.isImplicit ?? false,
        deliveryStandards: data.requirement.deliveryStandards ?? [],
      });
    },

    // ChatStreamRequirementsEvent: 批量发送 — 一次性替换 store items
    onRequirements: (data) => {
      data.requirements.forEach((req, idx) => {
        const id = String(idx);
        s().startRequirement(id);
        s().endRequirement(id, {
          id,
          content: req.content ?? '',
          type: req.type ?? 'requirement',
          isImplicit: false,
          deliveryStandards: req.deliveryStandards ?? [],
        });
      });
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

    // ChatStreamDoneEvent: { type, userMessage, assistantMessage, requirementsCreated, requirementsUpdated, deliverables }
    // 后端只回传新增/修改过的 requirements;首轮空 store 全量,追问轮按 id 合并保留未变更的旧需求。
    onDone: (data) => {
      const created = Array.isArray(data.requirementsCreated) ? data.requirementsCreated : [];
      const updated = Array.isArray(data.requirementsUpdated) ? data.requirementsUpdated : [];

      const toV2 = (r: Record<string, unknown>, fallbackIdx: number) => ({
        id: r.id != null ? String(r.id) : String(fallbackIdx),
        content: (r.content as string) ?? '',
        type: (r.type as string) ?? 'requirement',
        isImplicit: (r.isImplicit as boolean) ?? false,
        deliveryStandards: Array.isArray(r.deliveryStandards)
          ? (r.deliveryStandards as Array<string | { content?: string }>).map((d) =>
              typeof d === 'string' ? d : (d?.content ?? ''),
            ).filter(Boolean)
          : [],
        reason: (r.reason as string) ?? '',
      });

      if (created.length > 0 || updated.length > 0) {
        // 流式过程中 startRequirement 创建过 id="0","1",... 占位项,
        // 内容是 onRequirementToken 累积的 raw JSON token。
        // onDone 时丢弃这些占位,只保留真实 backend id (大整数)。
        const existing = s().requirements.items.filter(
          (r) => !/^\d{1,3}$/.test(r.id),
        );
        const byId = new Map(existing.map((r) => [r.id, r]));
        // requirementsCreated/Updated 都按 backend id upsert;未提及的旧需求保留
        [...created, ...updated].forEach((r, idx) => {
          const v2 = toV2(r as unknown as Record<string, unknown>, byId.size + idx);
          byId.set(v2.id, v2);
        });
        s().setRequirements(Array.from(byId.values()));
      }

      if (Array.isArray(data.deliverables) && data.deliverables.length > 0) {
        s().setDeliverables(data.deliverables);
      }
      s().markDone({});
    },

    onError: (err) => s().markError(err),
  };
}
