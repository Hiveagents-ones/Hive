import { useChatStreamStore } from '../../store/chatStreamStore';
import type { ModuleDescriptor } from '../types';
import { DialogEmptyState } from './DialogEmptyState';
import { DialogActiveState } from './DialogActiveState';

// eslint-disable-next-line react-refresh/only-export-components
function DialogModule() {
  const conversationId = useChatStreamStore(s => s.conversation.id);
  const messageCount = useChatStreamStore(s => s.dialog.messages.length);
  const streaming = useChatStreamStore(s => s.dialog.streamingContent);

  const isEmpty = !conversationId && messageCount === 0 && !streaming;
  return isEmpty ? <DialogEmptyState /> : <DialogActiveState />;
}

export const dialogDescriptor: ModuleDescriptor = {
  id: 'dialog',
  title: '对话',
  Component: DialogModule,
  visibleWhen: () => true,
  defaultColumn: 'left',
  defaultOrder: 1,
  defaultHeightWeight: 60,
};
