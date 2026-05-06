import { useState } from 'react';
import { useChatStreamStore } from '../../store/chatStreamStore';
import { useChatStream } from '../../hooks/useChatStream';
import * as conversationApi from '@/api/conversation';

export function InputBox() {
  const inputValue = useChatStreamStore(s => s.dialog.inputValue);
  const setInput   = useChatStreamStore(s => s.setInputValue);
  const setConvId  = useChatStreamStore(s => s.setConversationId);
  const conversationId = useChatStreamStore(s => s.conversation.id);
  const { send, isSending } = useChatStream();
  const [busy, setBusy] = useState(false);

  const handleSend = async () => {
    const content = inputValue.trim();
    if (!content || busy) return;
    setBusy(true);
    try {
      let id = conversationId;
      if (!id) {
        // 来源: src/api/conversation.ts:69-78，ConversationCreate.title 可选
        const conv = await conversationApi.createConversation({
          title: content.slice(0, 50),
        });
        id = conv.id;
        setConvId(id);
      }
      setInput('');
      await send(content);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', gap: 8 }}>
      <textarea
        value={inputValue}
        onChange={(e) => setInput(e.target.value)}
        placeholder="想做什么？"
        rows={3}
        style={{
          flex: 1,
          padding: 8,
          borderRadius: 8,
          background: 'rgba(255,255,255,0.04)',
          border: '1px solid rgba(255,255,255,0.1)',
          color: 'inherit',
          resize: 'none',
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            handleSend();
          }
        }}
      />
      <button
        onClick={handleSend}
        disabled={busy || isSending || !inputValue.trim()}
        style={{
          padding: '0 16px',
          background: 'var(--color-accent, #5b8def)',
          border: 'none',
          borderRadius: 8,
          color: 'white',
          cursor: 'pointer',
          opacity: (busy || isSending || !inputValue.trim()) ? 0.5 : 1,
        }}>
        Send
      </button>
    </div>
  );
}
