import { useChatStreamStore } from '../../store/chatStreamStore';
import type { ModuleDescriptor } from '../types';

// eslint-disable-next-line react-refresh/only-export-components
function RequirementsModule() {
  const items = useChatStreamStore(s => s.requirements.items);
  const streamingId = useChatStreamStore(s => s.requirements.streamingId);
  const decisions = useChatStreamStore(s => s.requirements.decisions);
  return (
    <pre style={{ margin: 0, fontSize: 12, whiteSpace: 'pre-wrap' }}>
      {JSON.stringify({ count: items.length, streamingId, items, decisions }, null, 2)}
    </pre>
  );
}

export const requirementsDescriptor: ModuleDescriptor = {
  id: 'requirements',
  title: '需求',
  Component: RequirementsModule,
  visibleWhen: (s) => s.requirements.items.length > 0,
  defaultColumn: 'left',
  defaultOrder: 2,
  defaultHeightWeight: 40,
};
