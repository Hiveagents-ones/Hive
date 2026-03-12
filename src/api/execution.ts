/**
 * Execution API - Project execution and real-time progress
 */

import apiClient from './client';

// ============ Types ============

import type { ParsedRequirement, AcceptanceMap } from '@/type/projectMonitoring';

export interface ExecutionRound {
  id: string;
  project: number;
  project_name: string;
  round_number: number;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'cancelled';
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
  maxRounds?: number;
  parallel?: boolean;
  prMode?: boolean;
  skipValidation?: boolean;
  editMode?: boolean;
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

export interface PreviewSession {
  status: 'pending' | 'building' | 'running' | 'stopped' | 'error';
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
  /** Total cost in USD (from SSE extra_data) */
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
  /** Final status of the round */
  status: 'completed' | 'failed';
  /** Total number of requirements validated */
  totalRequirements: number;
  /** Number of requirements that passed */
  passedRequirements: number;
  /** Number of requirements that failed */
  failedRequirements: number;
  /** Human-readable summary */
  summary: string;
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
): Promise<ExecutionArtifact[]> {
  const params: Record<string, string> = { round: roundId };
  if (artifactType) {
    params.type = artifactType;
  }
  const response = await apiClient.get<{ count: number; results: ExecutionArtifact[] }>(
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
): Promise<{ status: string; new_expires_at: string }> {
  const response = await apiClient.post<{ status: string; new_expires_at: string }>(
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
}): Promise<ExecutionArtifactListItem[]> {
  const response = await apiClient.get<ExecutionArtifactListItem[]>(
    '/execution/artifacts/',
    { params }
  );
  return response.data;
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

// ============ SSE Subscription ============

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';

/**
 * Transform backend SSE data (snake_case, nested) to frontend format (camelCase, flat)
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
    roundNumber: Number(data.round_number || 0),
    status: (data.status as 'completed' | 'failed') || 'completed',
    totalRequirements: Number(data.total_requirements || 0),
    passedRequirements: Number(data.passed_requirements || 0),
    failedRequirements: Number(data.failed_requirements || 0),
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

/**
 * Try to subscribe via Centrifugo. Returns cleanup function if successful, null otherwise.
 */
function trySubscribeViaCentrifugo(
  roundId: string,
  handlers: ExecutionHandlers,
): (() => void) | null {
  try {
    // Dynamic import to avoid hard dependency
    const { getRealtimeClient, subscribeToChannel } = require('../api/realtime');
    let cleanup: (() => void) | null = null;
    let cancelled = false;

    getRealtimeClient()
      .then((client: import('centrifuge').Centrifuge) => {
        if (cancelled) return;

        cleanup = subscribeToChannel(
          client,
          `execution:${roundId}`,
          (data: Record<string, unknown>) => {
            dispatchCentrifugoMessage(data, handlers, () => {
              cleanup?.();
            });
          },
          (recovered: boolean) => {
            console.log(`[Centrifugo] execution:${roundId} recovered: ${recovered}`);
          },
        );
      })
      .catch((err: Error) => {
        console.warn('[Centrifugo] Failed to connect, SSE will be used:', err.message);
        handlers.onError?.(err);
      });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  } catch {
    return null;
  }
}

export function subscribeToExecution(
  roundId: string,
  handlers: ExecutionHandlers,
): () => void {
  // Try Centrifugo first (async, may fall back to SSE)
  const centrifugoCleanup = trySubscribeViaCentrifugo(roundId, handlers);

  // Always set up SSE as fallback / parallel source during migration
  const token = localStorage.getItem('auth_token');
  let url = `${API_BASE_URL}/execution/rounds/${roundId}/stream/`;
  if (token) {
    url += `?token=${encodeURIComponent(token)}`;
  }

  const eventSource = new EventSource(url);
  const closeEventSource = () => {
    if (eventSource.readyState !== EventSource.CLOSED) {
      eventSource.close();
    }
  };

  eventSource.addEventListener('connected', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformConnectedData(rawData);
      console.log('SSE connected (transformed):', data);
      handlers.onConnected?.(data);

      // Also emit initial progress from connected data (including usage stats)
      if (rawData.progress || rawData.total_tokens !== undefined) {
        const progressData: ExecutionProgressEvent = {
          executionRoundId: data.id,
          status: data.status,
          phase: data.progress?.currentPhase || '',
          currentAgent: data.progress?.currentAgent || '',
          currentTask: data.progress?.currentTask || '',
          progressPercent: data.progress?.progressPercent || 0,
          completedTasks: data.progress?.completedTasks || 0,
          totalTasks: data.progress?.totalTasks || 0,
          message: '',
          // Include usage stats from connected event (来源: sse.py:277-279)
          totalTokens: rawData.total_tokens !== undefined ? Number(rawData.total_tokens) : undefined,
          totalCostUsd: rawData.total_cost_usd !== undefined ? Number(rawData.total_cost_usd) : undefined,
          totalLlmCalls: rawData.total_llm_calls !== undefined ? Number(rawData.total_llm_calls) : undefined,
          nodeStatuses: rawData.node_statuses as Record<string, string> | undefined,
        };
        handlers.onProgress?.(progressData);
      }

      if (data.status === 'completed') {
        handlers.onCompleted?.(data);
        closeEventSource();
      } else if (data.status === 'failed') {
        handlers.onFailed?.(data);
        closeEventSource();
      } else if (data.status === 'cancelled') {
        handlers.onCancelled?.(data);
        closeEventSource();
      }
    } catch (e) {
      console.error('Failed to parse connected event:', e);
    }
  });

  eventSource.addEventListener('execution_progress', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformProgressData(rawData);
      console.log('SSE progress (transformed):', data);
      handlers.onProgress?.(data);
    } catch (e) {
      console.error('Failed to parse progress event:', e);
    }
  });

  eventSource.addEventListener('agent_started', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformAgentEventData(rawData);
      console.log('SSE agent_started (transformed):', data);
      handlers.onAgentStart?.(data);
    } catch (e) {
      console.error('Failed to parse agent_started event:', e);
    }
  });

  eventSource.addEventListener('agent_completed', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformAgentEventData(rawData);
      console.log('SSE agent_completed (transformed):', data);
      handlers.onAgentComplete?.(data);
    } catch (e) {
      console.error('Failed to parse agent_completed event:', e);
    }
  });

  eventSource.addEventListener('agent_error', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformAgentEventData(rawData);
      console.log('SSE agent_error (transformed):', data);
      handlers.onAgentError?.(data);
    } catch (e) {
      console.error('Failed to parse agent_error event:', e);
    }
  });

  eventSource.addEventListener('agent_thinking', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data: AgentEvent = {
        executionRoundId: rawData.execution_round_id || '',
        agentName: rawData.agent_name || 'Unknown',
        task: '',
        eventType: 'thinking',
        message: rawData.thinking_content || rawData.content || '',
        timestamp: new Date().toISOString(),
        nodeId: rawData.node_id as string | undefined,
      };
      handlers.onThinking?.(data);
    } catch (e) {
      console.error('Failed to parse agent_thinking event:', e);
    }
  });

  eventSource.addEventListener('agent_thinking_delta', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      handlers.onThinkingDelta?.({
        executionRoundId: rawData.execution_round_id || '',
        agentName: rawData.agent_name || 'Unknown',
        delta: rawData.delta || '',
        nodeId: rawData.node_id as string | undefined,
        timestamp: new Date().toISOString(),
      });
    } catch (e) {
      console.error('Failed to parse agent_thinking_delta event:', e);
    }
  });

  eventSource.addEventListener('artifact_created', (event) => {
    try {
      const data = JSON.parse(event.data);
      handlers.onArtifactCreated?.(data);
    } catch (e) {
      console.error('Failed to parse artifact_created event:', e);
    }
  });

  // A2A agent_artifact: batch file delivery from an agent
  eventSource.addEventListener('agent_artifact', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const files = (rawData.files || []) as string[];
      // Convert each file path to an ArtifactEvent for the existing UI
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
    } catch (e) {
      console.error('Failed to parse agent_artifact event:', e);
    }
  });

  eventSource.addEventListener('tool_called', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformToolEventData(rawData);
      console.log('SSE tool_called (transformed):', data);
      handlers.onToolCalled?.(data);
    } catch (e) {
      console.error('Failed to parse tool_called event:', e);
    }
  });

  eventSource.addEventListener('task_board_updated', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformTaskBoardEventData(rawData);
      console.log('SSE task_board_updated (transformed):', data);
      handlers.onTaskBoardUpdate?.(data);
    } catch (e) {
      console.error('Failed to parse task_board_updated event:', e);
    }
  });

  eventSource.addEventListener('round_completed', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformRoundCompletedData(rawData);
      console.log('SSE round_completed (transformed):', data);
      handlers.onRoundCompleted?.(data);
    } catch (e) {
      console.error('Failed to parse round_completed event:', e);
    }
  });

  eventSource.addEventListener('collaboration_message', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformCollaborationEventData(rawData);
      handlers.onCollaborationMessage?.(data);
    } catch (e) {
      console.error('Failed to parse collaboration_message event:', e);
    }
  });

  eventSource.addEventListener('topology_init', (event) => {
    try {
      const data = JSON.parse(event.data);
      console.log('SSE topology_init:', data);
      handlers.onTopologyInit?.(data);
    } catch (e) {
      console.error('Failed to parse topology_init event:', e);
    }
  });

  eventSource.addEventListener('topology_update', (event) => {
    try {
      const data = JSON.parse(event.data);
      console.log('SSE topology_update:', data);
      handlers.onTopologyUpdate?.(data);
    } catch (e) {
      console.error('Failed to parse topology_update event:', e);
    }
  });

  eventSource.addEventListener('requirement_changed', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformRequirementChangedData(rawData);
      console.log('SSE requirement_changed:', data);
      handlers.onRequirementChanged?.(data);
    } catch (e) {
      console.error('Failed to parse requirement_changed event:', e);
    }
  });

  eventSource.addEventListener('filetree_updated', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformFiletreeUpdatedData(rawData);
      console.log('SSE filetree_updated:', data);
      handlers.onFiletreeUpdated?.(data);
    } catch (e) {
      console.error('Failed to parse filetree_updated event:', e);
    }
  });

  eventSource.addEventListener('aa_proposal', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      handlers.onAAProposal?.(rawData as AAProposalEvent);
    } catch (e) {
      console.error('Failed to parse aa_proposal event:', e);
    }
  });

  eventSource.addEventListener('aa_chat_token', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      handlers.onAAChatToken?.({ token: String(rawData.token || '') });
    } catch (e) {
      console.error('Failed to parse aa_chat_token event:', e);
    }
  });

  eventSource.addEventListener('status_change', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformConnectedData(rawData);
      handlers.onStatusChange?.(data);
    } catch (e) {
      console.error('Failed to parse status_change event:', e);
    }
  });

  eventSource.addEventListener('delivery_ready', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      handlers.onDeliveryReady?.({
        executionRoundId: String(rawData.execution_round_id || ''),
        projectId: String(rawData.project_id || ''),
      });
    } catch (e) {
      console.error('Failed to parse delivery_ready event:', e);
    }
    // Close connection after delivery_ready — this is the true terminal event
    closeEventSource();
  });

  eventSource.addEventListener('execution_completed', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformConnectedData(rawData);
      console.log('SSE completed (transformed):', data);
      handlers.onCompleted?.(data);
      // Do NOT close here — wait for delivery_ready so the frontend
      // can safely navigate to the delivery page with artifacts in DB.
      // Fallback: close after 30s if delivery_ready never arrives.
      setTimeout(() => closeEventSource(), 30000);
    } catch (e) {
      console.error('Failed to parse completed event:', e);
    }
  });

  eventSource.addEventListener('execution_failed', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformConnectedData(rawData);
      handlers.onFailed?.(data);
      closeEventSource();
    } catch (e) {
      console.error('Failed to parse failed event:', e);
    }
  });

  eventSource.addEventListener('execution_cancelled', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformConnectedData(rawData);
      handlers.onCancelled?.(data);
      closeEventSource();
    } catch (e) {
      console.error('Failed to parse cancelled event:', e);
    }
  });

  eventSource.addEventListener('heartbeat', () => {
    handlers.onHeartbeat?.();
  });

  eventSource.addEventListener('error', (event) => {
    const errorMsg = `SSE connection failed for execution ${roundId}. The execution may have completed or does not exist.`;
    handlers.onError?.(new Error(errorMsg));
    console.log('SSE error:', errorMsg, event);
  });

  eventSource.onerror = () => {
    // Silent error handling - execution may be completed or inactive
    handlers.onError?.(new Error(`Execution ${roundId} is not active or has completed`));
  };

  // Return cleanup function
  return () => {
    centrifugoCleanup?.();
    eventSource.close();
  };
}

/**
 * Subscribe to all active executions for the tenant
 *
 * @param handlers - Event handlers
 * @param projectId - Optional project filter
 * @returns Cleanup function
 */
export function subscribeToActiveExecutions(
  handlers: {
    onConnected?: (data: { activeExecutions: ExecutionRound[] }) => void;
    onExecutionStarted?: (data: ExecutionStartResponse) => void;
    onProgress?: (data: ExecutionProgressEvent) => void;
    onCompleted?: (data: ExecutionStatus) => void;
    onFailed?: (data: ExecutionStatus) => void;
    onError?: (error: Error) => void;
    onHeartbeat?: () => void;
  },
  projectId?: number
): () => void {
  let url = `${API_BASE_URL}/execution/stream/`;
  if (projectId) {
    url += `?project=${projectId}`;
  }

  const eventSource = new EventSource(url);

  eventSource.addEventListener('connected', (event) => {
    try {
      const data = JSON.parse(event.data);
      handlers.onConnected?.(data);
    } catch (e) {
      console.error('Failed to parse connected event:', e);
    }
  });

  eventSource.addEventListener('execution_started', (event) => {
    try {
      const data = JSON.parse(event.data);
      handlers.onExecutionStarted?.(data);
    } catch (e) {
      console.error('Failed to parse execution_started event:', e);
    }
  });

  eventSource.addEventListener('execution_progress', (event) => {
    try {
      const data = JSON.parse(event.data);
      handlers.onProgress?.(data);
    } catch (e) {
      console.error('Failed to parse progress event:', e);
    }
  });

  eventSource.addEventListener('execution_completed', (event) => {
    try {
      const data = JSON.parse(event.data);
      handlers.onCompleted?.(data);
    } catch (e) {
      console.error('Failed to parse completed event:', e);
    }
  });

  eventSource.addEventListener('execution_failed', (event) => {
    try {
      const data = JSON.parse(event.data);
      handlers.onFailed?.(data);
    } catch (e) {
      console.error('Failed to parse failed event:', e);
    }
  });

  eventSource.addEventListener('heartbeat', () => {
    handlers.onHeartbeat?.();
  });

  eventSource.onerror = () => {
    handlers.onError?.(new Error('SSE connection failed'));
  };

  return () => {
    eventSource.close();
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
  subscribeToExecution,
  subscribeToActiveExecutions,
};
