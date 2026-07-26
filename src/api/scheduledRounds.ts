/**
 * Scheduled Rounds API - recurring (interval-based) execution schedules (P2)
 *
 * Backend contract: execution/views.py:ScheduledRoundViewSet (CRUD + pause/
 * resume). The endpoint returns snake_case and apiClient applies no response
 * transform, so — following the getExecutionArtifacts / getExecutionRound
 * convention in execution.ts — these functions return raw snake_case rows and
 * callers read snake_case fields. Errors propagate to the caller (the axios
 * interceptor only handles 401).
 */

import apiClient from "./client";
import { extractResults } from "./utils";

const BASE = "/execution/scheduled-rounds/";

/**
 * A recurring execution schedule row.
 *
 * Field names mirror the backend serializer (snake_case); read-only
 * bookkeeping fields (id, last_round_id, consecutive_failures,
 * bundle_version, created_at, updated_at) are set by the dispatcher.
 * Source: backend execution/serializers.py:ScheduledRoundSerializer.
 */
export interface ScheduledRound {
  id: string;
  project: number;
  name: string;
  requirement_template: string;
  options: Record<string, unknown>;
  interval_minutes: number;
  enabled: boolean;
  next_run_at: string | null;
  last_round_id: string | null;
  consecutive_failures: number;
  max_consecutive_failures: number;
  bundle_version: string;
  created_at: string;
  updated_at: string;
}

/** Writable payload for creating a schedule. */
export interface ScheduledRoundCreate {
  project: number;
  name: string;
  requirement_template: string;
  interval_minutes: number;
  enabled?: boolean;
  next_run_at?: string;
  options?: Record<string, unknown>;
  max_consecutive_failures?: number;
}

/** Writable subset for a partial update (PATCH). */
export type ScheduledRoundPatch = Partial<ScheduledRoundCreate>;

/**
 * An operational-scenario preset used to prefill the create form.
 *
 * Source: backend execution/schedule_templates.py (static catalogue served
 * verbatim by the ``templates`` action — no pagination/serializer).
 */
export interface ScheduleTemplate {
  key: string;
  name: string;
  description: string;
  requirement_template: string;
  interval_minutes: number;
  options: Record<string, unknown>;
}

/**
 * List a project's scheduled rounds.
 *
 * The endpoint uses DRF pagination but may also return a bare array; both
 * shapes are normalised via extractResults.
 */
export async function listScheduledRounds(
  projectId: number | string,
): Promise<ScheduledRound[]> {
  const response = await apiClient.get(BASE, { params: { project: projectId } });
  return extractResults<ScheduledRound>(response.data);
}

/** Create a new scheduled round. */
export async function createScheduledRound(
  payload: ScheduledRoundCreate,
): Promise<ScheduledRound> {
  const response = await apiClient.post<ScheduledRound>(BASE, payload);
  return response.data;
}

/** Partially update a scheduled round (PUT is disabled server-side). */
export async function patchScheduledRound(
  id: string,
  payload: ScheduledRoundPatch,
): Promise<ScheduledRound> {
  const response = await apiClient.patch<ScheduledRound>(`${BASE}${id}/`, payload);
  return response.data;
}

/** Delete a scheduled round. */
export async function removeScheduledRound(id: string): Promise<void> {
  await apiClient.delete(`${BASE}${id}/`);
}

/** Pause (disable) a schedule; in-flight rounds are unaffected. */
export async function pauseScheduledRound(id: string): Promise<ScheduledRound> {
  const response = await apiClient.post<ScheduledRound>(`${BASE}${id}/pause/`);
  return response.data;
}

/** Resume (enable) a schedule and clear its consecutive-failure streak. */
export async function resumeScheduledRound(id: string): Promise<ScheduledRound> {
  const response = await apiClient.post<ScheduledRound>(`${BASE}${id}/resume/`);
  return response.data;
}

/**
 * List the operational-scenario schedule templates.
 *
 * The endpoint returns a bare array (no DRF pagination); callers use these
 * to prefill the create form.
 */
export async function listScheduleTemplates(): Promise<ScheduleTemplate[]> {
  const response = await apiClient.get<ScheduleTemplate[]>(`${BASE}templates/`);
  return Array.isArray(response.data) ? response.data : [];
}
