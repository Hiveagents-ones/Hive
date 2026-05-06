import type { TabDescriptor } from '../types';

// eslint-disable-next-line react-refresh/only-export-components
function TeamTab() {
  return <div>团队 tab 占位（本期不可见）</div>;
}

export const teamTab: TabDescriptor = {
  id: 'team',
  title: '团队',
  Component: TeamTab,
  visibleWhen: () => false,
  order: 2,
};
