import { useCallback } from 'react';
import { chatStream } from '@/api/conversation';
import { useChatStreamStore } from '../store/chatStreamStore';
import { buildEventRouter } from '../store/eventRouter';

/**
 * Props for useChatStream.
 *
 * - `currentProjectId`: 当前会话已绑定的项目 id（null = 首次会话,即将由后端
 *   创建项目并扣费,需触发余额预检）。
 * - `openPricingModal`: 预检失败时回调（用来打开计费/订阅弹窗）。
 */
export type UseChatStreamProps = {
  currentProjectId?: number | null;
  openPricingModal?: () => void;
};

/**
 * 封装 chatStream API 调用，并通过 buildEventRouter 将 SSE 事件路由到 store。
 *
 * 使用方：在 send(content) 前确保 store.conversation.id 已通过
 * useChatStreamStore.getState().setConversationId(id) 设置。
 */
export function useChatStream(props: UseChatStreamProps = {}) {
  const { currentProjectId = null, openPricingModal } = props;
  const status = useChatStreamStore(s => s.conversation.status);

  // Read conversation.id via getState() at call time (not via React state),
  // so a fresh setConversationId() done immediately before send() inside the
  // same tick is picked up. Otherwise the closure captures the stale id from
  // the previous render and the first send after createConversation always
  // markError's out before reaching chatStream.
  const send = useCallback(async (content: string) => {
    const store = useChatStreamStore.getState();
    store.startSend(content);

    const cid = store.conversation.id;
    if (!cid) {
      store.markError('请先在 store 设置 conversation.id（create conversation 之后）');
      return;
    }

    try {
      await chatStream(
        cid,
        content,
        buildEventRouter(),
        undefined,
        undefined,
        {
          currentProjectId,
          onInsufficientBalance: () => {
            if (openPricingModal) {
              openPricingModal();
            } else {
              // 调用方未提供 PricingModal 处理 — 仅在控制台告警，
              // 后端 chat_stream view 的守卫层仍会拦截。
              console.warn(
                '[useChatStream] insufficient balance but openPricingModal is not wired',
              );
            }
          },
        },
      );
    } catch (err) {
      store.markError(err instanceof Error ? err.message : String(err));
    }
  }, [currentProjectId, openPricingModal]);

  return {
    send,
    status,
    isSending: status === 'sending' || status === 'streaming',
  };
}
