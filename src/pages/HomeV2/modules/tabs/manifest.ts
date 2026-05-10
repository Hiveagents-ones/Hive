import { previewTab } from './tabs/preview';
import { teamTab } from './tabs/team';
import { filesTab } from './tabs/files';
import type { TabDescriptor } from './types';

export const TABS: TabDescriptor[] = [previewTab, teamTab, filesTab];
