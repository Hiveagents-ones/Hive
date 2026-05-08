import TeamTab from "./TeamTab";
import type { TabDescriptor } from "../types";

export const teamTab: TabDescriptor = {
  id: "team",
  title: "团队",
  Component: TeamTab,
  visibleWhen: () => false,
  order: 2,
};
