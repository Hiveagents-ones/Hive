import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { useAcceptanceData } from "./useAcceptanceData";

vi.mock("@/api/acceptance", () => ({
  fetchAcceptanceEvents: vi.fn(),
}));

vi.mock("@/api/realtime", () => ({
  getRealtimeClient: vi.fn().mockResolvedValue({}),
  subscribeToChannel: vi.fn().mockReturnValue({ cleanup: () => {}, ready: Promise.resolve() }),
  makeChannel: vi.fn((ns, id) => `staging.${ns}:${id}`),
}));

import { fetchAcceptanceEvents } from "@/api/acceptance";
import { subscribeToChannel } from "@/api/realtime";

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

describe("useAcceptanceData SSE", () => {
  beforeEach(() => vi.clearAllMocks());

  it("subscribes to execution channel and routes acceptance events", async () => {
    (fetchAcceptanceEvents as ReturnType<typeof vi.fn>).mockResolvedValue({ events: [] });
    let pushEvent: ((msg: Record<string, unknown>) => void) | null = null;
    (subscribeToChannel as ReturnType<typeof vi.fn>).mockImplementation(
      (_client, _channel, handler) => {
        pushEvent = handler;
        return { cleanup: () => {}, ready: Promise.resolve() };
      },
    );

    const { result } = renderHook(() => useAcceptanceData("rid-1", 1));
    await waitFor(() => expect(result.current.backfillReady).toBe(true));
    expect(pushEvent).not.toBeNull();

    pushEvent!({
      type: "agent_thinking_delta",
      data: { node_id: "accept-main", phase: "acceptance_ux", delta: "hello" },
    });
    await waitFor(() => expect(result.current.uxStream).toContain("hello"));
    expect(result.current.currentAct).toBe(3);
  });

  it("ignores events with node_id != accept-main", async () => {
    (fetchAcceptanceEvents as ReturnType<typeof vi.fn>).mockResolvedValue({ events: [] });
    let pushEvent: ((msg: Record<string, unknown>) => void) | null = null;
    (subscribeToChannel as ReturnType<typeof vi.fn>).mockImplementation(
      (_client, _channel, handler) => {
        pushEvent = handler;
        return { cleanup: () => {}, ready: Promise.resolve() };
      },
    );

    const { result } = renderHook(() => useAcceptanceData("rid-1", 1));
    await waitFor(() => expect(result.current.backfillReady).toBe(true));

    pushEvent!({
      type: "agent_thinking_delta",
      data: { node_id: "agent-1", phase: "consensus_r1", delta: "ignore-me" },
    });
    // give react time to potentially update
    await new Promise((r) => setTimeout(r, 50));
    expect(result.current.uxStream).toBe("");
    expect(result.current.codeStream).toBe("");
  });
});

describe("useAcceptanceData agent_thinking milestones", () => {
  beforeEach(() => vi.clearAllMocks());

  it("routes milestone messages into the matching act stream", async () => {
    (fetchAcceptanceEvents as ReturnType<typeof vi.fn>).mockResolvedValue({
      events: [
        {
          type: "agent_thinking",
          data: {
            node_id: "accept-main",
            phase: "acceptance_code",
            thinking_content: "代码静态检查：开始扫描依赖完整性...",
          },
        },
        {
          type: "agent_thinking",
          data: {
            node_id: "accept-main",
            phase: "acceptance_scoring",
            thinking_content: "进入合议评分",
          },
        },
      ],
    });

    const { result } = renderHook(() => useAcceptanceData("rid-1", 1));
    await waitFor(() => expect(result.current.backfillReady).toBe(true));
    expect(result.current.codeStream).toContain("代码静态检查");
    expect(result.current.scoringStream).toContain("进入合议评分");
    expect(result.current.currentAct).toBe(4);
  });

  it("ignores milestones with empty content", async () => {
    (fetchAcceptanceEvents as ReturnType<typeof vi.fn>).mockResolvedValue({
      events: [
        {
          type: "agent_thinking",
          data: {
            node_id: "accept-main",
            phase: "acceptance_code",
            thinking_content: "   ",
          },
        },
      ],
    });
    const { result } = renderHook(() => useAcceptanceData("rid-1", 1));
    await waitFor(() => expect(result.current.backfillReady).toBe(true));
    expect(result.current.codeStream).toBe("");
  });
});

describe("useAcceptanceData errors", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sets backfillReady=true and backfillError=true even when REST fails", async () => {
    (fetchAcceptanceEvents as ReturnType<typeof vi.fn>).mockRejectedValue(
      new Error("500")
    );
    const { result } = renderHook(() => useAcceptanceData("rid-1", 1));
    await waitFor(() => expect(result.current.backfillReady).toBe(true));
    expect(result.current.backfillError).toBe(true);
  });
});
