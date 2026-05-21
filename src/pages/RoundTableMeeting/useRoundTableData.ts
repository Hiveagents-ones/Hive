import { useEffect, useState } from 'react';
import apiClient from '@/api/client';
import { keysToCamelCase } from '@/api/utils';
import { getRealtimeClient, makeChannel, subscribeToChannel } from '@/api/realtime';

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
  direction: 'sent' | 'received';
  fromAgentId: number | null;
  toAgentId: number | null;
  content: string;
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

export interface AgentTaskItem {
  id: number;
  agent: number;  // FK to Agent.id
  category: string;
  content: string;
  isChecked: boolean;
  order: number;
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

export interface ExecutionRoundLite {
  id: string;
  status: string;
  roundNumber: number;
  startedAt: string | null;
  completedAt: string | null;
  project: number;
  projectName?: string;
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
   * Monotonic counter incremented each time a `skill_proposal_ready` SSE
   * event arrives. Component watches this and opens the purchase modal on change.
   * Null before the first event.
   */
  skillProposalReadyAt: number | null;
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
  const [skillProposalReadyAt, setSkillProposalReadyAt] = useState<number | null>(null);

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

      // Step 2: parallel fan-out to all 5 project-scoped endpoints
      const [tm, th, co, ti, dc] = await Promise.all([
        apiClient.get(`/team-members/?project=${projectId}`),
        apiClient.get(`/agent-thinkings/?project=${projectId}`),
        apiClient.get(
          `/agent-collaborations/?project=${projectId}&ordering=-created_at&page_size=50`,
        ),
        apiClient.get(`/agent-task-items/?project=${projectId}`),
        apiClient.get(`/decisions/?project=${projectId}`),
      ]);

      // Handle both paginated { results: [...] } and bare array responses
      setTeamMembers(keysToCamelCase<TeamMember[]>(tm.data.results ?? tm.data));
      setThinkings(keysToCamelCase<AgentThinking[]>(th.data.results ?? th.data));
      setCollaborations(
        keysToCamelCase<AgentCollaboration[]>(co.data.results ?? co.data),
      );
      setTaskItems(keysToCamelCase<AgentTaskItem[]>(ti.data.results ?? ti.data));
      setDecisions(keysToCamelCase<ProjectDecision[]>(dc.data.results ?? dc.data));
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

  // SSE subscription — independent of REST snapshot, non-fatal on failure
  useEffect(() => {
    if (!roundId) return;
    let cleanup: (() => void) | undefined;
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
              const entry: LiveCollab = {
                senderAgentId: (msg.sender_agent_id as string) || '',
                senderRole: (msg.sender_role as string) || '',
                msgType: (msg.msg_type as string) || '',
                content: (msg.content as string) || '',
                targetAgentId: (msg.target_agent_id as string) || null,
                targetRole: (msg.target_role as string) || null,
                ts: new Date().toISOString(),
              };
              setLiveCollabs((prev) => [...prev.slice(-49), entry]);
            } else if (eventType === 'task_board_updated') {
              // Re-fetch task-items when board changes
              setRound((currentRound) => {
                if (currentRound?.project) {
                  apiClient
                    .get(`/agent-task-items/?project=${currentRound.project}`)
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
            } else if (
              eventType === 'skill_proposal_ready' ||
              (msg.event as string) === 'skill_proposal_ready'
            ) {
              // Wave 2 legacy: backend uses `event` field; Wave 3 SSE uses `type`. Cover both.
              setSkillProposalReadyAt(Date.now());
            }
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
    skillProposalReadyAt,
    refresh: fetchAll,
  };
}
