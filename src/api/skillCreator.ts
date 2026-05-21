/**
 * Skill Creator API — SkillCreatorSession ViewSet wrapper (波 1).
 *
 * Wraps /api/v1/skill-creator/sessions/* endpoints used by the
 * creator platform pages (CreatorPlatform → BasicConfigurationAndCode →
 * SkillReportPage → SkillManagementPage).
 */
import apiClient from './client';
import { keysToCamelCase, keysToSnakeCase } from './utils';

export type SkillCreatorStatus =
  | 'in_progress'
  | 'draft_ready'
  | 'testing'
  | 'test_done'
  | 'published'
  | 'abandoned';

export interface SkillCreatorMaterial {
  filename: string;
  ossKey: string;
  sizeBytes: number;
  mimeType: string;
  uploadedAt: string;
}

export interface SkillCreatorSession {
  id: string;
  status: SkillCreatorStatus;
  history: Array<{ role: 'user' | 'assistant'; content: string; action?: string }>;
  materials: SkillCreatorMaterial[];
  draftMetadata: Record<string, unknown>;
  draftSkillMdBody: string;
  publishedSkillRelease: number | null;
  testRunSummary: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface TurnResponse {
  assistantAction: string;
  assistantMessage: string;
  draftMetadata: Record<string, unknown>;
  status: SkillCreatorStatus;
}

export interface PresignedUploadResponse {
  uploadUrl: string;
  ossKey: string;
  expiresAt: string;
}

export interface PreviewEnqueueResponse {
  taskId: string;
  centrifugoChannel: string;
  centrifugoToken: string;
}

export interface PublishParams {
  version: string;
  isPublic: boolean;
  priceCredits: number;
  tags: string[];
}

export interface PublishResponse {
  skillReleaseId: number;
  name: string;
  version: string;
  tier: string;
}

export async function createSession(): Promise<SkillCreatorSession> {
  const resp = await apiClient.post('/skill-creator/sessions/', {});
  return keysToCamelCase<SkillCreatorSession>(resp.data);
}

export async function getSession(id: string): Promise<SkillCreatorSession> {
  const resp = await apiClient.get(`/skill-creator/sessions/${id}/`);
  return keysToCamelCase<SkillCreatorSession>(resp.data);
}

/** Get the latest in_progress session for the current user, or null. */
export async function listInProgress(): Promise<SkillCreatorSession | null> {
  const resp = await apiClient.get('/skill-creator/sessions/?status=in_progress');
  const results = (resp.data.results || resp.data) as unknown[];
  if (!Array.isArray(results) || results.length === 0) return null;
  return keysToCamelCase<SkillCreatorSession>(results[0]);
}

export async function submitTurn(id: string, message: string): Promise<TurnResponse> {
  const resp = await apiClient.post(
    `/skill-creator/sessions/${id}/turn/`, { message },
  );
  return keysToCamelCase<TurnResponse>(resp.data);
}

export async function presignedUploadMaterial(
  id: string,
  params: { filename: string; sizeBytes: number; mimeType: string },
): Promise<PresignedUploadResponse> {
  const resp = await apiClient.post(
    `/skill-creator/sessions/${id}/materials/presigned-upload/`,
    keysToSnakeCase(params),
  );
  return keysToCamelCase<PresignedUploadResponse>(resp.data);
}

export async function confirmUploadMaterial(
  id: string,
  params: { filename: string; ossKey: string; sizeBytes: number; mimeType: string },
): Promise<SkillCreatorMaterial[]> {
  const resp = await apiClient.post(
    `/skill-creator/sessions/${id}/materials/confirm-upload/`,
    keysToSnakeCase(params),
  );
  return keysToCamelCase<SkillCreatorMaterial[]>(resp.data);
}

export async function enqueuePreview(
  id: string,
  mode: 'create' | 'evaluate' = 'create',
  reuseFeedback = false,
): Promise<PreviewEnqueueResponse> {
  const resp = await apiClient.post(
    `/skill-creator/sessions/${id}/preview/`,
    { mode, reuse_feedback: reuseFeedback },
  );
  return keysToCamelCase<PreviewEnqueueResponse>(resp.data);
}

export interface TestReport {
  passRate?: number;
  perScenario?: Array<Record<string, unknown>>;
  failureModes?: string[];
  [k: string]: unknown;
}

export async function getTestReport(id: string): Promise<TestReport> {
  const resp = await apiClient.get(`/skill-creator/sessions/${id}/test-report/`);
  return keysToCamelCase<TestReport>(resp.data);
}

export async function publishSession(
  id: string, params: PublishParams,
): Promise<PublishResponse> {
  const resp = await apiClient.post(
    `/skill-creator/sessions/${id}/publish/`,
    {
      version: params.version,
      is_public: params.isPublic,
      price_credits: params.priceCredits,
      tags: params.tags,
    },
  );
  return keysToCamelCase<PublishResponse>(resp.data);
}
