/**
 * Execution API - Project execution and real-time progress
 */

import apiClient from './client';
import { keysToCamelCase } from './utils';

// ============ Types ============

import type { ParsedRequirement, AcceptanceMap } from '@/type/projectMonitoring';

/**
 * Pending confirmation request persisted on a waiting_user round
 * (backend: execution/serializers.py get_user_gate — reads
 * ecs_context['user_gate']; null for non-waiting rounds).
 */
export interface PersistedUserGate {
  question: string;
  agent_id: string;
  task_id: string;
  request_id: string;
  requested_at: string;
}

export interface ExecutionRound {
  id: string;
  project: number;
  project_name: string;
  round_number: number;
  status: 'pending' | 'running' | 'waiting_user' | 'completed' | 'failed' | 'cancelled';
  user_gate?: PersistedUserGate | null;
  started_at: string | null;
  completed_at: string | null;
  duration_seconds: number | null;
  celery_task_id: string;
  requirement_text: string;
  options: ExecutionOptions;
  summary: string;
  error_message: string;
  total_tokens: number;
  total_cost_usd: number;
  total_llm_calls: number;
  progress: ExecutionProgress | null;
  created_at: string;
  updated_at: string;
  // 需求状态相关字段
  parsed_spec: { requirements?: ParsedRequirement[]; [key: string]: unknown; } | null;
  acceptance_map: AcceptanceMap | null;
  total_requirements: number;
  passed_requirements: number;
  failed_requirements: number;
  acceptance_report_url: string | null;
  // Inner round tracking
  total_inner_rounds: number;
  // Delivery manifest
  delivery_manifest: DeliveryManifest | null;
}

// ============ Delivery Manifest Types ============

export type DeliveryItemType = 'link' | 'preview' | 'document' | 'download' | 'summary';

export interface DeliveryItemEntry {
  label: string;
  type: DeliveryItemType;
  url?: string;
  artifact_id?: string;
  artifact_ids?: string[];
  content?: string;
}

export interface DeliveryDeliverable {
  id: string;
  title: string;
  description: string;
  sort_order: number;
  items: DeliveryItemEntry[];
  matched_deliverable?: string;
}

export interface DeliveryManifest {
  version: number;
  status: 'pending' | 'analyzing' | 'analyzed' | 'analyzed' | 'failed' | 'empty';
  analyzed_at?: string;
  failure_reason?: string;
  failure_detail?: string;
  deliverables: DeliveryDeliverable[];
  expected: string[];
  covered: string[];
  missing: string[];
  total_artifacts: number;
  referenced_artifact_ids: string[];
}

export interface ExecutionProgress {
  currentPhase: string;
  currentAgent: string;
  currentTask: string;
  progressPercent: number;
  completedTasks: number;
  totalTasks: number;
  completedRequirements: number;
  totalRequirements: number;
  lastEvent: string;
  lastEventData: Record<string, unknown>;
  updatedAt: string;
}

export interface ExecutionOptions {
  maxRounds?: number;
  parallel?: boolean;
  prMode?: boolean;
  skipValidation?: boolean;
  editMode?: boolean;
}

export interface ExecutionStartRequest {
  requirement: string;
  // Field names must match backend DRF serializer (snake_case).
  // Other frontend types stay camelCase — this is the API boundary.
  max_rounds?: number;
  parallel?: boolean;
  pr_mode?: boolean;
  skip_validation?: boolean;
  edit_mode?: boolean;
}

export interface ExecutionStartResponse {
  executionRoundId: string;
  taskId: string;
  status: 'started';
  roundNumber: number;
}

export interface ExecutionStatus {
  id: string;
  status: string;
  roundNumber: number;
  startedAt: string | null;
  completedAt: string | null;
  durationSeconds: number | null;
  summary: string;
  errorMessage: string;
  usage: {
    totalTokens: number;
    totalCostUsd: number;
    totalLlmCalls: number;
  };
  progress: ExecutionProgress | null;
}

export interface AgentSelectionDecision {
  id: number;
  agent: number;
  agentName: string;
  sBaseScore: number;
  requirementFitScore: number;
  totalScore: number;
  scoringBreakdown: Record<string, unknown>;
  reasons: string;
  roleAssigned: string;
  selectionOrder: number;
  createdAt: string;
}

export interface ExecutionArtifact {
  id: string;
  execution_round: string;
  artifact_type: 'code' | 'config' | 'document' | 'test' | 'style' | 'asset' | 'other';
  file_path: string;
  file_name: string;
  language: string;
  content?: string;
  content_hash: string;
  size_bytes: number;
  s3_key: string;
  storage_type: 's3' | 'database';
  download_url: string | null;
  generated_by_agent: number | null;
  generated_by_agent_name: string | null;
  created_at: string;
  updated_at: string;
  /** Diff change type against the previous version, when known. */
  change_type?: 'added' | 'modified' | 'deleted' | null;
  /** Lines added, when a diff was computed. */
  additions?: number | null;
  /** Lines deleted, when a diff was computed. */
  deletions?: number | null;
  /** Human-readable name of the agent that authored this artifact. */
  author_agent_name?: string | null;
}

export interface ExecutionArtifactListItem {
  id: string;
  artifact_type: 'code' | 'config' | 'document' | 'test' | 'style' | 'asset' | 'other';
  file_path: string;
  file_name: string;
  language: string;
  size_bytes: number;
  storage_type: 's3' | 'database';
  download_url: string | null;
  created_at: string;
  /** Diff change type against the previous version, when known. */
  change_type?: 'added' | 'modified' | 'deleted' | null;
  /** Lines added, when a diff was computed. */
  additions?: number | null;
  /** Lines deleted, when a diff was computed. */
  deletions?: number | null;
  /** Human-readable name of the agent that authored this artifact. */
  author_agent_name?: string | null;
}

export interface ArtifactContentResponse {
  id: string;
  file_path: string;
  content: string;
  content_hash: string;
  size_bytes: number;
}

export interface ArtifactDownloadUrlResponse {
  id: string;
  file_path: string;
  download_url: string | null;
  expires_in?: number;
  storage_type: 's3' | 'database';
  message?: string;
}

export interface ExecutionLog {
  id: number;
  level: 'debug' | 'info' | 'warning' | 'error';
  message: string;
  metadata: Record<string, unknown>;
  agent: number | null;
  agentName: string | null;
  source: string;
  timestamp: string;
}

export interface PreviewServiceCredential {
  role?: string;
  username?: string;
  password?: string;
  login_url?: string;
  note?: string;
}

export interface PreviewServiceEntry {
  name: string;
  type: 'frontend' | 'backend';
  slug: string;
  label: string;
  port: number;
  is_primary: boolean;
  url: string;
  credentials: PreviewServiceCredential[];
  description: string;
}

export interface PreviewSession {
  status: 'pending' | 'building' | 'running' | 'stopping' | 'stopped' | 'error';
  preview_type: 'static' | 'frontend' | 'backend' | 'fullstack';
  preview_hash: string;
  preview_url: string | null;
  container_ip: string | null;
  port: number | null;
  expires_at: string | null;
  is_expired: boolean;
  started_at: string | null;
  status_message: string;
  entry_files: string[];
  services?: PreviewServiceEntry[];
}

// ============ SSE Event Types ============

export type SSEEventType =
  | 'connected'
  | 'execution_started'
  | 'execution_progress'
  | 'execution_completed'
  | 'execution_failed'
  | 'execution_cancelled'
  | 'round_completed'
  | 'agent_started'
  | 'agent_completed'
  | 'agent_error'
  | 'artifact_created'
  | 'status_change'
  | 'collaboration_message'
  | 'artifact_shared'
  | 'topology_init'
  | 'topology_update'
  | 'requirement_changed'
  | 'filetree_updated'
  | 'agent_user_gate_request'
  | 'user_gate_resolved'
  | 'delivery_ready'
  | 'heartbeat'
  | 'error';

export interface SSEEvent<T = unknown> {
  type: SSEEventType;
  data: T;
}

export interface ExecutionProgressEvent {
  executionRoundId: string;
  status: string;
  phase: string;
  currentAgent: string;
  currentTask: string;
  progressPercent: number;
  completedTasks: number;
  totalTasks: number;
  message: string;
  /** Total tokens used (from SSE extra_data) */
  totalTokens?: number;
  /** Total cost in CNY (from SSE extra_data, converted from USD) */
  totalCostUsd?: number;
  /** Total LLM calls (from SSE extra_data) */
  totalLlmCalls?: number;
  /** 当前执行的需求 ID */
  currentRequirementId?: string;
  /** 已完成的需求数量 */
  completedRequirements?: number;
  /** 总需求数量 */
  totalRequirements?: number;
  /** 每个需求节点的细分状态 */
  nodeStatuses?: Record<string, string>;
}

export interface AgentEvent {
  executionRoundId: string;
  agentName: string;
  task: string;
  output?: string;
  error?: string;
  durationMs?: number;
  tokensUsed?: number;
  /** Event type: agent_started, agent_completed, agent_error, thinking */
  eventType?: 'agent_started' | 'agent_completed' | 'agent_error' | 'thinking';
  /** Human-readable message */
  message?: string;
  /** Event timestamp */
  timestamp?: string;
  /** Round number for grouping events by execution round */
  roundNumber?: number;
  /** Current requirement ID being executed (node_id from task graph) */
  currentRequirementId?: string;
  /** A2A task graph node ID (e.g. "REQ-001") */
  nodeId?: string;
}

export interface ArtifactEvent {
  executionRoundId: string;
  artifactType: string;
  filePath: string;
  fileName: string;
  language: string;
  sizeBytes: number;
  generatedBy: string;
}

/**
 * Tool call event from ClaudeCode
 * Represents a tool call (Read, Write, Edit, Bash, etc.)
 */
export interface ToolEvent {
  /** Execution round ID */
  executionRoundId: string;
  /** Tool name (Read, Write, Edit, Bash, Glob, Grep, etc.) */
  toolName: string;
  /** Agent ID that called the tool */
  agentId: string;
  /** Human-readable agent name */
  agentName: string;
  /** Tool input parameters (sanitized) */
  toolInput: Record<string, unknown>;
  /** Tool output (truncated) */
  toolOutput: string;
  /** Whether tool call succeeded */
  success: boolean;
  /** Execution duration in milliseconds */
  durationMs: number;
  /** Human-readable description (e.g., "📖 读取文件: src/app.ts") */
  description: string;
  /** Event subtype: tool_call (start) or tool_result (end) */
  subtype: 'tool_call' | 'tool_result';
  /** Timestamp */
  timestamp?: string;
  /** Prompt content from tool_input.prompt (e.g., Claude Code execution task) */
  prompt?: string;
  /** Result content from tool_output.result (e.g., execution result details) */
  result?: string;
  /** Round number for grouping events by execution round */
  roundNumber?: number;
}

/**
 * Task board event from HiveCore
 * Represents task assignments and progress
 */
export interface TaskBoardEvent {
  /** Execution round ID */
  executionRoundId: string;
  /** Project ID */
  projectId: string;
  /** Agent ID */
  agentId: string;
  /** Human-readable agent name */
  agentName: string;
  /** Agent status */
  agentStatus: 'idle' | 'working' | 'blocked' | 'completed';
  /** Current task ID */
  currentTaskId?: string;
  /** List of tasks */
  tasks: Array<{
    taskId: string;
    description: string;
    status: 'pending' | 'in_progress' | 'completed' | 'failed' | 'blocked';
    assignedTo?: string;
  }>;
  /** Total task count */
  taskCount: number;
  /** Completed task count */
  completedCount: number;
  /** In-progress task count */
  inProgressCount: number;
}

/**
 * Round completed event
 * Sent when a single execution round finishes with acceptance results
 */
export interface RoundCompletedEvent {
  /** Execution round ID */
  executionRoundId: string;
  /** Round number (1-based) */
  roundNumber: number;
  /** Max rounds (total retry limit) */
  maxRounds?: number;
  /** Final status of the round */
  status: 'completed' | 'failed';
  /** Acceptance score (0.0-1.0) */
  score?: number;
  /** Total number of requirements validated */
  totalRequirements: number;
  /** Number of requirements that passed */
  passedRequirements: number;
  /** Number of requirements that failed */
  failedRequirements: number;
  /** Human-readable summary */
  summary: string;
  /** Detailed acceptance data for this round */
  acceptance?: {
    score: number;
    status: string;
    checks?: Array<{ name: string; phase: string; passed: boolean; reason: string }>;
    recommendations?: string[];
    per_requirement?: Record<string, { passed: boolean; score: number; reason: string }>;
    report_s3_key?: string;
  };
}

/**
 * Collaboration message event from HiveCore
 * Represents agent-to-agent communication
 */
export interface CollaborationEvent {
  /** Execution round ID */
  executionRoundId: string;
  /** ID of the agent that sent the message */
  senderAgentId: string;
  /** Role of the sending agent */
  senderRole: string;
  /** Collaboration message type (e.g. 'artifact_share', 'assist_request') */
  msgType: string;
  /** Message content */
  content: string;
  /** Target role (undefined means broadcast) */
  targetRole?: string;
  /** Specific target agent ID */
  targetAgentId?: string;
  /** Artifact key for artifact_share messages */
  artifactKey?: string;
  /** Event timestamp */
  timestamp?: string;
}

/**
 * Requirement changed event
 * Sent when a requirement is created, updated, or deleted during execution
 */
export interface RequirementChangedEvent {
  /** Change type: created, updated, deleted */
  changeType: 'created' | 'updated' | 'deleted';
  /** Requirement ID */
  requirementId: number;
  /** Requirement content (null for deleted) */
  content: string | null;
  /** Requirement type */
  type: string;
  /** Delivery standards (null for deleted) */
  deliveryStandards: string[] | null;
  /** Project ID */
  projectId: string;
  /** Conversation ID */
  conversationId: string;
}

/**
 * File tree update event
 * Sent when agent creates or modifies files during execution
 */
export interface FiletreeUpdatedEvent {
  /** Execution round ID */
  executionRoundId: string;
  /** Total files affected */
  filesCount: number;
  /** Newly created file paths */
  newFiles: string[];
  /** Modified file paths */
  modifiedFiles: string[];
  /** Agent that made the changes */
  agentName: string;
}

/**
 * AA proposal change during execution
 */
export interface AAProposalChange {
  requirementId: number | null;
  action: 'create' | 'update' | 'cancel' | 'keep';
  currentContent?: string;
  currentStatus?: string;
  newContent?: string;
  newDeliveryStandards?: string[];
  reason?: string;
  impact?: string;
}

/**
 * AA proposal event from ECS orchestrator
 */
export interface AAProposalEvent {
  proposalId: string;
  version: number;
  explanation: string;
  changes: AAProposalChange[];
}

/**
 * User-gate request (P3): an agent paused execution to ask the user a
 * yes/no question. Emitted as ``agent_user_gate_request`` and mirrors the
 * backend payload (orchestration/sse_bridge.py:on_user_gate_request).
 */
export interface UserGateRequestEvent {
  /** Execution round ID */
  executionRoundId: string;
  /** The question surfaced to the user (max 2000 chars) */
  question: string;
  /** Agent ID that raised the confirmation */
  agentId: string;
  /** Human-readable agent name resolved by the backend */
  agentName: string;
  /** The blocked task's board id */
  taskId: string;
  /** Unique id of this confirmation request */
  requestId: string;
}

/**
 * User-gate resolved (P3): the user's reply reached the agent and the gate
 * closed. Emitted as ``user_gate_resolved``
 * (orchestration/sse_bridge.py:on_user_gate_resolved).
 */
export interface UserGateResolvedEvent {
  /** Execution round ID */
  executionRoundId: string;
  /** Unique id of the resolved confirmation request */
  requestId: string;
  /** The user's decision text forwarded to the agent */
  answer: string;
}

// ============ API Functions ============

/**
 * Send a message to AA during active execution (PokeBall chat)
 */
export async function sendExecChat(
  conversationId: number,
  content: string,
): Promise<void> {
  await apiClient.post(`/conversations/${conversationId}/chat-exec/`, { content });
}

/**
 * Confirm an AA proposal for requirement changes
 */
export async function confirmProposal(
  conversationId: number,
  proposalId: string,
): Promise<void> {
  await apiClient.post(`/conversations/${conversationId}/confirm-proposal/`, {
    proposal_id: proposalId,
  });
}

/**
 * Start project execution
 */
export async function startExecution(
  projectId: number,
  options: ExecutionStartRequest
): Promise<ExecutionStartResponse> {
  const response = await apiClient.post<ExecutionStartResponse>(
    `/projects/${projectId}/execute/`,
    options
  );
  return response.data;
}

/**
 * Get execution round details
 */
export async function getExecutionRound(roundId: string): Promise<ExecutionRound> {
  const response = await apiClient.get<ExecutionRound>(`/execution/rounds/${roundId}/`);
  return response.data;
}

/**
 * Get execution status with usage stats
 */
export async function getExecutionStatus(roundId: string): Promise<ExecutionStatus> {
  const response = await apiClient.get<ExecutionStatus>(`/execution/rounds/${roundId}/status/`);
  // The endpoint returns snake_case (round_number, progress.current_phase, …)
  // while ExecutionStatus/ExecutionProgress declare camelCase — without this
  // conversion TrustHeader round/requirement counts and the progress seed all
  // read undefined in production (verified live 2026-07-18).
  return keysToCamelCase<ExecutionStatus>(response.data);
}

/**
 * Get the unified diff patch for an execution round
 */
export async function getRoundPatch(
  roundId: string,
): Promise<{ patch: string; live?: boolean }> {
  const response = await apiClient.get<{ patch: string; live?: boolean }>(
    `/execution/rounds/${roundId}/patch/`,
  );
  return response.data;
}

export interface AgentUsageEntry {
  agent_name: string;
  total_tokens: number;
  cost: number;
}

export interface AgentUsageResponse {
  agents: AgentUsageEntry[];
  round_total_cost: number;
}

/**
 * Get per-agent token/cost usage breakdown for an execution round
 */
export async function getAgentUsage(roundId: string): Promise<AgentUsageResponse> {
  const response = await apiClient.get<AgentUsageResponse>(`/execution/rounds/${roundId}/agent-usage/`);
  return response.data;
}

/**
 * Cancel a running execution
 */
export async function cancelExecution(roundId: string): Promise<{ status: string; message: string }> {
  const response = await apiClient.post<{ status: string; message: string }>(
    `/execution/rounds/${roundId}/cancel/`
  );
  return response.data;
}

/**
 * Payload for answering a P3 user-gate confirmation.
 */
export interface UserGateReplyPayload {
  /** The user's answer: "yes" | "no" | free text */
  answer: string;
  /** The gate request id (recommended so the correct gate is unblocked) */
  requestId?: string;
  /** The agent that raised the confirmation */
  agentId?: string;
  /** The blocked task id */
  taskId?: string;
}

/**
 * Answer an agent's user-gate confirmation (P3).
 *
 * Backend contract: execution/views.py:user_gate_reply — the round must be in
 * ``waiting_user``; the body keys are snake_case (``answer``, ``request_id``,
 * ``agent_id``, ``task_id``). apiClient has no request-body transform, so the
 * snake_case keys are written explicitly (mirrors ``confirmProposal``); the
 * snake_case response is normalised via ``keysToCamelCase``.
 */
export async function postUserGateReply(
  roundId: string,
  payload: UserGateReplyPayload,
): Promise<{ id: string; status: string; requestId: string; answer: string }> {
  const response = await apiClient.post(
    `/execution/rounds/${roundId}/user-gate-reply/`,
    {
      answer: payload.answer,
      request_id: payload.requestId ?? '',
      agent_id: payload.agentId ?? '',
      task_id: payload.taskId ?? '',
    },
  );
  return keysToCamelCase(response.data);
}

/**
 * List execution rounds
 */
export async function listExecutionRounds(params?: {
  project?: number;
  status?: string;
}): Promise<ExecutionRound[]> {
  const response = await apiClient.get<{ count: number; results: ExecutionRound[] }>('/execution/rounds/', { params });
  return response.data.results;
}

/**
 * Get the latest execution round for a project
 *
 * Returns the most recent execution round (by creation time),
 * or null if no executions exist for this project.
 */
export async function getLatestExecutionRound(projectId: number): Promise<ExecutionRound | null> {
  const response = await apiClient.get<{ count: number; results: ExecutionRound[] }>('/execution/rounds/', {
    params: { project: projectId },
  });
  // Backend returns paginated response ordered by -created_at, so first result is latest
  return response.data.results.length > 0 ? response.data.results[0] : null;
}

/**
 * Get active executions
 */
export async function getActiveExecutions(projectId?: number): Promise<ExecutionRound[]> {
  const params = projectId ? { project: projectId } : undefined;
  const response = await apiClient.get<ExecutionRound[]>('/execution/active/', { params });
  return response.data;
}

/**
 * Get agent selection decisions for an execution round
 */
export async function getAgentDecisions(roundId: string): Promise<AgentSelectionDecision[]> {
  const response = await apiClient.get<AgentSelectionDecision[]>(
    `/execution/rounds/${roundId}/agents/`
  );
  return response.data;
}

/**
 * Get artifacts for an execution round
 */
export async function getExecutionArtifacts(
  roundId: string,
  artifactType?: string
): Promise<ExecutionArtifactListItem[]> {
  // page_size 必须显式传大值:后端用 DRF 默认 PageNumberPagination,
  // 不传会截到 20 条。一个 7-agent 轮次有 60+ 交付物,默认分页会让交付页
  // 的文件树/源代码 tab 只显示前 20 个文件。
  //
  // NOTE: this endpoint is backed by ExecutionArtifactListSerializer, which
  // only serializes the ExecutionArtifactListItem field set (e.g.
  // `author_agent_name`, not `generated_by_agent_name` — that field only
  // exists on the detail serializer used by getArtifact()). Callers must not
  // assume ExecutionArtifact-only fields (content, generated_by_agent_name,
  // execution_round, s3_key, ...) are present on the results.
  const params: Record<string, string | number> = { round: roundId, page_size: 500 };
  if (artifactType) {
    params.type = artifactType;
  }
  const response = await apiClient.get<{ count: number; results: ExecutionArtifactListItem[] }>(
    `/execution/artifacts/`,
    { params }
  );
  // API returns paginated response, extract results array
  return response.data.results || [];
}

/**
 * Get logs for an execution round
 */
export async function getExecutionLogs(
  roundId: string,
  level?: string,
  limit?: number
): Promise<ExecutionLog[]> {
  const params: Record<string, string | number> = {};
  if (level) params.level = level;
  if (limit) params.limit = limit;

  const response = await apiClient.get<ExecutionLog[]>(
    `/execution/rounds/${roundId}/logs/`,
    { params }
  );
  return response.data;
}

// ============ Preview API ============

/**
 * Get preview session status for an execution round
 *
 * Returns preview URL (ECS container or CloudFront) and status.
 */
export async function getExecutionPreview(roundId: string): Promise<PreviewSession | null> {
  try {
    const response = await apiClient.get<PreviewSession>(
      `/execution/rounds/${roundId}/preview/`
    );
    return response.data;
  } catch (err: unknown) {
    // 404 means no preview session exists
    if (err && typeof err === 'object' && 'response' in err) {
      const axiosErr = err as { response?: { status?: number } };
      if (axiosErr.response?.status === 404) {
        return null;
      }
    }
    throw err;
  }
}

/**
 * Stop preview session
 */
export async function stopExecutionPreview(roundId: string): Promise<{ status: string; message: string }> {
  const response = await apiClient.post<{ status: string; message: string }>(
    `/execution/rounds/${roundId}/preview/stop/`
  );
  return response.data;
}

/**
 * Extend preview session expiration
 */
export async function extendExecutionPreview(
  roundId: string,
  hours?: number
): Promise<{ status: string; expires_at: string; new_expires_at: string }> {
  const response = await apiClient.post<{
    status: string;
    expires_at: string;
    new_expires_at: string;
  }>(
    `/execution/rounds/${roundId}/preview/extend/`,
    hours ? { hours } : undefined
  );
  return response.data;
}

// ============ Delivery Manifest API ============

/**
 * Re-trigger delivery manifest analysis
 *
 * Useful when initial analysis failed or user wants to regenerate.
 */
export async function reanalyzeDelivery(
  roundId: string
): Promise<{ status: string; message: string }> {
  const response = await apiClient.post<{ status: string; message: string }>(
    `/execution/rounds/${roundId}/reanalyze-delivery/`
  );
  return response.data;
}

// ============ Artifact API ============

/**
 * Get artifact details
 */
export async function getArtifact(artifactId: string): Promise<ExecutionArtifact> {
  const response = await apiClient.get<ExecutionArtifact>(
    `/execution/artifacts/${artifactId}/`
  );
  return response.data;
}

/**
 * Get artifact content
 *
 * Returns the actual content from database or S3.
 * For large files, use getArtifactDownloadUrl instead.
 */
export async function getArtifactContent(artifactId: string): Promise<ArtifactContentResponse> {
  const response = await apiClient.get<ArtifactContentResponse>(
    `/execution/artifacts/${artifactId}/content/`
  );
  return response.data;
}

/**
 * Get artifact download URL
 *
 * Returns presigned S3 URL for large files, or null for DB-stored files.
 */
export async function getArtifactDownloadUrl(
  artifactId: string,
  expiresIn?: number
): Promise<ArtifactDownloadUrlResponse> {
  const params = expiresIn ? { expires_in: expiresIn } : undefined;
  const response = await apiClient.get<ArtifactDownloadUrlResponse>(
    `/execution/artifacts/${artifactId}/download_url/`,
    { params }
  );
  return response.data;
}

/**
 * List all artifacts (with optional filters)
 */
export async function listArtifacts(params?: {
  round?: string;
  type?: string;
  file_path_prefix?: string;
}): Promise<ExecutionArtifactListItem[]> {
  // ExecutionArtifactViewSet uses DRF's default PageNumberPagination, so
  // the response body is {count, next, previous, results: [...]}. The
  // previous bare-array assumption caused Desk to crash with
  // "list.map is not a function" when it tried to iterate. Page size
  // is widened so a round with several inner-round acceptance reports
  // (or other prefix-filtered artifacts) is not silently truncated.
  const response = await apiClient.get<
    ExecutionArtifactListItem[]
    | { results?: ExecutionArtifactListItem[] }
  >('/execution/artifacts/', { params: { page_size: 100, ...params } });
  const data = response.data as
    | ExecutionArtifactListItem[]
    | { results?: ExecutionArtifactListItem[] };
  if (Array.isArray(data)) return data;
  return data.results ?? [];
}

/**
 * Download artifact content as blob
 *
 * Handles both DB-stored and S3-stored artifacts.
 */
export async function downloadArtifact(artifact: ExecutionArtifact | ExecutionArtifactListItem): Promise<Blob> {
  if (artifact.download_url) {
    // S3-stored artifact - fetch from CloudFront/S3
    const response = await fetch(artifact.download_url);
    if (!response.ok) {
      throw new Error(`Failed to download artifact: ${response.statusText}`);
    }
    return response.blob();
  } else {
    // DB-stored artifact - get content via API
    const content = await getArtifactContent(artifact.id);
    return new Blob([content.content], { type: 'text/plain' });
  }
}

// ============ Topology Types ============

export interface TopologyNode {
  id: string;
  label: string;
  status: 'waiting' | 'running' | 'completed' | 'failed' | 'skipped' | 'merged' | 'coding' | 'merging';
  started_at?: string;
  completed_at?: string;
  type?: string;
  agent_name?: string;
  /** Requirement IDs this subtask contributes to (many-to-many). */
  parent_reqs?: string[];
}

export interface TopologyStage {
  id: string;
  label: string;
  nodes: TopologyNode[];
}

export interface TopologyEdge {
  from: string;
  to: string;
  label?: string;
}

export interface TopologyResponse {
  execution_round_id: string;
  round_number: number;
  max_rounds: number;
  status: string;
  pipeline: TopologyStage[];
  /** Project-level requirement nodes for bipartite graph (top row). */
  requirements?: TopologyNode[];
  edges: TopologyEdge[];
  retry_edge?: TopologyEdge;
  progress: { completed_nodes: number; total_nodes: number; percent: number };
}

export interface TopologyUpdateEvent {
  execution_round_id: string;
  updates: Array<{
    node_id: string;
    status: string;
    previous_status: string;
    started_at?: string;
    completed_at?: string;
  }>;
  progress?: { completed_nodes: number; total_nodes: number; percent: number };
}

/**
 * Get execution topology for a round
 */
export async function getExecutionTopology(roundId: string): Promise<TopologyResponse> {
  const response = await apiClient.get<TopologyResponse>(`/execution/rounds/${roundId}/topology/`);
  return response.data;
}

// ============ Real-time Subscription (Centrifugo) ============

/**
 * Transform backend event data (snake_case, nested) to frontend format (camelCase, flat)
 */
function transformConnectedData(data: Record<string, unknown>): ExecutionStatus {
  const progress = data.progress as Record<string, unknown> | null;
  return {
    id: String(data.execution_round_id || data.id || ''),
    status: String(data.status || ''),
    roundNumber: Number(data.round_number || 0),
    startedAt: data.started_at as string | null,
    completedAt: data.completed_at as string | null,
    durationSeconds: data.duration_seconds as number | null,
    summary: String(data.summary || ''),
    errorMessage: String(data.error_message || ''),
    usage: {
      totalTokens: Number(data.total_tokens || 0),
      totalCostUsd: Number(data.total_cost_usd || 0),
      totalLlmCalls: Number(data.total_llm_calls || 0),
    },
    progress: progress ? {
      currentPhase: String(progress.current_phase || ''),
      currentAgent: String(progress.current_agent || ''),
      currentTask: String(progress.current_task || ''),
      progressPercent: Number(progress.progress_percent || 0),
      completedTasks: Number(progress.completed_tasks || 0),
      totalTasks: Number(progress.total_tasks || 0),
      completedRequirements: Number(progress.completed_requirements || 0),
      totalRequirements: Number(progress.total_requirements || 0),
      lastEvent: '',
      lastEventData: {},
      updatedAt: '',
    } : null,
  };
}

/**
 * Transform backend progress event data to frontend format
 */
function transformProgressData(data: Record<string, unknown>): ExecutionProgressEvent {
  // Handle nested format: { type: 'execution_progress', data: { total_tokens, ... } }
  // Some backend paths (e.g. IngestUsageView) may send nested structure that isn't
  // unwrapped before reaching the frontend.
  const d: Record<string, unknown> =
    data.type === 'execution_progress' && data.data && typeof data.data === 'object'
      ? (data.data as Record<string, unknown>)
      : data;

  return {
    executionRoundId: String(d.execution_round_id || ''),
    status: String(d.status || ''),
    phase: String(d.phase || ''),
    currentAgent: String(d.agent || d.current_agent || ''),
    currentTask: String(d.task || d.current_task || ''),
    progressPercent: Number(d.progress_percent || 0),
    completedTasks: Number(d.completed_tasks || 0),
    totalTasks: Number(d.total_tasks || 0),
    message: String(d.message || ''),
    // Stats from extra_data
    totalTokens: d.total_tokens !== undefined ? Number(d.total_tokens) : undefined,
    totalCostUsd: d.total_cost_usd !== undefined ? Number(d.total_cost_usd) : undefined,
    totalLlmCalls: d.total_llm_calls !== undefined ? Number(d.total_llm_calls) : undefined,
    // Current requirement tracking
    currentRequirementId: d.current_requirement_id as string | undefined,
    // Node statuses for fine-grained requirement display
    nodeStatuses: d.node_statuses as Record<string, string> | undefined,
  };
}

/**
 * Transform backend agent event data to frontend format (snake_case -> camelCase)
 */
function transformAgentEventData(data: Record<string, unknown>): AgentEvent {
  return {
    executionRoundId: String(data.execution_round_id || ''),
    agentName: String(data.agent_name || ''),
    task: String(data.task || ''),
    output: data.output as string | undefined,
    error: data.error as string | undefined,
    durationMs: data.duration_ms as number | undefined,
    tokensUsed: data.tokens_used as number | undefined,
    eventType: data.event_type as AgentEvent['eventType'],
    message: data.message as string | undefined,
    timestamp: data.timestamp as string | undefined,
    roundNumber: data.round_number as number | undefined,
    currentRequirementId: data.current_requirement_id as string | undefined,
    nodeId: data.node_id as string | undefined,
  };
}

function transformToolEventData(data: Record<string, unknown>): ToolEvent {
  return {
    executionRoundId: String(data.execution_round_id || ''),
    toolName: String(data.tool_name || ''),
    agentId: String(data.agent_id || ''),
    agentName: String(data.agent_name || ''),
    toolInput: (data.tool_input as Record<string, unknown>) || {},
    toolOutput: String(data.tool_output || ''),
    success: Boolean(data.success ?? true),
    durationMs: Number(data.duration_ms || 0),
    description: String(data.description || ''),
    subtype: (data.subtype as 'tool_call' | 'tool_result') || 'tool_call',
    timestamp: new Date().toISOString(),
    roundNumber: data.round_number as number | undefined,
  };
}

function transformTaskBoardEventData(data: Record<string, unknown>): TaskBoardEvent {
  const tasks = (data.tasks as Array<Record<string, unknown>>) || [];
  return {
    executionRoundId: String(data.execution_round_id || ''),
    projectId: String(data.project_id || ''),
    agentId: String(data.agent_id || ''),
    agentName: String(data.agent_name || ''),
    agentStatus: (data.agent_status as TaskBoardEvent['agentStatus']) || 'idle',
    currentTaskId: data.current_task_id as string | undefined,
    tasks: tasks.map(t => ({
      taskId: String(t.task_id || ''),
      description: String(t.description || ''),
      status: (t.status as 'pending' | 'in_progress' | 'completed' | 'failed' | 'blocked') || 'pending',
      assignedTo: t.assigned_to as string | undefined,
    })),
    taskCount: Number(data.task_count || 0),
    completedCount: Number(data.completed_count || 0),
    inProgressCount: Number(data.in_progress_count || 0),
  };
}

/**
 * Transform backend round_completed event data to frontend format
 */
function transformRoundCompletedData(data: Record<string, unknown>): RoundCompletedEvent {
  return {
    executionRoundId: String(data.execution_round_id || ''),
    roundNumber: Number(data.round_number || data.roundNumber || 0),
    status: (data.status as 'completed' | 'failed') || 'completed',
    totalRequirements: Number(data.total_requirements || data.totalRequirements || 0),
    passedRequirements: Number(data.passed_requirements || data.passedRequirements || 0),
    failedRequirements: Number(data.failed_requirements || data.failedRequirements || 0),
    summary: String(data.summary || ''),
  };
}

function transformCollaborationEventData(data: Record<string, unknown>): CollaborationEvent {
  return {
    executionRoundId: String(data.execution_round_id || ''),
    senderAgentId: String(data.sender_agent_id || ''),
    senderRole: String(data.sender_role || ''),
    msgType: String(data.msg_type || ''),
    content: String(data.content || ''),
    targetRole: data.target_role as string | undefined,
    targetAgentId: data.target_agent_id as string | undefined,
    artifactKey: data.artifact_key as string | undefined,
    timestamp: new Date().toISOString(),
  };
}

function transformRequirementChangedData(data: Record<string, unknown>): RequirementChangedEvent {
  return {
    changeType: String(data.change_type || '') as RequirementChangedEvent['changeType'],
    requirementId: Number(data.requirement_id || 0),
    content: data.content != null ? String(data.content) : null,
    type: String(data.type || ''),
    deliveryStandards: data.delivery_standards as string[] | null,
    projectId: String(data.project_id || ''),
    conversationId: String(data.conversation_id || ''),
  };
}

function transformFiletreeUpdatedData(data: Record<string, unknown>): FiletreeUpdatedEvent {
  return {
    executionRoundId: String(data.execution_round_id || ''),
    filesCount: Number(data.files_count || 0),
    newFiles: (data.new_files || []) as string[],
    modifiedFiles: (data.modified_files || []) as string[],
    agentName: String(data.agent_name || ''),
  };
}

function transformUserGateRequestData(data: Record<string, unknown>): UserGateRequestEvent {
  return {
    executionRoundId: String(data.execution_round_id || ''),
    question: String(data.question || ''),
    agentId: String(data.agent_id || ''),
    agentName: String(data.agent_name || ''),
    taskId: String(data.task_id || ''),
    requestId: String(data.request_id || ''),
  };
}

function transformUserGateResolvedData(data: Record<string, unknown>): UserGateResolvedEvent {
  return {
    executionRoundId: String(data.execution_round_id || ''),
    requestId: String(data.request_id || ''),
    answer: String(data.answer || ''),
  };
}

/**
 * Subscribe to execution progress via SSE
 *
 * @param roundId - Execution round UUID
 * @param handlers - Event handlers for different event types
 * @returns Cleanup function to close the connection
 *
 * @example
 * ```typescript
 * const cleanup = subscribeToExecution('round-uuid', {
 *   onProgress: (data) => console.log('Progress:', data),
 *   onAgentStart: (data) => console.log('Agent started:', data.agentName),
 *   onCompleted: (data) => console.log('Completed!', data),
 *   onError: (error) => console.error('Error:', error),
 * });
 *
 * // Later, to disconnect:
 * cleanup();
 * ```
 */
type ExecutionHandlers = {
    onConnected?: (data: ExecutionStatus) => void;
    onProgress?: (data: ExecutionProgressEvent) => void;
    onAgentStart?: (data: AgentEvent) => void;
    onAgentComplete?: (data: AgentEvent) => void;
    onAgentError?: (data: AgentEvent) => void;
    onThinking?: (data: AgentEvent) => void;
    /** Streaming thinking delta — append to current thinking block */
    onThinkingDelta?: (data: { executionRoundId: string; agentName: string; delta: string; nodeId?: string; timestamp: string }) => void;
    onToolCalled?: (data: ToolEvent) => void;
    onTaskBoardUpdate?: (data: TaskBoardEvent) => void;
    onRoundCompleted?: (data: RoundCompletedEvent) => void;
    onCollaborationMessage?: (data: CollaborationEvent) => void;
    onArtifactCreated?: (data: ArtifactEvent) => void;
    onStatusChange?: (data: ExecutionStatus) => void;
    onCompleted?: (data: ExecutionStatus) => void;
    onFailed?: (data: ExecutionStatus) => void;
    onCancelled?: (data: ExecutionStatus) => void;
    onDeliveryReady?: (data: { executionRoundId: string; projectId: string }) => void;
    onTopologyInit?: (data: TopologyResponse) => void;
    onTopologyUpdate?: (data: TopologyUpdateEvent) => void;
    onRequirementChanged?: (data: RequirementChangedEvent) => void;
    onFiletreeUpdated?: (data: FiletreeUpdatedEvent) => void;
    onAAProposal?: (data: AAProposalEvent) => void;
    onAAChatToken?: (data: { token: string }) => void;
    onUserGateRequest?: (data: UserGateRequestEvent) => void;
    onUserGateResolved?: (data: UserGateResolvedEvent) => void;
    onError?: (error: Error) => void;
    onHeartbeat?: () => void;
};

/**
 * Dispatch a Centrifugo message to the appropriate handler based on its type.
 * Reuses the same transform functions as the SSE path.
 */
function dispatchCentrifugoMessage(
  data: Record<string, unknown>,
  handlers: ExecutionHandlers,
  closeConnection: () => void,
): void {
  const eventType = data.type as string;
  // The actual data fields are spread at the top level (alongside 'type')
  const rawData = data;

  try {
    switch (eventType) {
      case 'execution_started':
        handlers.onStatusChange?.(transformConnectedData(rawData));
        break;
      case 'execution_progress':
        handlers.onProgress?.(transformProgressData(rawData));
        break;
      case 'agent_started':
        handlers.onAgentStart?.(transformAgentEventData(rawData));
        break;
      case 'agent_completed':
        handlers.onAgentComplete?.(transformAgentEventData(rawData));
        break;
      case 'agent_error':
        handlers.onAgentError?.(transformAgentEventData(rawData));
        break;
      case 'agent_thinking':
        handlers.onThinking?.({
          executionRoundId: String(rawData.execution_round_id || ''),
          agentName: String(rawData.agent_name || 'Unknown'),
          task: '',
          eventType: 'thinking',
          message: String(rawData.thinking_content || rawData.content || ''),
          timestamp: new Date().toISOString(),
          nodeId: rawData.node_id as string | undefined,
        });
        break;
      case 'agent_thinking_delta':
        handlers.onThinkingDelta?.({
          executionRoundId: String(rawData.execution_round_id || ''),
          agentName: String(rawData.agent_name || 'Unknown'),
          delta: String(rawData.delta || ''),
          nodeId: rawData.node_id as string | undefined,
          timestamp: new Date().toISOString(),
        });
        break;
      case 'artifact_created':
        handlers.onArtifactCreated?.(rawData as unknown as ArtifactEvent);
        break;
      case 'agent_artifact': {
        // A2A batch artifact: convert file paths to individual ArtifactEvents
        const files = (rawData.files || []) as string[];
        for (const filePath of files.slice(0, 20)) {
          const fileName = filePath.split('/').pop() || filePath;
          const ext = fileName.includes('.') ? fileName.split('.').pop() || '' : '';
          handlers.onArtifactCreated?.({
            executionRoundId: String(rawData.execution_round_id || ''),
            artifactType: 'file',
            filePath,
            fileName,
            language: ext,
            sizeBytes: 0,
            generatedBy: String(rawData.agent_name || ''),
          });
        }
        break;
      }
      case 'tool_called':
        handlers.onToolCalled?.(transformToolEventData(rawData));
        break;
      case 'task_board_updated':
        handlers.onTaskBoardUpdate?.(transformTaskBoardEventData(rawData));
        break;
      case 'round_completed':
        handlers.onRoundCompleted?.(transformRoundCompletedData(rawData));
        break;
      case 'collaboration_message':
      case 'artifact_shared':
        handlers.onCollaborationMessage?.(transformCollaborationEventData(rawData));
        break;
      case 'topology_init':
        handlers.onTopologyInit?.(rawData as unknown as TopologyResponse);
        break;
      case 'topology_update':
        handlers.onTopologyUpdate?.(rawData as unknown as TopologyUpdateEvent);
        break;
      case 'requirement_changed':
        handlers.onRequirementChanged?.(transformRequirementChangedData(rawData));
        break;
      case 'filetree_updated':
        handlers.onFiletreeUpdated?.(transformFiletreeUpdatedData(rawData));
        break;
      case 'agent_user_gate_request':
        handlers.onUserGateRequest?.(transformUserGateRequestData(rawData));
        break;
      case 'user_gate_resolved':
        handlers.onUserGateResolved?.(transformUserGateResolvedData(rawData));
        break;
      case 'aa_proposal':
        handlers.onAAProposal?.(rawData as unknown as AAProposalEvent);
        break;
      case 'aa_chat_token':
        handlers.onAAChatToken?.({ token: String(rawData.token || '') });
        break;
      case 'status_change':
        handlers.onStatusChange?.(transformConnectedData(rawData));
        break;
      case 'delivery_ready':
        handlers.onDeliveryReady?.({
          executionRoundId: String(rawData.execution_round_id || ''),
          projectId: String(rawData.project_id || ''),
        });
        closeConnection();
        break;
      case 'execution_completed': {
        const d = transformConnectedData(rawData);
        handlers.onCompleted?.(d);
        // Do NOT close — wait for delivery_ready
        setTimeout(() => closeConnection(), 30000);
        break;
      }
      case 'execution_failed': {
        const d = transformConnectedData(rawData);
        handlers.onFailed?.(d);
        closeConnection();
        break;
      }
      case 'execution_cancelled': {
        const d = transformConnectedData(rawData);
        handlers.onCancelled?.(d);
        closeConnection();
        break;
      }
      default:
        // Ignore unknown event types (e.g. heartbeat, usage)
        break;
    }
  } catch (e) {
    console.error(`[Centrifugo] Failed to handle ${eventType}:`, e);
  }
}

export function subscribeToExecution(
  roundId: string,
  handlers: ExecutionHandlers,
): () => void {
  let cleanup: (() => void) | null = null;
  let cancelled = false;

  // Subscribe-then-Snapshot: subscribe first to avoid missing events,
  // then fetch REST snapshot as baseline, then flush buffered events.
  (async () => {
    try {
      // Phase 1: Subscribe to Centrifugo first (events buffered until snapshot ready)
      const { getRealtimeClient, subscribeToChannel } = await import('../api/realtime');
      if (cancelled) return;

      // Retry Centrifugo connection once on failure (handles page-refresh race)
      let client: Awaited<ReturnType<typeof getRealtimeClient>>;
      try {
        client = await getRealtimeClient();
      } catch (firstErr) {
        console.warn('[Centrifugo] First connect attempt failed, retrying in 2s...', firstErr);
        if (cancelled) return;
        await new Promise((r) => setTimeout(r, 2000));
        if (cancelled) return;
        client = await getRealtimeClient();
      }
      if (cancelled) return;

      const buffer: Record<string, unknown>[] = [];
      let directMode = false;

      const { makeChannel } = await import('./realtime');
      const execSub = subscribeToChannel(
        client,
        makeChannel("execution", roundId),
        (data: Record<string, unknown>) => {
          if (directMode) {
            dispatchCentrifugoMessage(data, handlers, () => cleanup?.());
          } else {
            buffer.push(data);
          }
        },
        (recovered: boolean) => {
          console.log(`[Centrifugo] execution:${roundId} recovered: ${recovered}`);
        },
      );
      cleanup = execSub.cleanup;

      if (cancelled) { cleanup?.(); cleanup = null; return; }

      // Phase 2: Fetch REST snapshot as baseline
      const roundData = await getExecutionRound(roundId);
      if (cancelled) { cleanup?.(); cleanup = null; return; }

      const initialStatus = transformConnectedData(
        roundData as unknown as Record<string, unknown>,
      );
      handlers.onConnected?.(initialStatus);

      // Emit initial progress (including usage stats) from REST response
      if (roundData.progress || roundData.total_tokens !== undefined) {
        const progressData: ExecutionProgressEvent = {
          executionRoundId: initialStatus.id,
          status: initialStatus.status,
          phase: initialStatus.progress?.currentPhase || '',
          currentAgent: initialStatus.progress?.currentAgent || '',
          currentTask: initialStatus.progress?.currentTask || '',
          progressPercent: initialStatus.progress?.progressPercent || 0,
          completedTasks: initialStatus.progress?.completedTasks || 0,
          totalTasks: initialStatus.progress?.totalTasks || 0,
          message: '',
          totalTokens: roundData.total_tokens !== undefined ? Number(roundData.total_tokens) : undefined,
          totalCostUsd: roundData.total_cost_usd !== undefined ? Number(roundData.total_cost_usd) : undefined,
          totalLlmCalls: roundData.total_llm_calls !== undefined ? Number(roundData.total_llm_calls) : undefined,
          nodeStatuses: (roundData as unknown as Record<string, unknown>).node_statuses as Record<string, string> | undefined,
        };
        handlers.onProgress?.(progressData);
      }

      // Restore inner-round history from REST data so that the
      // round tabs survive page refresh.  The backend stores
      // `round_reports` (an array of per-round summaries) inside
      // the topology data, and `total_inner_rounds` on the round.
      const innerRounds = Number(roundData.total_inner_rounds || 0);
      const roundReports: Array<Record<string, unknown>> =
        (roundData as unknown as Record<string, unknown>).round_reports as Array<Record<string, unknown>> || [];
      if (innerRounds > 1 || roundReports.length > 0) {
        // Emit synthetic round_completed events for completed inner rounds
        for (const rr of roundReports) {
          handlers.onRoundCompleted?.(transformRoundCompletedData(rr));
        }
        // If no explicit reports but we know multiple rounds ran,
        // emit a minimal event so the tab appears.
        if (roundReports.length === 0 && innerRounds > 1) {
          const am = (roundData as unknown as Record<string, unknown>).acceptance_map as Record<string, unknown> | undefined;
          const perReq = am?.per_requirement as Record<string, Record<string, unknown>> | undefined;
          const total = perReq ? Object.keys(perReq).length : 0;
          const passed = perReq
            ? Object.values(perReq).filter(r => r?.passed).length
            : 0;
          // First round failed (that's why there was a retry)
          handlers.onRoundCompleted?.({
            executionRoundId: roundId,
            roundNumber: 1,
            status: 'failed',
            totalRequirements: total,
            passedRequirements: passed,
            failedRequirements: total - passed,
            summary: 'Round 1 acceptance failed, retrying',
          });
        }
      }

      // If already terminal, notify and unsubscribe
      if (initialStatus.status === 'completed') {
        handlers.onCompleted?.(initialStatus);
        cleanup?.(); cleanup = null;
        return;
      } else if (initialStatus.status === 'failed') {
        handlers.onFailed?.(initialStatus);
        cleanup?.(); cleanup = null;
        return;
      } else if (initialStatus.status === 'cancelled') {
        handlers.onCancelled?.(initialStatus);
        cleanup?.(); cleanup = null;
        return;
      }

      // Phase 3: Switch to direct mode and flush buffered events
      directMode = true;
      for (const evt of buffer) {
        if (cancelled) break;
        dispatchCentrifugoMessage(evt, handlers, () => cleanup?.());
      }
      buffer.length = 0;
    } catch (err) {
      if (!cancelled) {
        console.error('[Centrifugo] Failed to subscribe:', err);
        handlers.onError?.(err instanceof Error ? err : new Error(String(err)));
      }
    }
  })();

  // Return cleanup function
  return () => {
    cancelled = true;
    cleanup?.();
  };
}

export default {
  startExecution,
  getExecutionRound,
  getExecutionStatus,
  cancelExecution,
  listExecutionRounds,
  getLatestExecutionRound,
  getActiveExecutions,
  getAgentDecisions,
  getExecutionArtifacts,
  getExecutionLogs,
  getRoundPatch,
  getAgentUsage,
  subscribeToExecution,
};
