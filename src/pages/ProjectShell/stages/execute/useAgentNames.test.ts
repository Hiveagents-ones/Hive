import { describe, expect, it, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";

vi.mock("@/api/project", () => ({
  getProjectTeam: vi.fn(),
}));

import { useAgentNames, resolveAgentName } from "./useAgentNames";
import { getProjectTeam } from "@/api/project";

function member(agentNo: string, name: string) {
  return {
    id: 1,
    agent: { id: 1, name, agentNo, duty: "", costPerMin: 0, description: "" },
    role: "",
    status: "Working",
    timeSpent: "0",
    cost: 0,
    progress: 0,
    progressTotal: 100,
    joinedAt: "2026-07-18T00:00:00.000Z",
  } as never;
}

describe("useAgentNames", () => {
  beforeEach(() => {
    vi.mocked(getProjectTeam).mockReset();
  });

  it("builds a lowercase agentNo -> display name map from the project team", async () => {
    vi.mocked(getProjectTeam).mockResolvedValueOnce([member("Agent-10-1-A9F9B6", "李四")]);

    const { result } = renderHook(() => useAgentNames("7"));

    await waitFor(() => expect(getProjectTeam).toHaveBeenCalledWith(7));
    await waitFor(() => expect(result.current).toEqual({ "agent-10-1-a9f9b6": "李四" }));
  });

  it("returns an empty map when getProjectTeam rejects, without throwing", async () => {
    vi.mocked(getProjectTeam).mockRejectedValueOnce(new Error("network error"));

    const { result } = renderHook(() => useAgentNames("7"));

    await waitFor(() => expect(getProjectTeam).toHaveBeenCalled());
    await waitFor(() => expect(result.current).toEqual({}));
  });

  it("returns an empty map for a non-numeric projectId without calling the API", () => {
    renderHook(() => useAgentNames("not-a-number"));
    expect(getProjectTeam).not.toHaveBeenCalled();
  });
});

describe("resolveAgentName", () => {
  const map = { "agent-10-1-a9f9b6": "李四" };

  it("resolves an exact case-insensitive match", () => {
    expect(resolveAgentName(map, "Agent-10-1-A9F9B6")).toBe("李四");
  });

  it("resolves a truncated agentNo via prefix match", () => {
    expect(resolveAgentName(map, "agent-10-1")).toBe("李四");
  });

  it("resolves a historical runtime suffix to the current slot name", () => {
    expect(resolveAgentName(map, "agent-10-1-b5b87f")).toBe("李四");
  });

  it("special-cases manager/aa/orchestrator to AA 主持人", () => {
    expect(resolveAgentName(map, "manager")).toBe("AA 主持人");
    expect(resolveAgentName(map, "Manager")).toBe("AA 主持人");
    expect(resolveAgentName(map, "AA")).toBe("AA 主持人");
    expect(resolveAgentName(map, "aa")).toBe("AA 主持人");
    expect(resolveAgentName(map, "orchestrator")).toBe("AA 主持人");
  });

  it("does not prefix-match across a segment boundary", () => {
    const wide = { "agent-10-11-abcdef": "王五", ...map };
    expect(resolveAgentName(wide, "agent-10-1")).toBe("李四");
    expect(resolveAgentName(wide, "agent-10-11")).toBe("王五");
  });

  it("de-hashes an unresolved runtime id instead of showing it raw", () => {
    expect(resolveAgentName(map, "agent-12-3-b7c8d9")).toBe("Agent 12-3");
    expect(resolveAgentName(map, "agent-7-2")).toBe("Agent 7-2");
  });

  it("returns non-runtime-id strings (already display names) unchanged", () => {
    expect(resolveAgentName(map, "前端 Agent")).toBe("前端 Agent");
    expect(resolveAgentName(map, "unknown-role")).toBe("unknown-role");
  });

  it("falls back to the original agentNo for an empty input", () => {
    expect(resolveAgentName(map, "")).toBe("");
  });
});
