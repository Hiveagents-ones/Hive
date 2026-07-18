/**
 * Agent Collaboration API - persisted roundtable messages
 */

import apiClient from './client';
import { keysToCamelCase } from './utils';

export interface CollabMessage {
  id: number;
  content: string;
  tag: 'discussion' | 'output' | 'decision';
  agentNo: string;
  innerRoundNumber: number;
  createdAt: string;
  /**
   * Machine-readable collaboration phase (e.g. consensus_r1, planning).
   * Empty string on legacy rows that predate this field.
   */
  phase?: string;
}

/**
 * A single page of the DRF paginated collaboration list response.
 */
export interface CollabPage {
  results: CollabMessage[];
  next: string | null;
  count: number;
}

/**
 * List persisted agent collaboration messages for a project, optionally
 * scoped to a single inner round.
 */
export async function listCollaborations(
  projectId: number | string,
  innerRound?: number,
  ordering?: string,
  page?: number,
): Promise<CollabMessage[]> {
  const { results } = await fetchCollaborationsPage(projectId, innerRound, ordering, page);
  return results;
}

/**
 * List persisted agent collaboration messages for a project, returning the
 * full paginated envelope (results + next cursor + total count) so callers
 * can drive their own pagination loop without assuming a fixed page size.
 */
export async function fetchCollaborationsPage(
  projectId: number | string,
  innerRound?: number,
  ordering?: string,
  page?: number,
): Promise<CollabPage> {
  const params: Record<string, string | number> = { project: projectId };
  if (innerRound !== undefined) {
    params.inner_round_number = innerRound;
  }
  if (ordering !== undefined) {
    params.ordering = ordering;
  }
  if (page !== undefined) {
    params.page = page;
  }
  const response = await apiClient.get('/agent-collaborations/', { params });
  const data = response.data as
    | CollabMessage[]
    | { results?: CollabMessage[]; next?: string | null; count?: number };
  if (Array.isArray(data)) {
    const results = keysToCamelCase<CollabMessage[]>(data);
    return { results, next: null, count: results.length };
  }
  const raw = data.results ?? [];
  const results = keysToCamelCase<CollabMessage[]>(raw);
  return { results, next: data.next ?? null, count: data.count ?? results.length };
}

export default {
  listCollaborations,
  fetchCollaborationsPage,
};
