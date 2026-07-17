import { describe, expect, it } from "vitest";
import { milestoneFromEvent } from "./milestones";

describe("milestoneFromEvent", () => {
  it("agent_completed becomes a done milestone with agent name", () => {
    const m = milestoneFromEvent("agent_completed", { agent_name: "后端 Agent" }, 1000);
    expect(m).toMatchObject({ tone: "done", agentName: "后端 Agent", at: 1000 });
    expect(m!.text).toContain("完成");
  });
  it("agent_started becomes an active milestone", () => {
    const m = milestoneFromEvent("agent_started", { agent_name: "前端 Agent" }, 1000);
    expect(m!.tone).toBe("active");
  });
  it("heartbeat is filtered out", () => {
    expect(milestoneFromEvent("heartbeat", {}, 1000)).toBeNull();
  });
  it("agent_thinking_delta is filtered out", () => {
    expect(milestoneFromEvent("agent_thinking_delta", {}, 1000)).toBeNull();
  });
  it("round_completed becomes info milestone", () => {
    const m = milestoneFromEvent("round_completed", {}, 1000);
    expect(m).toMatchObject({ tone: "info", agentName: null });
  });
});
