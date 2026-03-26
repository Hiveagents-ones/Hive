/**
 * Tenant API - Quota and tier information
 */

import apiClient from './client';
import { keysToCamelCase } from './utils';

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

export async function getQuota(): Promise<QuotaInfo> {
  const response = await apiClient.get('/tenant/quota/');
  return keysToCamelCase(response.data) as QuotaInfo;
}
