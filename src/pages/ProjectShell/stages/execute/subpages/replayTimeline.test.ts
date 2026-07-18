import { describe, expect, it } from "vitest";
import { buildTimeline, playheadIndex } from "./replayTimeline";
import type { CollabMessage } from "@/api/collab";

function msg(overrides: Partial<CollabMessage>): CollabMessage {
  return {
    id: 1,
    content: "讨论内容",
    tag: "discussion",
    agentNo: "backend-1",
    innerRoundNumber: 1,
    createdAt: "2026-07-18T10:00:00Z",
    ...overrides,
  };
}

describe("buildTimeline", () => {
  it("returns empty timeline for no messages", () => {
    const timeline = buildTimeline([]);
    expect(timeline.rounds).toEqual([]);
    expect(timeline.startMs).toBe(0);
    expect(timeline.endMs).toBe(0);
  });

  it("groups messages by innerRoundNumber ascending, sorted by createdAt within round", () => {
    const msgs = [
      msg({ id: 3, innerRoundNumber: 2, createdAt: "2026-07-18T10:02:00Z" }),
      msg({ id: 1, innerRoundNumber: 1, createdAt: "2026-07-18T10:00:00Z" }),
      msg({ id: 2, innerRoundNumber: 1, createdAt: "2026-07-18T10:01:00Z" }),
    ];

    const timeline = buildTimeline(msgs);

    expect(timeline.rounds).toHaveLength(2);
    expect(timeline.rounds[0].round).toBe(1);
    expect(timeline.rounds[0].title).toBe("第 1 轮");
    expect(timeline.rounds[0].items.map((m) => m.id)).toEqual([1, 2]);
    expect(timeline.rounds[1].round).toBe(2);
    expect(timeline.rounds[1].items.map((m) => m.id)).toEqual([3]);
    expect(timeline.startMs).toBe(Date.parse("2026-07-18T10:00:00Z"));
    expect(timeline.endMs).toBe(Date.parse("2026-07-18T10:02:00Z"));
  });

  it("keeps given tags as-is when tags are mixed", () => {
    const msgs = [
      msg({ id: 1, tag: "output", createdAt: "2026-07-18T10:00:00Z" }),
      msg({ id: 2, tag: "decision", content: "我们决定采用方案A", createdAt: "2026-07-18T10:01:00Z" }),
      msg({ id: 3, tag: "discussion", content: "普通讨论", createdAt: "2026-07-18T10:02:00Z" }),
    ];

    const timeline = buildTimeline(msgs);
    const items = timeline.rounds[0].items;
    expect(items.find((m) => m.id === 1)?.tag).toBe("output");
    expect(items.find((m) => m.id === 2)?.tag).toBe("decision");
    expect(items.find((m) => m.id === 3)?.tag).toBe("discussion");
  });

  it("applies decision heuristic when all messages are legacy discussion-tagged", () => {
    const msgs = [
      msg({ id: 1, tag: "discussion", content: "我们决定采用方案A", createdAt: "2026-07-18T10:00:00Z" }),
      msg({ id: 2, tag: "discussion", content: "锁定接口签名", createdAt: "2026-07-18T10:01:00Z" }),
      msg({ id: 3, tag: "discussion", content: "普通讨论内容", createdAt: "2026-07-18T10:02:00Z" }),
    ];

    const timeline = buildTimeline(msgs);
    const items = timeline.rounds[0].items;
    expect(items.find((m) => m.id === 1)?.tag).toBe("decision");
    expect(items.find((m) => m.id === 2)?.tag).toBe("decision");
    expect(items.find((m) => m.id === 3)?.tag).toBe("discussion");
  });
});

describe("buildTimeline phase grouping", () => {
  it("groups by phase in first-appearance order with mapped topics when any message has a phase", () => {
    const msgs = [
      msg({ id: 1, innerRoundNumber: 1, phase: "consensus_r1", createdAt: "2026-07-18T10:00:00Z" }),
      msg({ id: 2, innerRoundNumber: 1, phase: "consensus_r1", createdAt: "2026-07-18T10:00:01Z" }),
      msg({ id: 3, innerRoundNumber: 2, phase: "consensus_r4", createdAt: "2026-07-18T10:00:02Z" }),
      msg({ id: 4, innerRoundNumber: 3, phase: "planning", createdAt: "2026-07-18T10:00:03Z" }),
    ];

    const timeline = buildTimeline(msgs);

    expect(timeline.rounds).toHaveLength(3);
    expect(timeline.rounds[0].title).toBe("第 1 轮 · 发起讨论");
    expect(timeline.rounds[0].items.map((m) => m.id)).toEqual([1, 2]);
    expect(timeline.rounds[1].title).toBe("第 2 轮 · 任务规划");
    expect(timeline.rounds[2].title).toBe("第 3 轮 · 任务图规划");
  });

  it("keeps legacy innerRoundNumber grouping and titles when every message has an empty phase", () => {
    const msgs = [
      msg({ id: 1, innerRoundNumber: 2, phase: "", createdAt: "2026-07-18T10:00:00Z" }),
      msg({ id: 2, innerRoundNumber: 1, phase: "", createdAt: "2026-07-18T10:00:01Z" }),
    ];

    const timeline = buildTimeline(msgs);

    expect(timeline.rounds).toHaveLength(2);
    expect(timeline.rounds[0].round).toBe(1);
    expect(timeline.rounds[0].title).toBe("第 1 轮");
    expect(timeline.rounds[1].title).toBe("第 2 轮");
  });
});

describe("playheadIndex", () => {
  const msgs = [
    msg({ id: 1, createdAt: "2026-07-18T10:00:00Z" }),
    msg({ id: 2, createdAt: "2026-07-18T10:00:10Z" }),
    msg({ id: 3, createdAt: "2026-07-18T10:00:20Z" }),
  ];

  it("returns 0 for empty message list", () => {
    expect(playheadIndex(0, [])).toBe(0);
  });

  it("returns 0 for negative offset", () => {
    expect(playheadIndex(-100, msgs)).toBe(0);
  });

  it("returns 1 when offset is exactly at the first message", () => {
    expect(playheadIndex(0, msgs)).toBe(1);
  });

  it("returns count of messages at or before the offset", () => {
    expect(playheadIndex(10_000, msgs)).toBe(2);
  });

  it("returns full length when offset exceeds the last message", () => {
    expect(playheadIndex(999_999, msgs)).toBe(3);
  });
});
