import { useEffect, useRef, useState } from 'react';
import apiClient from '@/api/client';
import { keysToCamelCase } from '@/api/utils';
import { getRealtimeClient, makeChannel, subscribeToChannel } from '@/api/realtime';
import { isTransientPhase } from '@/utils/roundPhaseNav';
import type {
  TopologyResponse,
  TopologyUpdateEvent,
  TopologyNode,
} from '@/api/execution';

export interface TeamMember {
  id: number;
  role: string;
  status: 'Complete' | 'Error' | 'Working' | 'Await';
  progress: number;
  progressTotal: number;
  cost: string;
  agent: { id: number; agentNo: string; name?: string; duty?: string };
  persona: string;
  isDeptManager: boolean;
  isQa: boolean;
}

export interface AgentThinking {
  id: number;
  agent: number;  // FK to Agent.id
  content: string;
  createdAt: string;
}

export interface AgentCollaboration {
  id: number;
  agent: number;  // FK to Agent.id
  agentNo: string;
  direction: 'sent' | 'received';
  fromAgentId: number | null;
  toAgentId: number | null;
  /** Mail subject for WorkSpace Mailbox; backend derives from content head if blank. */
  title: string;
  content: string;
  /** 1 = 首轮, 2+ = 增量轮。 */
  innerRoundNumber: number;
  createdAt: string;
}

/**
 * SSE live stream types (NOT REST schema).
 *
 * Backend publishes `agent_thinking` with `agent_name` (string), no integer agent_id.
 * Backend publishes `collaboration_message` with `sender_agent_id` (string runtime id).
 * These are kept separate from REST snapshot arrays — do NOT merge.
 */
export interface LiveThinking {
  /** String agent name from SSE event (e.g. "BackendAgent"); may match teamMember.role */
  agentName: string;
  content: string;
  /** e.g. 'reasoning' | 'planning' | 'task_received' */
  thinkingType: string;
  /** ISO timestamp added client-side on receipt */
  ts: string;
}

export interface LiveCollab {
  /** String runtime id from SSE (e.g. "Agent-665-1-1132f8"); NOT integer FK */
  senderAgentId: string;
  senderRole: string;
  msgType: string;
  content: string;
  targetAgentId: string | null;
  targetRole: string | null;
  /** ISO timestamp added client-side on receipt */
  ts: string;
}

/**
 * Persisted round-table collaboration message — pulled from
 * ``/api/v1/observability/timeline/?event_type=collaboration_message`` and
 * augmented in real time by SSE.
 *
 * R1 / R2 / R3 通过 ``ContainerOrchestrator._publish_consensus_collab``
 * 落到 TimelineEvent,metadata 中带 ``phase`` 字段。前端在 timeline endpoint
 * 拉到的就是这些。已结束的 round 也能完整回放。
 */
export interface TimelineCollab {
  /** TimelineEvent.id (uuid) */
  id: string;
  /** Phase tag: consensus_r1 / consensus_r2 / consensus_r3 / consensus_r3_final / "" (execution-phase collab) */
  phase: string;
  /** SSE-style msg_type — consensus_round1 / consensus_manager / consensus_round3 / consensus_final / broadcast / ... */
  msgType: string;
  /** Logical round index 1..3 for round-table phases; 0 for execution-phase collab */
  roundIndex: number;
  /** Sender runtime id ("manager" for Manager LLM turns) */
  senderAgentId: string;
  senderRole: string;
  /** Full content (truncated to 8000 on backend) */
  content: string;
  /** TimelineEvent.timestamp — used for ordering and dedup against SSE */
  timestamp: string;
  /** Inner round (1 = 首轮; 2+ = 增量轮)从 metadata 拷贝。 */
  innerRoundNumber: number;
}

export interface AgentTaskItem {
  id: number;
  agent: number;  // FK to Agent.id
  agentNo: string;
  /** Sidecar's stable upsert key (``<agent_id>/<subtask_id>``). Empty
   *  for older rows pre-task_uid migration. */
  taskUid: string;
  category: string;
  content: string;
  isChecked: boolean;
  /** waiting | working | done | error — precise lifecycle for WorkSpace gantt. */
  status: 'waiting' | 'working' | 'done' | 'error';
  /** 0-100 progress; complements ``status`` for the subtask list. */
  progress: number;
  /** Estimated / elapsed minutes; null when planner did not specify. */
  durationMinutes: number | null;
  startedAt: string | null;
  completedAt: string | null;
  order: number;
  /** 1 = 首轮, 2+ = 增量轮 / fix round。前端按这个分组让 V2 RoundTable
   *  sidebar 区分轮次,WorkSpace 默认只显示 max inner_round 的数据。 */
  innerRoundNumber: number;
}

export interface ProjectDecision {
  id: number;
  category: string;       // tech_stack | architecture | api_design | dependency | …
  key: string;            // e.g. "repo:frontend" or "/users"
  value: string;          // e.g. "React 19" or "GET,POST"
  description: string;
  isActive: boolean;
  roundIndex: number;
  madeByAgentName: string;
  createdAt: string;
}

export interface ExecutionProgressLite {
  // ``keysToCamelCase`` runs on the round detail response, so these
  // arrive in camelCase even though the Django serializer emits
  // snake_case on the wire.
  currentPhase: string;
  currentAgent?: string;
  currentTask?: string;
  progressPercent?: number;
  /** Latest inner round the orchestrator entered. 1 = 首轮; bumps to
   *  2+ when fix-round retries kick in. */
  currentInnerRound?: number;
}

export interface ExecutionRoundLite {
  id: string;
  status: string;
  roundNumber: number;
  startedAt: string | null;
  completedAt: string | null;
  project: number;
  projectName?: string;
  /** Aggregated stats from backend ExecutionRound — WorkSpace stats cards. */
  totalTokens?: number;
  totalCostUsd?: string | number;
  totalLlmCalls?: number;
  estimatedDurationMs?: number;
  estimatedCostUsd?: string | number;
  /** Outer round's inner-round counters (consensus retry mechanics). */
  currentInnerRound?: number;
  totalInnerRounds?: number;
  /** Nested ExecutionProgress (serialized in snake_case). Authoritative
   *  source for current pipeline stage; preferred over deriving from
   *  artifact presence. */
  progress?: ExecutionProgressLite | null;
}

export interface RoundTableData {
  loading: boolean;
  error: string | null;
  round: ExecutionRoundLite | null;
  teamMembers: TeamMember[];
  thinkings: AgentThinking[];
  collaborations: AgentCollaboration[];
  taskItems: AgentTaskItem[];
  decisions: ProjectDecision[];
  /** SSE live stream: transient agent thinking events (capped at 50) */
  liveThinkings: LiveThinking[];
  /** SSE live stream: transient collaboration message events (capped at 50) */
  liveCollabs: LiveCollab[];
  /**
   * Persisted round-table collaborations from
   * ``/api/v1/observability/timeline/?event_type=collaboration_message``.
   * Survives page refresh / historical replay; primary data source for
   * R1 / R2 / R3 stage content. SSE merely augments it in real time.
   */
  timelineCollabs: TimelineCollab[];
  /**
   * Monotonic counter incremented each time a `skill_proposal_ready` SSE
   * event arrives. Component watches this and opens the purchase modal on change.
   * Null before the first event.
   */
  skillProposalReadyAt: number | null;
  /**
   * Latest execution topology snapshot — populated from SSE
   * ``topology_init`` and incrementally patched by ``topology_update``.
   * Null until the first event arrives. Consumers that need a guaranteed
   * value (e.g. ``ProjectFlowChart``) keep their own REST fallback.
   */
  topologyData: TopologyResponse | null;
  refresh: () => Promise<void>;
}

/**
 * Fetch all data needed by RoundTableMeeting in parallel.
 *
 * Audit-fix: receives only `roundId` and chains:
 *   1. GET /execution/rounds/<roundId>/ → extract round.project (int pk)
 *   2. Use project id to fan out 5 project-scoped endpoints in parallel
 *
 * Args:
 *   roundId (`string | null`):
 *     Round UUID. When null, returns immediately with loading=false
 *     and empty arrays (no fetch triggered).
 *
 * Returns:
 *   `RoundTableData`:
 *     Full snapshot of round + all project-scoped data, plus a refresh
 *     callback. SSE subscription is added in Task 5.
 */
export function useRoundTableData(roundId: string | null): RoundTableData {
  const [loading, setLoading] = useState<boolean>(!!roundId);
  const [error, setError] = useState<string | null>(null);
  const [round, setRound] = useState<ExecutionRoundLite | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [thinkings, setThinkings] = useState<AgentThinking[]>([]);
  const [collaborations, setCollaborations] = useState<AgentCollaboration[]>([]);
  const [taskItems, setTaskItems] = useState<AgentTaskItem[]>([]);
  const [decisions, setDecisions] = useState<ProjectDecision[]>([]);
  // SSE live stream state — separate from REST snapshot (type mismatch: SSE uses string ids)
  const [liveThinkings, setLiveThinkings] = useState<LiveThinking[]>([]);
  const [liveCollabs, setLiveCollabs] = useState<LiveCollab[]>([]);
  const [timelineCollabs, setTimelineCollabs] = useState<TimelineCollab[]>([]);
  const [skillProposalReadyAt, setSkillProposalReadyAt] = useState<number | null>(null);
  const [topologyData, setTopologyData] = useState<TopologyResponse | null>(null);

  const fetchAll = async () => {
    if (!roundId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      // Step 1: fetch round detail to extract projectId
      const roundResp = await apiClient.get(`/execution/rounds/${roundId}/`);
      const roundData = keysToCamelCase<ExecutionRoundLite & { project: number }>(roundResp.data);
      setRound(roundData);

      const projectId = roundData.project;
      if (!projectId) {
        throw new Error('round has no project');
      }

      // Step 2: parallel fan-out — REST snapshots + TimelineEvent collab
      // history (the latter is the new persisted R1/R2/R3 round-table data,
      // dual-written by ContainerOrchestrator._publish_consensus_collab).
      // The topology REST call is included so consumers (WorkSpace 任务图)
      // have a complete graph before any SSE event arrives; later SSE
      // ``topology_init`` / ``topology_update`` events overwrite this.
      const [tm, th, co, ti, dc, tl, topo] = await Promise.all([
        apiClient.get(`/team-members/?project=${projectId}`),
        apiClient.get(`/agent-thinkings/?project=${projectId}`),
        apiClient.get(
          `/agent-collaborations/?project=${projectId}&ordering=-created_at&page_size=50`,
        ),
        apiClient.get(
          // Default DRF page_size (~20) silently drops user-visible tasks
          // when fix_round generates many adversarial plan-critique board
          // rows. Pull a wide window so the gantt / board / agent
          // subtasks see all inner-round task items.
          `/agent-task-items/?project=${projectId}&page_size=500`,
        ),
        apiClient.get(`/decisions/?project=${projectId}`),
        apiClient.get(
          `/observability/timeline/?event_type=collaboration_message&agentscope_project_id=${projectId}&page_size=200`,
        ),
        apiClient
          .get(`/execution/rounds/${roundId}/topology/`)
          .catch(() => null),
      ]);

      // Handle both paginated { results: [...] } and bare array responses
      setTeamMembers(keysToCamelCase<TeamMember[]>(tm.data.results ?? tm.data));
      setThinkings(keysToCamelCase<AgentThinking[]>(th.data.results ?? th.data));
      setCollaborations(
        keysToCamelCase<AgentCollaboration[]>(co.data.results ?? co.data),
      );
      setTaskItems(keysToCamelCase<AgentTaskItem[]>(ti.data.results ?? ti.data));
      setDecisions(keysToCamelCase<ProjectDecision[]>(dc.data.results ?? dc.data));
      // ``topo.data`` is already in the wire format the consumer expects;
      // do not run keysToCamelCase — the topology snake_case keys
      // (``execution_round_id``, ``parent_reqs``, ``started_at``) are
      // load-bearing for ProjectFlowChart's bipartite graph builder.
      if (
        topo &&
        topo.data &&
        Array.isArray(topo.data.pipeline) &&
        (topo.data.pipeline.find((s: { id: string }) => s.id === 'exec')
          ?.nodes?.length ?? 0) > 0
      ) {
        setTopologyData(topo.data as TopologyResponse);
      }

      // Translate TimelineEvent rows → TimelineCollab. The serializer
      // returns raw snake_case shapes, so we map fields manually instead
      // of going through keysToCamelCase (metadata is JSONB).
      type TLRaw = {
        id: string;
        timestamp: string;
        metadata?: Record<string, unknown>;
      };
      const tlRows: TLRaw[] = tl.data.results ?? tl.data ?? [];
      const tlCollabs: TimelineCollab[] = tlRows.map((row) => {
        const md = row.metadata || {};
        return {
          id: row.id,
          phase: (md.phase as string) || "",
          msgType: (md.msg_type as string) || "",
          roundIndex: Number(md.round_index || 0),
          senderAgentId: (md.sender_agent_id as string) || "",
          senderRole: (md.sender_role as string) || "",
          content: (md.content as string) || "",
          timestamp: row.timestamp,
          innerRoundNumber: Number(md.inner_round_number || 1),
        };
      });
      setTimelineCollabs(tlCollabs);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundId]);

  // Track whether the next ``subscribed`` event is the initial one (where
  // ``fetchAll()`` from the REST-snapshot effect already ran) or a
  // re-subscription after a Centrifugo reconnect (where we need to catch
  // up on events that fired during the gap).
  const firstSubscribedRef = useRef(true);

  // SSE subscription — independent of REST snapshot, non-fatal on failure
  useEffect(() => {
    if (!roundId) return;
    let cleanup: (() => void) | undefined;
    firstSubscribedRef.current = true;
    (async () => {
      try {
        const client = await getRealtimeClient();
        // Naked round_id channel (Task 1 unified — no `round-` prefix)
        const sub = subscribeToChannel(
          client,
          makeChannel('execution', roundId),
          (msg: Record<string, unknown>) => {
            const eventType = msg.type as string;
            if (eventType === 'agent_thinking') {
              const entry: LiveThinking = {
                agentName: (msg.agent_name as string) || 'unknown',
                content: (msg.thinking_content as string) || '',
                thinkingType: (msg.thinking_type as string) || 'reasoning',
                ts: new Date().toISOString(),
              };
              setLiveThinkings((prev) => [...prev.slice(-49), entry]);
            } else if (eventType === 'collaboration_message') {
              const nowIso = new Date().toISOString();
              const entry: LiveCollab = {
                senderAgentId: (msg.sender_agent_id as string) || '',
                senderRole: (msg.sender_role as string) || '',
                msgType: (msg.msg_type as string) || '',
                content: (msg.content as string) || '',
                targetAgentId: (msg.target_agent_id as string) || null,
                targetRole: (msg.target_role as string) || null,
                ts: nowIso,
              };
              setLiveCollabs((prev) => [...prev.slice(-49), entry]);
              // Also augment the persisted-timeline list in real time so
              // figma 布局 (Manager / Agent 卡) doesn't have to wait for the
              // next refetch to reflect new R1/R2/R3 turns. Derive the
              // phase tag from msg_type — backend writes the same mapping.
              const inferPhase = (mt: string): string => {
                switch (mt) {
                  case 'consensus_round1':
                    return 'consensus_r1';
                  case 'consensus_manager':
                    return 'consensus_r2';
                  case 'consensus_round3':
                    return 'consensus_r3';
                  case 'consensus_final':
                    return 'consensus_r3_final';
                  default:
                    return '';
                }
              };
              const tlEntry: TimelineCollab = {
                // ``live-<ts>-<sender>`` so it does not collide with
                // server-issued UUIDs; refetch later replaces these with
                // canonical rows.
                id: `live-${nowIso}-${entry.senderAgentId}`,
                phase: inferPhase(entry.msgType),
                msgType: entry.msgType,
                roundIndex: (() => {
                  switch (entry.msgType) {
                    case 'consensus_round1':
                      return 1;
                    case 'consensus_manager':
                      return 2;
                    case 'consensus_round3':
                    case 'consensus_final':
                      return 3;
                    default:
                      return 0;
                  }
                })(),
                senderAgentId: entry.senderAgentId,
                senderRole: entry.senderRole,
                content: entry.content,
                timestamp: nowIso,
                // SSE message carries inner_round_number in payload when
                // emitted via ContainerOrchestrator._publish_consensus_collab.
                innerRoundNumber: Number(
                  (msg.inner_round_number as number) || 1,
                ),
              };
              setTimelineCollabs((prev) => {
                if (prev.some((c) => c.id === tlEntry.id)) return prev;
                return [tlEntry, ...prev];
              });
            } else if (eventType === 'task_board_updated') {
              // Re-fetch task-items when board changes
              setRound((currentRound) => {
                if (currentRound?.project) {
                  apiClient
                    .get(
                      `/agent-task-items/?project=${currentRound.project}&page_size=500`,
                    )
                    .then((r) =>
                      setTaskItems(keysToCamelCase(r.data.results ?? r.data)),
                    )
                    .catch(() => {});
                }
                return currentRound;
              });
            } else if (eventType === 'round_completed') {
              // Refresh round detail to flip status display
              apiClient
                .get(`/execution/rounds/${roundId}/`)
                .then((r) =>
                  setRound(
                    keysToCamelCase<ExecutionRoundLite>(r.data),
                  ),
                )
                .catch(() => {});
            } else if (eventType === 'execution_progress') {
              // Backend dual-writes the phase to ExecutionProgress, but the
              // REST snapshot is only re-fetched on round_completed.
              // Patch the in-memory ``round.progress`` so the V2 RoundTable
              // stage indicator updates as soon as orchestrator advances
              // (R1 → R2 → ... → executing → accepting → ...).
              const nextPhase = (msg.phase as string) || "";
              if (nextPhase) {
                setRound((prev) => {
                  if (!prev) return prev;
                  return {
                    ...prev,
                    currentInnerRound:
                      typeof msg.inner_round_number === "number"
                        ? (msg.inner_round_number as number)
                        : prev.currentInnerRound,
                    progress: {
                      ...(prev.progress ?? { currentPhase: "" }),
                      // Transient activity tags (cli_activity / usage_update)
                      // carry only a message — keep the last real stage so the
                      // stage indicator and phase-driven nav don't flap.
                      currentPhase: isTransientPhase(nextPhase)
                        ? (prev.progress?.currentPhase ?? "")
                        : nextPhase,
                      currentAgent:
                        (msg.current_agent as string) ||
                        prev.progress?.currentAgent,
                      currentTask:
                        (msg.message as string) ||
                        prev.progress?.currentTask,
                      progressPercent:
                        typeof msg.progress_percent === "number"
                          ? (msg.progress_percent as number)
                          : prev.progress?.progressPercent,
                    },
                  };
                });
              }
            } else if (eventType === 'topology_init') {
              // Snapshot — full graph replacement.
              setTopologyData(msg as unknown as TopologyResponse);
            } else if (eventType === 'topology_update') {
              // Incremental patch — same shape as useExecutionStream's
              // handler so behavior stays consistent between Monitoring
              // and WorkSpace consumers.
              const evt = msg as unknown as TopologyUpdateEvent;
              setTopologyData((prev) => {
                // Guard against a malformed/partial ``topology_init`` snapshot
                // (or an update arriving before init) where ``pipeline`` /
                // ``nodes`` are undefined — otherwise ``.map`` throws
                // "Cannot read properties of undefined (reading 'map')" and the
                // whole round-table page is taken down by the ErrorBoundary.
                if (!prev || !Array.isArray(prev.pipeline)) return prev;
                const updated: TopologyResponse = {
                  ...prev,
                  pipeline: prev.pipeline.map((stage) => ({
                    ...stage,
                    nodes: (stage.nodes ?? []).map((n) => ({ ...n })),
                  })),
                  edges: prev.edges,
                };
                for (const update of evt.updates || []) {
                  for (const stage of updated.pipeline) {
                    const node = stage.nodes.find((n) => n.id === update.node_id);
                    if (node) {
                      node.status = update.status as TopologyNode['status'];
                      if (update.started_at) node.started_at = update.started_at;
                      if (update.completed_at) node.completed_at = update.completed_at;
                    }
                  }
                }
                if (evt.progress) updated.progress = evt.progress;
                return updated;
              });
            } else if (
              eventType === 'skill_proposal_ready' ||
              (msg.event as string) === 'skill_proposal_ready'
            ) {
              // Wave 2 legacy: backend uses `event` field; Wave 3 SSE uses `type`. Cover both.
              setSkillProposalReadyAt(Date.now());
            }
          },
          (_recovered: boolean) => {
            // Fires on every ``subscribed`` event, including reconnects.
            // Centrifugo's ``recovered`` flag is unreliable when the
            // server namespace has no history buffer, so we treat ANY
            // re-subscription after the first as "fully refetch the
            // snapshot" — that catches up on lifecycle artifacts that
            // fired during the disconnect window.
            if (firstSubscribedRef.current) {
              firstSubscribedRef.current = false;
              return;
            }
            fetchAll();
          },
        );
        cleanup = () => sub?.cleanup?.();
      } catch {
        // SSE failure is non-fatal; UI continues on REST snapshot
      }
    })();
    return () => cleanup?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundId]);

  // Page-visibility refetch — when the user switches back to the tab
  // after a while, the SSE socket may have been suspended by the browser
  // and reconnected silently. Refetch on visibility-restore so the
  // snapshot catches up regardless of whether centrifugo recovered events.
  useEffect(() => {
    if (!roundId) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchAll();
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundId]);

  // Polling fallback — resubscribe / visibility refetches don't cover
  // the "socket looks healthy but events stopped applying" case
  // (observed live 2026-06-11: backend entered executing while the
  // visible kanban sat on the planning snapshot for 4 minutes until a
  // manual refresh). Refetch the snapshot every 30s while the round is
  // in an active phase and the tab is visible.
  const pollPhaseRef = useRef<string>('');
  pollPhaseRef.current = round?.progress?.currentPhase ?? '';
  useEffect(() => {
    if (!roundId) return;
    const TERMINAL = ['completed', 'failed', 'cancelled', 'delivery'];
    const id = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const p = pollPhaseRef.current.toLowerCase();
      if (p && TERMINAL.includes(p)) return;
      fetchAll();
    }, 30_000);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundId]);

  return {
    loading,
    error,
    round,
    teamMembers,
    thinkings,
    collaborations,
    taskItems,
    decisions,
    liveThinkings,
    liveCollabs,
    timelineCollabs,
    skillProposalReadyAt,
    topologyData,
    refresh: fetchAll,
  };
}
