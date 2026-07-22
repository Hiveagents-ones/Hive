import { useCallback } from 'react';
import { chatStream } from '@/api/conversation';
import { useChatStreamStore } from './chatStreamStore';
import { buildEventRouter } from './eventRouter';

export type UseChatStreamProps = Record<string, never>;

/**
 * 封装 chatStream API 调用，并通过 buildEventRouter 将 SSE 事件路由到 store。
 *
 * 使用方：在 send(content) 前确保 store.conversation.id 已通过
 * useChatStreamStore.getState().setConversationId(id) 设置。
 */
export function useChatStream(_props: UseChatStreamProps = {} as UseChatStreamProps) {
  const status = useChatStreamStore(s => s.conversation.status);

  // Read conversation.id via getState() at call time (not via React state),
  // so a fresh setConversationId() done immediately before send() inside the
  // same tick is picked up. Otherwise the closure captures the stale id from
  // the previous render and the first send after createConversation always
  // markError's out before reaching chatStream.
  const send = useCallback(async (content: string, fileIds?: number[]) => {
    const store = useChatStreamStore.getState();
    store.startSend(content);

    const cid = store.conversation.id;
    if (!cid) {
      store.markError('请先在 store 设置 conversation.id（create conversation 之后）');
      return;
    }

    try {
      // 来源: src/api/conversation.ts:482-497 (chatStream 第 4 参 fileIds → file_ids)
      await chatStream(cid, content, buildEventRouter(), fileIds);
    } catch (err) {
      store.markError(err instanceof Error ? err.message : String(err));
    }
  }, []);

  return {
    send,
    status,
    isSending: status === 'sending' || status === 'streaming',
  };
}
