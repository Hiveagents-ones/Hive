import { createContext, useContext } from "react";
import type {
  AgentTaskItem,
  ProjectDecision,
  RoundTableData,
  TimelineCollab,
} from "../../useRoundTableData";
import type { StageStatus } from "../StagePanel/StagePanel";

export interface RoundTableLayoutContextValue {
  data: RoundTableData;
  projectId: number | null;
  taskItemsList: {
    items: AgentTaskItem[];
    loading: boolean;
    error: string | null;
  };
  decisionsList: {
    items: ProjectDecision[];
    loading: boolean;
    error: string | null;
  };
  latestInnerRound: number;
  selectedInnerRound: number;
  setSelectedInnerRound: (n: number) => void;
  stageStatuses: StageStatus[];
  filteredTaskItems: AgentTaskItem[];
  /** ``data.timelineCollabs`` scoped to ``selectedInnerRound`` — drives the
   *  Manager whiteboard summary and the per-agent speech cards so switching
   *  rounds in the sidebar actually changes the meeting content. */
  filteredTimelineCollabs: TimelineCollab[];
  /** True when ``selectedInnerRound === latestInnerRound`` — used to gate
   *  transient SSE ``liveThinkings`` (which only belong to the live round)
   *  away from historical-round views. */
  isViewingLatestRound: boolean;
  currentPhase: string;
  roundId: string | null | undefined;
  drawerOpen: boolean;
  setDrawerOpenOverride: (v: boolean | null) => void;
  setPurchaseModalVisible: (v: boolean) => void;
}

const RoundTableLayoutContext =
  createContext<RoundTableLayoutContextValue | null>(null);

export const useRoundTableLayout = () => {
  const ctx = useContext(RoundTableLayoutContext);
  if (!ctx) {
    throw new Error(
      "useRoundTableLayout must be used within RoundTableLayout"
    );
  }
  return ctx;
};

export { RoundTableLayoutContext };
