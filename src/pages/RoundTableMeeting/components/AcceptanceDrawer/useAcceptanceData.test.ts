import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useAcceptanceData } from "./useAcceptanceData";

vi.mock("@/api/acceptance", () => ({
  fetchAcceptanceEvents: vi.fn(),
}));

vi.mock("@/api/realtime", () => ({
  getRealtimeClient: vi.fn().mockResolvedValue({}),
  subscribeToChannel: vi.fn().mockReturnValue(() => {}),
  makeChannel: vi.fn((ns, id) => `staging.${ns}:${id}`),
}));

import { fetchAcceptanceEvents } from "@/api/acceptance";

describe("useAcceptanceData backfill", () => {
  beforeEach(() => vi.clearAllMocks());

  it("hydrates state from backfill REST on mount", async () => {
    (fetchAcceptanceEvents as ReturnType<typeof vi.fn>).mockResolvedValue({
      events: [
        {
          type: "agent_thinking_delta",
          data: { node_id: "accept-main", phase: "acceptance_prep", delta: "abc" },
        },
        {
          type: "agent_thinking_delta",
          data: { node_id: "accept-main", phase: "acceptance_code", delta: "def" },
        },
      ],
    });

    const { result } = renderHook(() => useAcceptanceData("rid-1", 1));

    await waitFor(() => expect(result.current.backfillReady).toBe(true));
    // codeStream should contain 'def' because phase=acceptance_code routes to act 2
    expect(result.current.codeStream).toContain("def");
    // currentAct should have advanced to 2 (highest seen phase)
    expect(result.current.currentAct).toBe(2);
  });

  it("starts with backfillReady=false before fetch resolves", async () => {
    (fetchAcceptanceEvents as ReturnType<typeof vi.fn>).mockReturnValue(
      new Promise(() => {})  // never resolve
    );
    const { result } = renderHook(() => useAcceptanceData("rid-1", 1));
    expect(result.current.backfillReady).toBe(false);
  });
});
