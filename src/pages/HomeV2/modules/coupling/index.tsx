import CouplingModule from "./CouplingModule";
import type { ModuleDescriptor } from "../types";

export const couplingDescriptor: ModuleDescriptor = {
  id: "coupling",
  title: "复杂度",
  Component: CouplingModule,
  visibleWhen: (s) => s.coupling.ready,
  defaultColumn: "right",
  defaultOrder: 2,
  defaultHeightWeight: 30,
};
