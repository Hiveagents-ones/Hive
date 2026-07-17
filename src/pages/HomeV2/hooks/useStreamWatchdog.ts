import { useEffect } from 'react';
import * as conversationApi from '@/api/conversation';
import { useChatStreamStore } from '@/features/chat/chatStreamStore';

/**
 * Chat-stream stall watchdog.
 *
 * The chat reply / requirements / design events arrive ONLY via Centrifugo
 * push. If the subscription silently dies mid-stream (transient reconnect,
 * background-tab freeze, missed recovery window) the store stays in
 * 'sending'/'streaming' forever and the UI looks stuck — even though the
 * reply is already persisted server-side (the "connection looks fine but
 * events stop applying" failure, see 04d0ca7).
 *
 * This hook is the pull-based fallback: while a stream is in flight, if the
 * store has had NO state change for STALL_MS, re-fetch the conversation from
 * REST. When the backend has already persisted a reply for every user
 * message, hydrate the store from it (which also resets status and unlocks
 * the input). A visibilitychange→visible event triggers an immediate check
 * so users returning to a frozen tab recover without waiting a full tick.
 */

const POLL_MS = 30_000;
const STALL_MS = 45_000;

function isInFlight(status: string): boolean {
  return status === 'sending' || status === 'streaming';
}

export function useStreamWatchdog(): void {
  useEffect(() => {
    let lastActivity = Date.now();
    let checking = false;

    // Any store change counts as stream activity and resets the stall timer.
    const unsubscribe = useChatStreamStore.subscribe(() => {
      lastActivity = Date.now();
    });

    const check = async () => {
      if (checking || document.hidden) return;
      const s = useChatStreamStore.getState();
      const cid = s.conversation.id;
      if (!cid || !isInFlight(s.conversation.status)) return;
      if (Date.now() - lastActivity < STALL_MS) return;

      checking = true;
      try {
        const conv = await conversationApi.getConversation(cid);
        const msgs = (conv.messages ?? []) as Array<{ type?: string }>;
        const dbAssistant = msgs.filter((m) => m.type === 'assistant').length;
        const dbUser = msgs.filter((m) => m.type === 'user').length;

        // Re-check after the await: the stream may have resumed meanwhile.
        const now = useChatStreamStore.getState();
        const stillStalled =
          now.conversation.id === cid &&
          isInFlight(now.conversation.status) &&
          Date.now() - lastActivity >= STALL_MS;

        // Only hydrate once the backend has persisted a reply for every user
        // message — i.e. the in-flight exchange completed server-side but the
        // completion events never reached us.
        if (stillStalled && dbUser > 0 && dbAssistant >= dbUser) {
          console.warn(
            '[StreamWatchdog] stream stalled but reply persisted server-side; rehydrating conversation',
            cid,
          );
          useChatStreamStore.getState().hydrateFromConversation(conv);
        }
      } catch {
        // Network hiccup — next tick retries.
      } finally {
        checking = false;
      }
    };

    const timer = window.setInterval(check, POLL_MS);
    const onVisible = () => {
      if (!document.hidden) void check();
    };
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
      unsubscribe();
    };
  }, []);
}
