/**
 * Observability API Service
 *
 * Fetches execution progress, timeline events, and stats from observability endpoints.
 */

import apiClient from './client';
import { getRealtimeClient, subscribeToChannel, makeChannel } from './realtime';

// ============ Types ============

export interface ObservabilityProjectStats {
  project_id: string;
  usage: {
    total_tokens: number;
    total_cost_usd: number;
    llm_calls: number;
  };
  executions: {
    total: number;
    completed: number;
    failed: number;
    success_rate: number;
    avg_duration_ms: number;
  };
  active_agents: string[];
}

export interface TimelineEvent {
  id: string;
  timestamp: string;
  event_type:
    // Agent 生命周期
    | 'agent_start'
    | 'agent_end'
    | 'llm_call'
    | 'task_status'
    // 验收流程
    | 'acceptance_start'
    | 'acceptance_end'
    | 'acceptance_step'
    | 'acceptance_check'
    // 思考与推理
    | 'thinking'
    | 'tool_call'
    | 'tool_call_start'
    | 'tool_call_end'
    // 任务图
    | 'task_graph_built'
    | 'node_status_change'
    | 'task_board'
    // 协作
    | 'collaboration_message'
    | 'artifact_shared'
    // 需求与文件
    | 'requirement_changed'
    | 'filetree_updated'
    // 轮次
    | 'round_start'
    | 'round_end'
    | 'round_feedback';
  agentscope_project_id: string;
  agentscope_agent_id?: string;
  node_id?: string;
  message: string;
  metadata: Record<string, unknown>;
}

export interface ObservabilityExecutionRecord {
  id: string;
  start_time: string;
  end_time?: string;
  duration_ms?: number;
  status: 'running' | 'completed' | 'failed';
  agent_name: string;
  content?: string;
  error_message?: string;
  llm_calls: number;
  total_tokens: number;
  total_cost_usd: number;
}

/** Simplified agent event from timeline data */
export interface TimelineAgentEvent {
  agentName: string;
  eventType: 'agent_started' | 'agent_completed';
  message: string;
  timestamp: string;
}

// ============ API Functions ============

/**
 * Get project observability stats
 */
export async function getProjectStats(projectId: number): Promise<ObservabilityProjectStats> {
  const response = await apiClient.get(`/observability/project/${projectId}/stats/`);
  return response.data;
}

/**
 * Get timeline events for a project
 */
export async function getTimelineEvents(projectId: string, limit?: number): Promise<{ results: TimelineEvent[]; count: number }> {
  const params = limit ? { agentscope_project_id: projectId, limit } : { agentscope_project_id: projectId };
  const response = await apiClient.get('/observability/timeline/', { params });
  return response.data;
}

/**
 * Get timeline events for a specific agent within a project
 * 来源: views.py:1012 TimelineViewSet.filterset_fields
 */
export async function getAgentTimelineEvents(
  projectId: string,
  agentId: string,
  limit = 200,
  offset = 0,
): Promise<{ results: TimelineEvent[]; count: number }> {
  const response = await apiClient.get('/observability/timeline/', {
    params: {
      agentscope_project_id: projectId,
      agentscope_agent_id: agentId,
      limit,
      offset,
    },
  });
  return response.data;
}

/**
 * Get execution records for a project
 */
export async function getExecutionRecords(projectId: string): Promise<ObservabilityExecutionRecord[]> {
  const response = await apiClient.get('/observability/executions/', {
    params: { agentscope_project_id: projectId }
  });
  return response.data;
}

/**
 * Subscribe to observability stream via Centrifugo.
 *
 * Replaces the previous SSE-based implementation. Messages are received
 * on the `sse:{tenantId}` Centrifugo channel and optionally filtered by
 * projectId on the client side.
 *
 * @param tenantId - Tenant UUID for the Centrifugo channel
 * @param callbacks - Event handlers
 * @param projectId - Optional project ID to filter events
 * @returns Cleanup function that unsubscribes from the channel
 */
export function subscribeToObservabilityStream(
  tenantId: string,
  callbacks: {
    onMessage?: (data: Record<string, unknown>) => void;
    onError?: (error: Error) => void;
    onOpen?: () => void;
  },
  projectId?: string,
): () => void {
  let cleanup: (() => void) | null = null;
  let cancelled = false;

  getRealtimeClient()
    .then((client) => {
      if (cancelled) return;

      const sseSub = subscribeToChannel(
        client,
        makeChannel("sse", tenantId),
        (data: Record<string, unknown>) => {
          // Filter by project if specified
          if (projectId) {
            const msgProjectId = data.project_id;
            if (msgProjectId && msgProjectId !== projectId) {
              return;
            }
          }
          callbacks.onMessage?.(data);
        },
        (recovered: boolean) => {
          console.log(
            `[Centrifugo] sse:${tenantId} recovered: ${recovered}`,
          );
          callbacks.onOpen?.();
        },
      );
      cleanup = sseSub.cleanup;
    })
    .catch((err: Error) => {
      console.warn(
        '[Centrifugo] Failed to connect for observability stream:',
        err.message,
      );
      callbacks.onError?.(err);
    });

  // Return cleanup function
  return () => {
    cancelled = true;
    cleanup?.();
  };
}

/**
 * Convert Timeline events to Agent events for WorkPreview
 * Returns Partial<AgentEvent> to allow optional properties
 */
export function timelineToAgentEvents(timelineEvents: TimelineEvent[]): Array<{
  executionRoundId?: string;
  agentName: string;
  task: string;
  output?: string;
  error?: string;
  durationMs?: number;
  tokensUsed?: number;
  eventType?: 'agent_started' | 'agent_completed' | 'agent_error' | 'thinking';
  message?: string;
  timestamp?: string;
}> {
  return timelineEvents
    .filter(e => e.event_type === 'agent_start' || e.event_type === 'agent_end' || e.event_type === 'thinking')
    .map(e => {
      if (e.event_type === 'thinking') {
        return {
          executionRoundId: e.agentscope_project_id,
          agentName: e.metadata?.agent_name as string || e.agentscope_agent_id || 'Unknown',
          task: '',
          eventType: 'thinking' as const,
          message: e.metadata?.content as string || e.message || '',
          timestamp: e.timestamp,
        };
      }
      return {
        executionRoundId: e.agentscope_project_id,
        agentName: e.metadata?.agent_name as string || e.agentscope_agent_id || 'Unknown',
        task: e.message || e.metadata?.task as string || 'Processing',
        eventType: e.event_type === 'agent_start' ? 'agent_started' as const : 'agent_completed' as const,
        message: e.message || e.metadata?.agent_name as string || '',
        timestamp: e.timestamp,
      };
    });
}

/**
 * Convert Timeline events to Tool events for WorkPreview
 * Extracts tool_call events from timeline
 *
 * 后端记录格式：event_type='tool_call'，通过 metadata.subtype 区分 'tool_call'/'tool_result'
 */
export function timelineToToolEvents(timelineEvents: TimelineEvent[]): Array<{
  executionRoundId: string;
  toolName: string;
  agentId: string;
  agentName: string;
  toolInput: Record<string, unknown>;
  toolOutput: string;
  success: boolean;
  durationMs: number;
  description: string;
  subtype: 'tool_call' | 'tool_result';
  timestamp?: string;
}> {
  return timelineEvents
    // 后端使用 'tool_call' 作为 event_type，同时支持旧格式 'tool_call_start'/'tool_call_end'
    .filter(e => e.event_type === 'tool_call' || e.event_type === 'tool_call_start' || e.event_type === 'tool_call_end')
    .map(e => ({
      executionRoundId: e.agentscope_project_id,
      toolName: e.metadata?.tool_name as string || 'Unknown',
      agentId: e.agentscope_agent_id || '',
      agentName: e.metadata?.agent_name as string || e.agentscope_agent_id || 'Unknown',
      toolInput: e.metadata?.tool_input as Record<string, unknown> || {},
      toolOutput: e.metadata?.tool_output as string || '',
      success: e.metadata?.success !== false,
      durationMs: e.metadata?.duration_ms as number || 0,
      description: e.message || e.metadata?.description as string || '',
      // 优先使用 metadata.subtype，否则根据 event_type 推断
      subtype: (e.metadata?.subtype as 'tool_call' | 'tool_result') ||
               (e.event_type === 'tool_call_start' ? 'tool_call' : 'tool_result'),
      timestamp: e.timestamp,
    }));
}

/**
 * Convert Timeline events to Collaboration events for WorkPreview
 * Extracts collaboration_message and artifact_shared events from timeline
 */
export function timelineToCollaborationEvents(timelineEvents: TimelineEvent[]): Array<{
  executionRoundId: string;
  senderAgentId: string;
  senderRole: string;
  msgType: string;
  content: string;
  targetRole?: string;
  targetAgentId?: string;
  artifactKey?: string;
  timestamp?: string;
}> {
  return timelineEvents
    .filter(e => e.event_type === 'collaboration_message' || e.event_type === 'artifact_shared')
    .map(e => ({
      executionRoundId: e.agentscope_project_id,
      senderAgentId: e.agentscope_agent_id || '',
      senderRole: e.metadata?.sender_role as string || '',
      msgType: e.metadata?.msg_type as string || e.event_type,
      content: e.message || e.metadata?.content as string || '',
      targetRole: e.metadata?.target_role as string | undefined,
      targetAgentId: e.metadata?.target_agent_id as string | undefined,
      artifactKey: e.metadata?.artifact_key as string | undefined,
      timestamp: e.timestamp,
    }));
}

/**
 * Convert Timeline events to TaskBoard events for WorkPreview
 * Extracts task_board events from timeline
 *
 * 后端记录格式：event_type='task_board'，metadata 中包含 tasks 数组
 */
export function timelineToTaskBoardEvents(timelineEvents: TimelineEvent[]): Array<{
  executionRoundId: string;
  projectId: string;
  agentId: string;
  agentName: string;
  agentStatus: 'idle' | 'working' | 'blocked' | 'completed';
  currentTaskId?: string;
  tasks: Array<{
    taskId: string;
    description: string;
    status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'blocked';
    assignedTo?: string;
  }>;
  taskCount: number;
  completedCount: number;
  inProgressCount: number;
  timestamp?: string;
}> {
  return timelineEvents
    .filter(e => e.event_type === 'task_board')
    .map(e => {
      const tasks = (e.metadata?.tasks as Array<Record<string, unknown>>) || [];
      return {
        executionRoundId: e.metadata?.execution_round_id as string || '',
        projectId: e.agentscope_project_id,
        agentId: e.agentscope_agent_id || '',
        agentName: e.metadata?.agent_name as string || e.agentscope_agent_id || 'Unknown',
        agentStatus: (e.metadata?.agent_status as 'idle' | 'working' | 'blocked' | 'completed') || 'idle',
        currentTaskId: e.metadata?.current_task_id as string | undefined,
        tasks: tasks.map(t => ({
          taskId: String(t.task_id || ''),
          description: String(t.description || ''),
          status: (t.status as 'pending' | 'in_progress' | 'completed' | 'failed' | 'blocked') || 'pending',
          assignedTo: t.assigned_to as string | undefined,
        })),
        taskCount: e.metadata?.task_count as number || tasks.length,
        completedCount: e.metadata?.completed_count as number || 0,
        inProgressCount: e.metadata?.in_progress_count as number || 0,
        timestamp: e.timestamp,
      };
    });
}
