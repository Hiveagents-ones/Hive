import { useChatStreamStore } from '../../../store/chatStreamStore';
import type { TabDescriptor } from '../types';

// eslint-disable-next-line react-refresh/only-export-components
function FilesTab() {
  const deliverables = useChatStreamStore(s => s.blueprint.deliverables);
  return (
    <ul style={{ margin: 0, paddingLeft: 16 }}>
      {deliverables.map((d, i) => (
        <li key={i}>{d.name} ({d.format}) — {d.description}</li>
      ))}
    </ul>
  );
}

export const filesTab: TabDescriptor = {
  id: 'files',
  title: '文件',
  Component: FilesTab,
  visibleWhen: (s) => s.blueprint.ready && s.blueprint.deliverables.length > 0,
  order: 3,
};
