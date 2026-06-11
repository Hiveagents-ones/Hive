import { describe, it, expect } from "vitest";
import {
  computeRoundNavTarget,
  isTransientPhase,
} from "./roundPhaseNav";

describe("computeRoundNavTarget", () => {
  it("consensus phases stay put (no forced nav)", () => {
    expect(computeRoundNavTarget("consensus_r1", false)).toBe(null);
    expect(computeRoundNavTarget("consensus_r5_5", false)).toBe(null);
  });

  it("execution phases go to 办公室 when no skill approval pending", () => {
    expect(computeRoundNavTarget("executing", false)).toBe("office");
    expect(computeRoundNavTarget("working", false)).toBe("office");
    expect(computeRoundNavTarget("merging", false)).toBe("office");
    expect(computeRoundNavTarget("self_test", false)).toBe("office");
  });

  it("execution waits in 会议室 while a skill approval is pending", () => {
    // 「有申请则等待」 — return null so the user stays to sign off.
    expect(computeRoundNavTarget("executing", true)).toBe(null);
    expect(computeRoundNavTarget("merging", true)).toBe(null);
  });

  it("acceptance phases return to 会议室", () => {
    expect(computeRoundNavTarget("accepting", false)).toBe("meeting");
    expect(computeRoundNavTarget("acceptance_prep", false)).toBe("meeting");
    expect(computeRoundNavTarget("acceptance_scoring", true)).toBe("meeting");
  });

  it("transient activity tags are ignored (keep previous target)", () => {
    expect(computeRoundNavTarget("cli_activity", false)).toBe("ignore");
    expect(computeRoundNavTarget("usage_update", false)).toBe("ignore");
    expect(computeRoundNavTarget("", false)).toBe("ignore");
    expect(computeRoundNavTarget("some_unknown_phase", false)).toBe("ignore");
  });

  it("init / terminal phases do not force navigation", () => {
    expect(computeRoundNavTarget("init", false)).toBe(null);
    expect(computeRoundNavTarget("queued", false)).toBe(null);
    // planning(规划任务图)有时在排队期就出现 — 不应提前弹去办公室
    expect(computeRoundNavTarget("planning", false)).toBe(null);
    expect(computeRoundNavTarget("completed", false)).toBe(null);
    expect(computeRoundNavTarget("failed", false)).toBe(null);
  });

  it("is case-insensitive", () => {
    expect(computeRoundNavTarget("EXECUTING", false)).toBe("office");
    expect(computeRoundNavTarget("Acceptance_Scoring", false)).toBe("meeting");
  });
});

describe("isTransientPhase", () => {
  it("flags cli_activity / usage_update only", () => {
    expect(isTransientPhase("cli_activity")).toBe(true);
    expect(isTransientPhase("usage_update")).toBe(true);
    expect(isTransientPhase("executing")).toBe(false);
    expect(isTransientPhase("acceptance_scoring")).toBe(false);
    expect(isTransientPhase("")).toBe(false);
    expect(isTransientPhase(null)).toBe(false);
  });
});
