import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MeetingBody } from "./RoundTableMeeting";
import { RoundTableLayoutContext } from "./components/RoundTableLayout/context";
import type { RoundTableLayoutContextValue } from "./components/RoundTableLayout/context";
import type {
  RoundTableData,
  TeamMember,
  TimelineCollab,
} from "./useRoundTableData";

// Manager pulls decisions/tasks via usePaginatedList and attaches infinite
// scroll sentinels — stub both so the body renders without network.
vi.mock("@/hooks/usePaginatedList", () => ({
  usePaginatedList: () => ({
    items: [],
    hasMore: false,
    loading: false,
    error: null,
    loadMore: vi.fn(),
  }),
}));
vi.mock("@/hooks/useInfiniteScroll", () => ({
  useInfiniteScroll: () => ({ current: null }),
}));

function collab(
  id: string,
  innerRoundNumber: number,
  content: string,
): TimelineCollab {
  return {
    id,
    phase: "consensus_r1",
    msgType: "consensus_round1",
    roundIndex: 1,
    senderAgentId: "FE1",
    senderRole: "前端",
    content,
    // Old timestamps keep the speaking bubble (TTL-gated) out of the way so
    // the assertion targets the persisted card body, not the live overlay.
    timestamp: "2026-05-30T10:00:00.000Z",
    innerRoundNumber,
  };
}

const member: TeamMember = {
  id: 1,
  role: "前端",
  status: "Working",
  progress: 0,
  progressTotal: 0,
  cost: "0",
  agent: { id: 1, agentNo: "FE1", name: "前端Agent" },
  persona: "react",
  isDeptManager: false,
  isQa: false,
};

const r1 = collab("c1", 1, "ROUND1_MARKER_前端发言");
const r2 = collab("c2", 2, "ROUND2_MARKER_前端发言");

function makeData(): RoundTableData {
  return {
    loading: false,
    error: null,
    round: null,
    teamMembers: [member],
    thinkings: [],
    collaborations: [],
    taskItems: [],
    decisions: [],
    liveThinkings: [],
    liveCollabs: [],
    // Full cross-round feed always carries BOTH rounds.
    timelineCollabs: [r1, r2],
    skillProposalReadyAt: null,
    topologyData: null,
    refresh: async () => {},
  };
}

function makeCtx(
  filtered: TimelineCollab[],
  isViewingLatestRound: boolean,
): RoundTableLayoutContextValue {
  return {
    data: makeData(),
    projectId: 1,
    taskItemsList: { items: [], loading: false, error: null },
    decisionsList: { items: [], loading: false, error: null },
    latestInnerRound: 2,
    selectedInnerRound: filtered[0]?.innerRoundNumber ?? 2,
    setSelectedInnerRound: vi.fn(),
    stageStatuses: ["pending", "pending", "pending", "pending", "pending"],
    filteredTaskItems: [],
    filteredTimelineCollabs: filtered,
    isViewingLatestRound,
    currentPhase: "consensus_r1",
    roundId: "rid-1",
    drawerOpen: false,
    setDrawerOpenOverride: vi.fn(),
    setPurchaseModalVisible: vi.fn(),
  };
}

function renderWith(ctx: RoundTableLayoutContextValue) {
  return render(
    <RoundTableLayoutContext.Provider value={ctx}>
      <MeetingBody />
    </RoundTableLayoutContext.Provider>,
  );
}

describe("RoundTableMeeting / round switching", () => {
  it("renders only the selected round's collab, not the full cross-round feed", () => {
    // selectedInnerRound = 2 → only the round-2 collab reaches the cards.
    renderWith(makeCtx([r2], true));
    expect(screen.getByText(/ROUND2_MARKER/)).toBeTruthy();
    // Regression guard: before the fix the panels received the unfiltered
    // ``data.timelineCollabs`` and round-1 content leaked into round-2 view.
    expect(screen.queryByText(/ROUND1_MARKER/)).toBeNull();
  });

  it("shows round-1 content when round 1 is selected", () => {
    renderWith(makeCtx([r1], false));
    expect(screen.getByText(/ROUND1_MARKER/)).toBeTruthy();
    expect(screen.queryByText(/ROUND2_MARKER/)).toBeNull();
  });
});
