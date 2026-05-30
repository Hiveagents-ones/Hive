import { describe, it, expect, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import { useWorkSpaceData } from "./useWorkSpaceData";
import type {
  AgentTaskItem,
  RoundTableData,
} from "../RoundTableMeeting/useRoundTableData";

function task(
  id: number,
  innerRoundNumber: number,
  status: AgentTaskItem["status"],
  content: string,
): AgentTaskItem {
  return {
    id,
    agent: 1,
    agentNo: "FE1",
    taskUid: `FE1/${id}`,
    category: "feature",
    content,
    isChecked: status === "done",
    status,
    progress: status === "done" ? 100 : 0,
    durationMinutes: null,
    startedAt: null,
    completedAt: null,
    order: id,
    innerRoundNumber,
  };
}

const rtData: RoundTableData = {
  loading: false,
  error: null,
  round: {
    id: "rid-1",
    status: "running",
    roundNumber: 1,
    startedAt: null,
    completedAt: null,
    project: 1,
    progress: { currentPhase: "executing", currentInnerRound: 2 },
  },
  teamMembers: [],
  thinkings: [],
  collaborations: [],
  // Round 1 finished one task; the fix-round (round 2) re-opened a new one.
  taskItems: [
    task(1, 1, "done", "首轮任务·已完成"),
    task(2, 2, "waiting", "增量轮任务·待开始"),
  ],
  decisions: [],
  liveThinkings: [],
  liveCollabs: [],
  timelineCollabs: [],
  skillProposalReadyAt: null,
  topologyData: null,
  refresh: async () => {},
};

vi.mock("../RoundTableMeeting/useRoundTableData", () => ({
  useRoundTableData: () => rtData,
}));

describe("useWorkSpaceData / inner-round scoping", () => {
  it("scopes the board to the explicitly selected inner round", () => {
    // Round 1 → only the finished round-1 task is counted.
    const r1 = renderHook(() => useWorkSpaceData("rid-1", 1));
    expect(r1.result.current.board).toEqual({
      pending: 0,
      processing: 0,
      done: 1,
    });

    // Round 2 → only the waiting round-2 task is counted. Regression guard:
    // before the fix the hook ignored the selector and always showed the
    // latest round, so round-1's view was unreachable.
    const r2 = renderHook(() => useWorkSpaceData("rid-1", 2));
    expect(r2.result.current.board).toEqual({
      pending: 1,
      processing: 0,
      done: 0,
    });
  });

  it("defaults to the latest inner round when no selection is given", () => {
    // currentInnerRound = 2 → latest is round 2 (the waiting task).
    const r = renderHook(() => useWorkSpaceData("rid-1"));
    expect(r.result.current.board).toEqual({
      pending: 1,
      processing: 0,
      done: 0,
    });
  });
});
