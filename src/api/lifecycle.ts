/**
 * Lifecycle API - Project lifecycle stage and round tracking
 */

import apiClient from "./client";
import { keysToCamelCase } from "./utils";

export type LifecycleStage = "ideate" | "clarify" | "execute" | "accept" | "deliver";

export interface LifecycleRoundSummary {
  id: string;
  status: string;
  executionPhase: string;
  roundNumber: number;
  startedAt: string | null;
  completedAt: string | null;
  passedRequirements: number;
  totalRequirements: number;
}

export interface ProjectLifecycle {
  projectId: number;
  stage: LifecycleStage;
  status: string;
  phase: string;
  progress: number;
  conversationId: number | null;
  round: LifecycleRoundSummary | null;
  previewUrl: string | null;
  etaSeconds: number | null;
  /**
   * Deliverable kind inferred by the backend ("web" | "document" | "code" |
   * "design" | ""). Drives the deliver-stage view split (document projects get
   * a file-list view instead of a preview iframe).
   */
  artifactType: string;
}

export async function getProjectLifecycle(
  projectId: number | string,
): Promise<ProjectLifecycle> {
  const response = await apiClient.get(`/projects/${projectId}/lifecycle/`);
  return keysToCamelCase<ProjectLifecycle>(response.data);
}
