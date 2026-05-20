/**
 * Skill catalog API — GET /api/v1/skills/ wrapper (波 1 Task 11).
 *
 * Wraps the read-only SkillCatalogViewSet.  Supports ?mine=true to list
 * only skills authored by the current user's tenant (SkillManagementPage)
 * and ?search= for text filtering.
 */
import apiClient from './client';
import { buildQueryString, keysToCamelCase } from './utils';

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
}

export async function listSkills(
  filters?: { mine?: boolean; search?: string },
): Promise<SkillCatalogItem[]> {
  const qs = filters ? buildQueryString(filters as Record<string, unknown>) : '';
  const resp = await apiClient.get(`/skills/${qs}`);
  const results = resp.data.results ?? resp.data;
  return keysToCamelCase<SkillCatalogItem[]>(results);
}
