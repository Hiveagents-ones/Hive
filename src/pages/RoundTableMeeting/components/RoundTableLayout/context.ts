import { createContext, useContext } from "react";
import type {
  AgentTaskItem,
  ProjectDecision,
  RoundTableData,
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
