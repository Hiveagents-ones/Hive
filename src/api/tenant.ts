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
  supporterNumber: string | null;
  isSupporter: boolean;
  creditsBalance: number;
  walletBalanceCny: string;
  hasBalance: boolean;
  overdraftLimit: string;
  availableBalanceCny: string;
  subscriptionExpiresAt: string | null;
  proExpiresAt: string | null;
  maxExpiresAt: string | null;
  concurrentTasks: { running: number; limit: number };
  projects: { used: number; limit: number };
  storage: { usedBytes: number; limitBytes: number; fileCount: number };
  fileSizeLimitBytes: number;
  features: TierFeatures;
  creditsPerMonth: number;
  /** @deprecated 后端将在前端迁移完成后移除，使用 creditsPerMonth */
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
  filePath?: string;
  uploadedBy: number;
  uploadedByName: string;
  createdAt: string;
  updatedAt: string;
  fileType: FileType;
  projectId?: number | null;
  projectName?: string | null;
}

export async function getQuota(): Promise<QuotaInfo> {
  const response = await apiClient.get("/tenant/quota/");
  return keysToCamelCase(response.data) as QuotaInfo;
}

interface FileFilters {
  source?: FileSource;
  project?: number;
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

export interface ProjectSummaryItem {
  projectId: number;
  projectName: string;
  fileCount: number;
  totalSize: number;
}

/**
 * Get file counts grouped by project
 */
export async function getFileProjectSummary(
  source: FileSource,
): Promise<ProjectSummaryItem[]> {
  const response = await apiClient.get(
    `/tenant/files/project-summary/?source=${source}`,
  );
  return keysToCamelCase<ProjectSummaryItem[]>(response.data);
}

export interface SupporterStats {
  totalLimit: number; // 100
  currentCount: number; // 已售份数
  remaining: number; // 剩余可售份数
}

export async function getSupporterStats(): Promise<SupporterStats> {
  const resp = await apiClient.get("/tenant/supporter-stats/");
  return keysToCamelCase(resp.data);
}