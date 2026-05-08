import { useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import { Avatar } from '@/components/Avatar';
import { useChatStreamStore } from '../../store/chatStreamStore';
import { InputBox } from './InputBox';

export function DialogActiveState() {
  const messages = useChatStreamStore(s => s.dialog.messages);
  const streaming = useChatStreamStore(s => s.dialog.streamingContent);
  const status = useChatStreamStore(s => s.conversation.status);
  const isStreaming = status === 'streaming' || status === 'sending';
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 自动滚动到底部
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, streaming]);

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        gap: 12,
        padding: 12,
        boxSizing: 'border-box',
      }}>
      <div
        className="requirements-layout-v2__messages"
        style={{ flex: 1, overflowY: 'auto', padding: '8px 0' }}>
        {messages.map(m => (
          <div
            key={m.id}
            className={`requirements-layout-v2__message-wrapper requirements-layout-v2__message-wrapper--${m.role === 'user' ? 'user' : 'assistant'}`}>
            {m.role === 'assistant' && (
              <Avatar fallback="AI" className="requirements-layout-v2__message-avatar" />
            )}
            <div
              className={`requirements-layout-v2__message requirements-layout-v2__message--${m.role === 'user' ? 'user' : 'assistant'}`}>
              <ReactMarkdown>{m.content}</ReactMarkdown>
            </div>
          </div>
        ))}

        {/* 流式 token 显示为最后一条 assistant 气泡 */}
        {streaming && (
          <div className="requirements-layout-v2__message-wrapper requirements-layout-v2__message-wrapper--assistant">
            <Avatar fallback="AI" className="requirements-layout-v2__message-avatar" />
            <div className="requirements-layout-v2__message requirements-layout-v2__message--assistant">
              <ReactMarkdown>{streaming}</ReactMarkdown>
            </div>
          </div>
        )}

        {/* typing indicator: 正在 sending 但 streaming 还没开始（首 token 之前） */}
        {isStreaming && !streaming && (
          <div className="requirements-layout__typing-wrapper">
            <Avatar fallback="AI" className="requirements-layout-v2__message-avatar" />
            <div className="requirements-layout__typing-indicator">
              <div className="requirements-layout__typing-dots">
                <span className="requirements-layout__typing-dot" />
                <span className="requirements-layout__typing-dot" />
                <span className="requirements-layout__typing-dot" />
              </div>
              <span className="requirements-layout__typing-label">正在思考…</span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>
      <InputBox />
    </div>
  );
}
