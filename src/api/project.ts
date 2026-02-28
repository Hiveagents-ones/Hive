/**
 * Project API Service
 */

import apiClient from "./client";
import type {
  Project,
  ProjectListItem,
  ProjectStats,
  TeamMember,
  TeamMemberCreate,
  Task,
  FileTree,
  SuggestAgentsRequest,
  SuggestAgentsResponse,
  SuggestAgentsResponseEnhanced,
  RankAgentsRequest,
  RankAgentsResponse,
} from "./types";
import {
  keysToCamelCase,
  keysToSnakeCase,
  buildQueryString,
  extractResults,
} from "./utils";

// ============ Project CRUD ============

interface ProjectFilters {
  status?: "draft" | "in_progress" | "completed" | "cancelled";
}

/**
 * Get all projects
 */
export async function getProjects(
  filters?: ProjectFilters
): Promise<ProjectListItem[]> {
  const queryString = filters
    ? buildQueryString(filters as Record<string, unknown>)
    : "";
  const response = await apiClient.get(`/projects/${queryString}`);
  const results = extractResults<ProjectListItem>(response.data);
  return keysToCamelCase<ProjectListItem[]>(results);
}

/**
 * Get project by ID (includes team_members and tasks)
 */
export async function getProject(id: number): Promise<Project> {
  const response = await apiClient.get(`/projects/${id}/`);
  return keysToCamelCase<Project>(response.data);
}

/**
 * Project creation data
 */
export interface ProjectCreateData {
  name: string;
  description?: string;
  phase?: 'conversation' | 'team_building' | 'working' | 'delivery';
  mainConversation?: number;
}

/**
 * Create a new project
 */
export async function createProject(
  data: ProjectCreateData
): Promise<Project> {
  const response = await apiClient.post("/projects/", keysToSnakeCase(data));
  return keysToCamelCase<Project>(response.data);
}

/**
 * Update a project
 */
export async function updateProject(
  id: number,
  data: Partial<Project>
): Promise<Project> {
  const response = await apiClient.patch(
    `/projects/${id}/`,
    keysToSnakeCase(data)
  );
  return keysToCamelCase<Project>(response.data);
}

/**
 * Delete a project
 */
export async function deleteProject(id: number): Promise<void> {
  await apiClient.delete(`/projects/${id}/`);
}

// ============ Project Stats ============

/**
 * Get project statistics
 */
export async function getProjectStats(
  projectId: number
): Promise<ProjectStats> {
  const response = await apiClient.get(`/projects/${projectId}/stats/`);
  return keysToCamelCase<ProjectStats>(response.data);
}

// ============ Project Tasks ============

/**
 * Get all tasks for a project
 */
export async function getProjectTasks(projectId: number): Promise<Task[]> {
  const response = await apiClient.get(`/projects/${projectId}/tasks/`);
  return keysToCamelCase<Task[]>(response.data);
}

// ============ Project Team ============

/**
 * Get all team members for a project
 */
export async function getProjectTeam(projectId: number): Promise<TeamMember[]> {
  const response = await apiClient.get(`/projects/${projectId}/team/`);
  return keysToCamelCase<TeamMember[]>(response.data);
}

/**
 * Add a team member to a project
 */
export async function addTeamMember(
  projectId: number,
  data: TeamMemberCreate
): Promise<TeamMember> {
  const payload = {
    project_id: projectId,
    agent_id: data.agentId,
    role: data.role || "",
  };
  const response = await apiClient.post("/team-members/", payload);
  return keysToCamelCase<TeamMember>(response.data);
}

/**
 * Update a team member
 */
export async function updateTeamMember(
  id: number,
  data: Partial<TeamMemberCreate>
): Promise<TeamMember> {
  const response = await apiClient.patch(
    `/team-members/${id}/`,
    keysToSnakeCase(data)
  );
  return keysToCamelCase<TeamMember>(response.data);
}

/**
 * Remove a team member
 */
export async function removeTeamMember(id: number): Promise<void> {
  await apiClient.delete(`/team-members/${id}/`);
}

// ============ Project Files ============

/**
 * Get file tree for a project
 */
export async function getProjectFileTree(projectId: number): Promise<FileTree> {
  const response = await apiClient.get(`/projects/${projectId}/file-tree/`);
  return keysToCamelCase<FileTree>(response.data);
}

// ============ Suggest Agents ============

/**
 * Get agent suggestions for project requirements using LLM
 * Note: This API may take longer due to LLM processing, so we use a longer timeout
 */
export async function suggestAgents(
  projectId: number,
  data: SuggestAgentsRequest
): Promise<SuggestAgentsResponse> {
  const response = await apiClient.post(
    `/projects/${projectId}/suggest-agents/`,
    keysToSnakeCase(data),
    { timeout: 120000 } // 2 minutes timeout for LLM processing
  );
  return keysToCamelCase<SuggestAgentsResponse>(response.data);
}

/**
 * Get enhanced agent suggestions with Metaso and library agents comparison
 * Returns both Metaso-generated agent specs and best matching library agents for each role
 */
export async function suggestAgentsEnhanced(
  projectId: number,
  data: SuggestAgentsRequest
): Promise<SuggestAgentsResponseEnhanced> {
  const response = await apiClient.post(
    `/projects/${projectId}/suggest-agents/`,
    keysToSnakeCase(data),
    { timeout: 120000 } // 2 minutes timeout for LLM processing
  );
  return keysToCamelCase<SuggestAgentsResponseEnhanced>(response.data);
}

// ============ Rank Agents ============

/**
 * Get ranked agent candidates for a specific role
 * Used for displaying replacement options in team building
 *
 * @param projectId - The project ID
 * @param data - Role info, tags/domains filter, and pagination
 * @returns Ranked candidates with scores and pagination info
 */
export async function rankAgents(
  projectId: number,
  data: RankAgentsRequest
): Promise<RankAgentsResponse> {
  const response = await apiClient.post(
    `/projects/${projectId}/rank-agents/`,
    keysToSnakeCase(data)
  );
  return keysToCamelCase<RankAgentsResponse>(response.data);
}

// ============ Streaming Agent Suggestions (SSE) ============

/**
 * SSE Event types for streaming agent suggestions
 *
 * New events (Tool Use based):
 * - planning_progress: Incremental progress during tool_use streaming
 * - role_parsed: A role has been parsed from tool_use input
 *
 * Legacy events (still supported for compatibility):
 * - role_start, role_token, role_end: Character-level JSON streaming (deprecated)
 */
export type SSEEventType =
  | "planning_start"
  | "planning_progress"  // New: progress during Tool Use streaming
  | "role_start"         // Legacy: kept for compatibility
  | "role_token"         // Legacy: kept for compatibility
  | "role_end"           // Legacy: kept for compatibility
  | "role_parsed"        // New: role parsed from tool_use
  | "matching_start"
  | "agent_matched"
  | "done"
  | "error";

export interface SSEPlanningStartEvent {
  type: "planning_start";
  data: {
    totalRequirements: number;
    message: string;
  };
}

// New: Progress event during Tool Use streaming
export interface SSEPlanningProgressEvent {
  type: "planning_progress";
  data: {
    message?: string;
    bytesReceived?: number;
  };
}

// Legacy: kept for compatibility
export interface SSERoleStartEvent {
  type: "role_start";
  data: {
    index: number;
  };
}

// Legacy: kept for compatibility
export interface SSERoleTokenEvent {
  type: "role_token";
  data: {
    index: number;
    content: string;
  };
}

// Legacy: kept for compatibility
export interface SSERoleEndEvent {
  type: "role_end";
  data: {
    index: number;
    role: {
      role: string;
      name: string;
      description: string;
      tags: string[];
      domains: string[];
      assigned_requirements?: string[];
      priority?: string;
      search_query?: string;
    } | null;
  };
}

// New: Role parsed from tool_use
export interface SSERoleParsedEvent {
  type: "role_parsed";
  data: {
    index: number;
    role: {
      role: string;
      name: string;
      description: string;
      tags: string[];
      domains?: string[];
      assigned_requirements: number[];  // 1-based indices
      priority: string;
      search_query?: string;
    };
  };
}

export interface SSEMatchingStartEvent {
  type: "matching_start";
  data: {
    totalRoles: number;
    message: string;
  };
}

export interface SSEAgentMatchedEvent {
  type: "agent_matched";
  data: {
    index: number;
    role: string;
    metasoAgent: {
      agent_id: string;
      name: string;
      description: string;
      domains: string[];
      tags: string[];
      parent_domain: string | null;
      system_prompt: string | null;
      estimated_score: number;
      assigned_requirements: string[];
      priority: string;
      search_query: string;
      mcp_search_queries?: string[];
      mcp_configs?: Record<string, unknown>[];
    };
    libraryAgent: {
      agent_id: number;
      name: string;
      avatar: string;
      duty?: string;
      detail?: string;
      cost_per_min?: number;
      score: number;
    } | null;
    defaultIsMetaso: boolean;
    defaultAgentId: string | number;
    parentRequirementIndices: number[];
  };
}

export interface SSEDoneEvent {
  type: "done";
  data: {
    suggestions: Array<{
      role: string;
      metaso_agent: SSEAgentMatchedEvent["data"]["metasoAgent"];
      library_agent: SSEAgentMatchedEvent["data"]["libraryAgent"];
      default_is_metaso: boolean;
      default_agent_id: string | number;
    }>;
    reasoning: string;
    complexity: string;
    projectAnalysis?: string;  // New: project analysis from Tool Use
  };
}

export interface SSEErrorEvent {
  type: "error";
  data: {
    error: string;
    phase?: string;
  };
}

export type SSEEvent =
  | SSEPlanningStartEvent
  | SSEPlanningProgressEvent  // New
  | SSERoleStartEvent         // Legacy
  | SSERoleTokenEvent         // Legacy
  | SSERoleEndEvent           // Legacy
  | SSERoleParsedEvent        // New
  | SSEMatchingStartEvent
  | SSEAgentMatchedEvent
  | SSEDoneEvent
  | SSEErrorEvent;

/**
 * Stream agent suggestions via SSE (Server-Sent Events)
 * Uses fetch + ReadableStream for POST-based SSE
 *
 * @param projectId - The project ID
 * @param data - Requirements data
 * @param onEvent - Callback for each SSE event
 * @param onError - Callback for errors
 * @returns AbortController to cancel the stream
 */
export function suggestAgentsStream(
  projectId: number,
  data: SuggestAgentsRequest,
  onEvent: (event: SSEEvent) => void,
  onError?: (error: Error) => void,
): AbortController {
  const controller = new AbortController();

  const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
  const token = localStorage.getItem("auth_token");

  // Generate stream_id for Centrifugo recovery
  const streamId = crypto.randomUUID();

  // Subscribe to Centrifugo recovery channel (best-effort)
  let centrifugoCleanup: (() => void) | null = null;
  import('../api/realtime')
    .then(async ({ getRealtimeClient, subscribeToChannel }) => {
      const client = await getRealtimeClient();
      centrifugoCleanup = subscribeToChannel(
        client,
        `suggest:${projectId}:${streamId}`,
        (msg: Record<string, unknown>) => {
          const eventType = msg.type as SSEEventType;
          onEvent({ type: eventType, data: msg } as SSEEvent);
        },
      );
    })
    .catch(() => {
      // Centrifugo unavailable — SSE remains primary
    });

  // Cleanup Centrifugo on abort
  controller.signal.addEventListener('abort', () => {
    centrifugoCleanup?.();
  });

  const url = `${API_BASE_URL}/projects/${projectId}/suggest-agents-stream/`;
  const body = { ...(keysToSnakeCase<Record<string, unknown>>(data)), stream_id: streamId };

  fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error("No response body");
      }

      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Parse SSE format: "event: xxx\ndata: {...}\n\n"
        const lines = buffer.split("\n");
        let i = 0;

        while (i < lines.length) {
          const eventLine = lines[i];
          const dataLine = lines[i + 1];

          // Check for complete event (event + data + empty line)
          if (
            eventLine?.startsWith("event:") &&
            dataLine?.startsWith("data:") &&
            lines[i + 2] === ""
          ) {
            const eventType = eventLine.slice(7).trim() as SSEEventType;
            const dataStr = dataLine.slice(5).trim();

            try {
              const eventData = JSON.parse(dataStr);
              onEvent({ type: eventType, data: eventData } as SSEEvent);
            } catch (e) {
              console.warn("Failed to parse SSE data:", dataStr, e);
            }

            i += 3; // Move past event, data, and empty line
          } else if (i === lines.length - 1 || i === lines.length - 2) {
            // Incomplete event at end of buffer, keep it
            buffer = lines.slice(i).join("\n");
            break;
          } else {
            i++;
          }
        }

        // If we processed all lines, clear buffer
        if (i >= lines.length) {
          buffer = "";
        }
      }
    })
    .catch((error) => {
      if (error.name === "AbortError") {
        console.log("SSE stream aborted");
        return;
      }
      console.error("SSE stream error:", error);
      onError?.(error);
    })
    .finally(() => {
      centrifugoCleanup?.();
    });

  return controller;
}
