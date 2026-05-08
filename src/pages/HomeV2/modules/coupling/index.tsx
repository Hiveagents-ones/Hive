import { useChatStreamStore } from '../../store/chatStreamStore';
import type { ModuleDescriptor } from '../types';

// eslint-disable-next-line react-refresh/only-export-components
function CouplingModule() {
  const c = useChatStreamStore(s => s.coupling);
  return (
    <pre style={{ margin: 0, fontSize: 12, whiteSpace: 'pre-wrap' }}>
      {JSON.stringify(c, null, 2)}
    </pre>
  );
}

export const couplingDescriptor: ModuleDescriptor = {
  id: 'coupling',
  title: '复杂度',
  Component: CouplingModule,
  visibleWhen: (s) => s.coupling.ready,
  defaultColumn: 'right',
  defaultOrder: 2,
  defaultHeightWeight: 30,
};
