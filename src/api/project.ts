/**
 * Project API Service
 */

import { AxiosError } from "axios";

import apiClient from "./client";
import type {
  Project,
  ProjectListItem,
  ProjectStats,
  TeamMember,
  TeamMemberCreate,
  Task,
  FileTree,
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
 * Create a new project.
 *
 * If the target `mainConversation` is already bound to a project the
 * backend now returns 409 Conflict with the existing project body in
 * `error.response.data.project`. We treat that as success and return
 * the existing project — the caller can then navigate to it without
 * a second round-trip. (Server-side rule added 2026-05-14.)
 */
export async function createProject(
  data: ProjectCreateData
): Promise<Project> {
  try {
    const response = await apiClient.post("/projects/", keysToSnakeCase(data));
    return keysToCamelCase<Project>(response.data);
  } catch (err) {
    if (err instanceof AxiosError && err.response?.status === 409) {
      const body = err.response.data as
        | { project?: unknown; existing_project_id?: number }
        | undefined;
      if (body?.project) {
        return keysToCamelCase<Project>(body.project);
      }
    }
    throw err;
  }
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

// ============ Confirm Team ============

/**
 * Confirm team and start project execution.
 *
 * Reads the persisted ``team_plan`` from the project metadata (set by the
 * in-stream ``team_estimator``), creates the corresponding ``TeamMember``
 * rows, and optionally links a conversation as ``main_conversation``.
 *
 * The backend now returns a bare ``[TeamMemberSerializer.data]`` array; this
 * client wraps it into ``{ createdAgentIds, teamMembers }`` so existing
 * callers keep working.
 *
 * Args:
 *     projectId (`number`):
 *         The project ID.
 *     payload (`{ conversation_id?: number }`):
 *         Optional conversation id to attach as ``main_conversation``.
 *
 * Returns:
 *     `{ createdAgentIds: number[]; teamMembers: TeamMember[] }`:
 *         The created team members. ``createdAgentIds`` is no longer returned
 *         by the backend (the response is now a bare ``TeamMember`` array).
 *         It is kept here as an empty array placeholder for shape
 *         compatibility with the old hook callers; the actually-created
 *         Agent IDs can be read via ``teamMembers[i].agent``.
 */
export async function confirmTeam(
  projectId: number,
  payload: { conversation_id?: number },
): Promise<{ createdAgentIds: number[]; teamMembers: TeamMember[] }> {
  const response = await apiClient.post(
    `/projects/${projectId}/confirm-team/`,
    keysToSnakeCase(payload),
  );
  const teamMembers = keysToCamelCase<TeamMember[]>(response.data);
  return { createdAgentIds: [], teamMembers };
}
