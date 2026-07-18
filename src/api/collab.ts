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
  const data = response.data as CollabMessage[] | { results?: CollabMessage[] };
  const raw = Array.isArray(data) ? data : data.results ?? [];
  return keysToCamelCase<CollabMessage[]>(raw);
}

export default {
  listCollaborations,
};
