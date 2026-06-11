import TeamTab from "./TeamTab";
import type { TabDescriptor } from "../types";

export const teamTab: TabDescriptor = {
  id: "team",
  title: "团队",
  Component: TeamTab,
  visibleWhen: (s) =>
    s.teamEstimate.isEstimating ||
    s.teamEstimate.roles.length > 0 ||
    !!s.teamEstimate.error,
  order: 2,
};
