/**
 * Tenant API - Quota and tier information
 */

import apiClient from "./client";
import type { FileType } from "./types";
import { keysToCamelCase, buildQueryString, extractResults } from "./utils";

export interface TierFeatures {
  videoGeneration: boolean;
  musicGeneration: boolean;
  privateProjects: boolean;
  export: boolean;
  apiAccess: boolean;
  priorityQueue: boolean;
  usageAnalytics: boolean;
  supporterBadge: boolean;
  earlyAccess: boolean;
  directFeedback: boolean;
  supporterWall: boolean;
}

export interface QuotaInfo {
  tier: string;
  creditsBalance: number;
  walletBalanceCny: string;
  subscriptionExpiresAt: string | null;
  concurrentTasks: { running: number; limit: number };
  projects: { used: number; limit: number };
  storage: { usedBytes: number; limitBytes: number; fileCount: number };
  fileSizeLimitBytes: number;
  features: TierFeatures;
  monthlyCredits: number;
  supportResponseHours: number;
}

export type FileSource = "user_upload" | "design" | "execution";

export interface TenantFile {
  id: number;
  name: string;
  size: number;
  mime_type: string;
  url: string;
  s3Key: string;
  thumbnailUrl: string;
  contentStatus: string;
  path: string;
  uploadedBy: number;
  uploadedByName: string;
  createdAt: string;
  updatedAt: string;
  fileType: FileType;
}

export async function getQuota(): Promise<QuotaInfo> {
  const response = await apiClient.get("/tenant/quota/");
  return keysToCamelCase(response.data) as QuotaInfo;
}

interface FileFilters {
  source?: FileSource;
}

export async function getQuotaFiles(
  filters?: FileFilters,
): Promise<TenantFile[]> {
  const queryString = filters
    ? buildQueryString(filters as Record<string, unknown>)
    : "";
  const response = await apiClient.get(`/tenant/files/${queryString}`);
  const results = extractResults<TenantFile>(response.data);
  return keysToCamelCase<TenantFile[]>(results);
}
