/**
 * Skill catalog API — GET /api/v1/skills/ wrapper (波 1 Task 11).
 *
 * Wraps the read-only SkillCatalogViewSet.  Supports ?mine=true to list
 * only skills authored by the current user's tenant (SkillManagementPage)
 * and ?search= for text filtering.
 *
 * Wave 2 additions:
 * - listSkills supports withMetrics (→ ?with_metrics=true) to include per-skill metrics
 * - getCreatorDashboardStats: GET /me/dashboard-stats/ summary card data
 * - decideSkillProposal: POST /rounds/<id>/skill-proposals/<pid>/decide/
 * - decideSkillProposalsBatch: POST /rounds/<id>/skill-proposals/decide-batch/
 */
import apiClient from './client';
import { buildQueryString, keysToCamelCase } from './utils';

export interface SkillMetrics {
  callCount: number;
  successCount: number;
  successRate: number | null;
  creditsEarned: number;
  uniqueUsers: number;
  firstCallAt: string | null;
}

export interface SkillCatalogItem {
  id: number;
  name: string;
  version: string;
  tier: string;
  isPublic: boolean;
  priceCredits: number;
  tags: string[];
  hivecoreType: string;
  descriptionShort?: string;
  metrics?: SkillMetrics;
  lifecycle?: 'promotion' | 'online';
}

export async function listSkills(
  filters?: { mine?: boolean; search?: string; withMetrics?: boolean },
): Promise<SkillCatalogItem[]> {
  const qs = filters ? buildQueryString(filters as Record<string, unknown>) : '';
  const resp = await apiClient.get(`/skills/${qs}`);
  const results = resp.data.results ?? resp.data;
  return keysToCamelCase<SkillCatalogItem[]>(results);
}

// ---------------------------------------------------------------------------
// Creator dashboard stats
// ---------------------------------------------------------------------------

export interface CreatorDashboardStats {
  totalCalls: number;
  totalCallsTrendPct: number | null;
  onlineCount: number;
  promotionCount: number;
  totalUsers: number;
  totalUsersTrendPct: number | null;
  totalIncome: number;
  pendingIncome: number;
  asOf: string;
}

export async function getCreatorDashboardStats(): Promise<CreatorDashboardStats> {
  const resp = await apiClient.get('/me/dashboard-stats/');
  return keysToCamelCase<CreatorDashboardStats>(resp.data);
}

// ---------------------------------------------------------------------------
// Skill proposal decisions
// ---------------------------------------------------------------------------

export interface DecideResult {
  decided?: number;
  results?: Array<{ id: number; ok: boolean; error?: string }>;
  ok?: boolean;
  error?: string;
}

export async function decideSkillProposal(
  roundId: string,
  proposalId: number,
  action: 'approve' | 'reject',
): Promise<DecideResult> {
  // Internally routes through decide-batch (ids=[proposalId]) for a single
  // unified body schema {ids, action}. The legacy /skill-proposals/<id>/decide/
  // endpoint expects {final_skills:[...]} (orchestrator-side schema, used by
  // ECI's _wait_for_skill_approval) — incompatible with the UI's {action} verb.
  const resp = await apiClient.post(
    `/rounds/${roundId}/skill-proposals/decide-batch/`,
    { ids: [proposalId], action },
  );
  return resp.data as DecideResult;
}

export async function decideSkillProposalsBatch(
  roundId: string,
  ids: number[],
  action: 'approve' | 'reject',
): Promise<DecideResult> {
  const resp = await apiClient.post(
    `/rounds/${roundId}/skill-proposals/decide-batch/`,
    { ids, action },
  );
  return resp.data as DecideResult;
}
