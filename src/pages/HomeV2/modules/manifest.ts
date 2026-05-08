import { Dialog } from "./dialog";
import { RequirementsModule } from "./requirements";
import { tabsDescriptor } from "./tabs";
import { couplingDescriptor } from "./coupling";
import type { ModuleDescriptor } from "./types";

// export const MODULES: ModuleDescriptor[] = [
//   Dialog,
//   RequirementsModule,
//   tabsDescriptor,
//   couplingDescriptor,
// ];
export const MODULES = [
  Dialog,
  RequirementsModule,
  tabsDescriptor,
  couplingDescriptor,
] as const;
