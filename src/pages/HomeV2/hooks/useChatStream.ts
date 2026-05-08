import { useCallback } from 'react';
import { chatStream } from '@/api/conversation';
import { useChatStreamStore } from '../store/chatStreamStore';
import { buildEventRouter } from '../store/eventRouter';

/**
 * 封装 chatStream API 调用，并通过 buildEventRouter 将 SSE 事件路由到 store。
 *
 * 使用方：在 send(content) 前确保 store.conversation.id 已通过
 * useChatStreamStore.getState().setConversationId(id) 设置。
 */
export function useChatStream() {
  const conversationId = useChatStreamStore(s => s.conversation.id);
  const status         = useChatStreamStore(s => s.conversation.status);

  const send = useCallback(async (content: string) => {
    const store = useChatStreamStore.getState();
    store.startSend(content);

    if (!conversationId) {
      store.markError('请先在 store 设置 conversation.id（create conversation 之后）');
      return;
    }

    try {
      await chatStream(conversationId, content, buildEventRouter());
    } catch (err) {
      store.markError(err instanceof Error ? err.message : String(err));
    }
  }, [conversationId]);

  return {
    send,
    status,
    isSending: status === 'sending' || status === 'streaming',
  };
}
