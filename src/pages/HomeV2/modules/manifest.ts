import { dialogDescriptor } from './dialog';
import { requirementsDescriptor } from './requirements';
import { tabsDescriptor } from './tabs';
import { couplingDescriptor } from './coupling';
import type { ModuleDescriptor } from './types';

export const MODULES: ModuleDescriptor[] = [
  dialogDescriptor,
  requirementsDescriptor,
  tabsDescriptor,
  couplingDescriptor,
];
