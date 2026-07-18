import { describe, expect, it } from "vitest";
import {
  milestoneFromEvent,
  phaseToText,
  seedMilestoneFromProgress,
  synthesizeBackfill,
} from "./milestones";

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

describe("phaseToText", () => {
  it("buckets all consensus_* variants to one text", () => {
    expect(phaseToText("consensus_r1")).toBe("团队圆桌共识中…");
    expect(phaseToText("consensus_r5_5")).toBe("团队圆桌共识中…");
    expect(phaseToText("consensus_plan_review")).toBe("团队圆桌共识中…");
  });
  it("buckets task_graph_* and planning to 规划", () => {
    expect(phaseToText("task_graph_built")).toBe("正在规划任务图…");
    expect(phaseToText("planning")).toBe("正在规划任务图…");
  });
  it("buckets acceptance_* and ecs_* by prefix", () => {
    expect(phaseToText("acceptance_ux")).toBe("自动验收中…");
    expect(phaseToText("ecs_started")).toBe("正在启动云端工作环境…");
  });
  it("maps terminal states and unknown/empty safely", () => {
    expect(phaseToText("completed")).toBe("已完成");
    expect(phaseToText("failed")).toBe("执行遇到问题");
    expect(phaseToText("")).toBe("AI 团队工作中…");
    expect(phaseToText("some_new_phase")).toBe("AI 团队工作中…");
  });
});

describe("seedMilestoneFromProgress", () => {
  it("prefers currentTask verbatim when present", () => {
    const m = seedMilestoneFromProgress(
      { currentPhase: "consensus_r5_5", currentTask: "共识完成,正在规划任务图…", updatedAt: null },
      1000,
    );
    expect(m).toMatchObject({ tone: "active", text: "共识完成,正在规划任务图…", at: 1000 });
  });
  it("falls back to phase bucket when currentTask is empty", () => {
    const m = seedMilestoneFromProgress({ currentPhase: "acceptance_code", currentTask: "" }, 1000);
    expect(m!.text).toBe("自动验收中…");
  });
  it("uses updatedAt as the timestamp when parseable", () => {
    const m = seedMilestoneFromProgress(
      { currentPhase: "executing", updatedAt: "2026-07-18T05:25:39.000Z" },
      1000,
    );
    expect(m!.at).toBe(Date.parse("2026-07-18T05:25:39.000Z"));
  });
  it("returns null when neither task nor phase yields text", () => {
    expect(seedMilestoneFromProgress(null)).toBeNull();
    expect(seedMilestoneFromProgress({ currentPhase: "", currentTask: "" })).toBeNull();
  });
  it("carries currentAgent when set, else null", () => {
    expect(seedMilestoneFromProgress({ currentPhase: "executing", currentAgent: "后端 Agent" })!.agentName)
      .toBe("后端 Agent");
    expect(seedMilestoneFromProgress({ currentPhase: "executing" })!.agentName).toBeNull();
  });
});

describe("synthesizeBackfill", () => {
  it("turns artifacts into done milestones carrying the file name for a chip", () => {
    const [m] = synthesizeBackfill(
      [{ file_name: "App.tsx", author_agent_name: "前端 Agent", created_at: "2026-07-18T01:00:00.000Z" }],
      [],
    );
    expect(m).toMatchObject({
      tone: "done",
      agentName: "前端 Agent",
      text: "产出了 App.tsx",
      fileName: "App.tsx",
    });
  });

  it("turns decision-tagged collabs into info milestones, truncated to 40 chars", () => {
    const longContent = "x".repeat(60);
    const [m] = synthesizeBackfill(
      [],
      [{ content: longContent, agentNo: "后端 Agent", tag: "decision", createdAt: "2026-07-18T01:00:00.000Z" }],
    );
    expect(m.tone).toBe("info");
    expect(m.agentName).toBe("后端 Agent");
    expect(m.text).toBe(`达成决策:${longContent.slice(0, 40)}`);
  });

  it("drops discussion and output tagged collabs", () => {
    const items = synthesizeBackfill(
      [],
      [
        { content: "闲聊", agentNo: "a", tag: "discussion", createdAt: "2026-07-18T01:00:00.000Z" },
        { content: "输出", agentNo: "b", tag: "output", createdAt: "2026-07-18T01:00:00.000Z" },
      ],
    );
    expect(items).toEqual([]);
  });

  it("merges artifacts and decisions sorted newest-first", () => {
    const items = synthesizeBackfill(
      [{ file_name: "old.ts", author_agent_name: "a", created_at: "2026-07-18T01:00:00.000Z" }],
      [{ content: "决策", agentNo: "b", tag: "decision", createdAt: "2026-07-18T02:00:00.000Z" }],
    );
    expect(items.map((i) => i.text)).toEqual(["达成决策:决策", "产出了 old.ts"]);
  });

  it("caps results at the given limit", () => {
    const artifacts = Array.from({ length: 30 }, (_, i) => ({
      file_name: `f${i}.ts`,
      author_agent_name: "a",
      created_at: new Date(2026, 6, 18, 0, 0, i).toISOString(),
    }));
    expect(synthesizeBackfill(artifacts, []).length).toBe(20);
    expect(synthesizeBackfill(artifacts, [], 5).length).toBe(5);
  });
});
