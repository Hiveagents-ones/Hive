import { useChatStreamStore } from '../../../store/chatStreamStore';
import type { TabDescriptor } from '../types';

// eslint-disable-next-line react-refresh/only-export-components
function PreviewTab() {
  const sid = useChatStreamStore(s => s.design.sessionId);
  const phase = useChatStreamStore(s => s.design.phase);
  return <div>预览 tab 占位 — session={sid ?? 'none'}, phase={phase}</div>;
}

export const previewTab: TabDescriptor = {
  id: 'preview',
  title: '预览',
  Component: PreviewTab,
  visibleWhen: (s) => !!s.design.sessionId,
  order: 1,
};
