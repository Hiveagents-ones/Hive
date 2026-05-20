import { describe, it, expect, vi, beforeEach } from 'vitest';
import {
  createSession, getSession, listInProgress,
  submitTurn, presignedUploadMaterial, confirmUploadMaterial,
  enqueuePreview, getTestReport, publishSession,
} from './skillCreator';

vi.mock('./client', () => {
  return {
    default: {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
    },
  };
});

import apiClient from './client';

describe('skillCreator API', () => {
  beforeEach(() => vi.clearAllMocks());

  it('createSession POSTs /skill-creator/sessions/ and returns session', async () => {
    (apiClient.post as any).mockResolvedValue({
      data: { id: 'uuid-1', status: 'in_progress', history: [], materials: [],
              draft_metadata: {}, draft_skill_md_body: '' },
    });
    const s = await createSession();
    expect(apiClient.post).toHaveBeenCalledWith('/skill-creator/sessions/', {});
    expect(s.id).toBe('uuid-1');
    expect(s.status).toBe('in_progress');
  });

  it('listInProgress returns latest in_progress session or null', async () => {
    (apiClient.get as any).mockResolvedValue({
      data: { results: [{ id: 'uuid-2', status: 'in_progress', history: [],
                          materials: [], draft_metadata: {}, draft_skill_md_body: '' }] },
    });
    const s = await listInProgress();
    expect(apiClient.get).toHaveBeenCalledWith(
      '/skill-creator/sessions/?status=in_progress'
    );
    expect(s?.id).toBe('uuid-2');
  });

  it('listInProgress returns null when no session', async () => {
    (apiClient.get as any).mockResolvedValue({ data: { results: [] } });
    const s = await listInProgress();
    expect(s).toBeNull();
  });

  it('submitTurn POSTs /turn/ with message', async () => {
    (apiClient.post as any).mockResolvedValue({
      data: { assistant_action: 'continue', assistant_message: 'ok',
              draft_metadata: {}, status: 'in_progress' },
    });
    const r = await submitTurn('uuid-1', 'hello');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/skill-creator/sessions/uuid-1/turn/', { message: 'hello' }
    );
    expect(r.status).toBe('in_progress');
  });

  it('publishSession sends price_credits + tags', async () => {
    (apiClient.post as any).mockResolvedValue({
      data: { skill_release_id: 42, name: 'x', version: 'v1', tier: 'experimental' },
    });
    const r = await publishSession('uuid-1', {
      version: 'v1', isPublic: false, priceCredits: 150,
      tags: ['python', 'data'],
    });
    expect(apiClient.post).toHaveBeenCalledWith(
      '/skill-creator/sessions/uuid-1/publish/',
      { version: 'v1', is_public: false, price_credits: 150, tags: ['python', 'data'] }
    );
    expect(r.skillReleaseId).toBe(42);
  });

  it('presignedUploadMaterial returns OSS upload URL', async () => {
    (apiClient.post as any).mockResolvedValue({
      data: { upload_url: 'https://oss/x', oss_key: 'skill-creator/u1/materials/abc-data.py',
              expires_at: '2026-05-20T10:30:00Z' },
    });
    const r = await presignedUploadMaterial('uuid-1', {
      filename: 'data.py', sizeBytes: 4096, mimeType: 'text/x-python',
    });
    expect(r.uploadUrl).toBe('https://oss/x');
    expect(r.ossKey).toContain('-data.py');
  });
});
