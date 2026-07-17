import { describe, expect, it, vi } from "vitest";

vi.mock("./client", () => ({
  default: { get: vi.fn() },
}));

import apiClient from "./client";
import { getProjectLifecycle } from "./lifecycle";

describe("getProjectLifecycle", () => {
  it("fetches and camelizes the payload", async () => {
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        project_id: 7,
        stage: "execute",
        status: "in_progress",
        phase: "working",
        progress: 40,
        conversation_id: 3,
        round: {
          id: "r-1", status: "running", execution_phase: "agents_running",
          round_number: 2, started_at: null, completed_at: null,
          passed_requirements: 3, total_requirements: 8,
        },
        preview_url: null,
        eta_seconds: 3600,
      },
    });
    const result = await getProjectLifecycle(7);
    expect(apiClient.get).toHaveBeenCalledWith("/projects/7/lifecycle/");
    expect(result.projectId).toBe(7);
    expect(result.round?.executionPhase).toBe("agents_running");
    expect(result.etaSeconds).toBe(3600);
  });
});
