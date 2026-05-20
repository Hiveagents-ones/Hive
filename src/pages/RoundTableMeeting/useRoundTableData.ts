import { useEffect, useState } from 'react';
import apiClient from '@/api/client';
import { keysToCamelCase } from '@/api/utils';

export interface TeamMember {
  id: number;
  role: string;
  status: 'Complete' | 'Error' | 'Working' | 'Await';
  progress: number;
  progressTotal: number;
  cost: string;
  agent: { id: number; agentNo: string; name?: string };
  persona: string;
  isDeptManager: boolean;
  isQa: boolean;
}

export interface AgentThinking {
  id: number;
  agentId: number;
  content: string;
  createdAt: string;
}

export interface AgentCollaboration {
  id: number;
  agentId: number;
  direction: 'sent' | 'received';
  fromAgentId: number | null;
  toAgentId: number | null;
  content: string;
  createdAt: string;
}

export interface AgentTaskItem {
  id: number;
  agentId: number;
  category: string;
  content: string;
  isChecked: boolean;
  order: number;
}

export interface ProjectDecision {
  id: number;
  title: string;
  status: string;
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

  return {
    loading,
    error,
    round,
    teamMembers,
    thinkings,
    collaborations,
    taskItems,
    decisions,
    refresh: fetchAll,
  };
}
