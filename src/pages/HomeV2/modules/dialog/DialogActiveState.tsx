import { useChatStreamStore } from '../../store/chatStreamStore';
import { InputBox } from './InputBox';

export function DialogActiveState() {
  const messages = useChatStreamStore(s => s.dialog.messages);
  const streaming = useChatStreamStore(s => s.dialog.streamingContent);

  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      width: '100%',
      height: '100%',
      gap: 12,
    }}>
      <div style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 8 }}>
        {messages.map(m => (
          <div key={m.id} style={{
            padding: '8px 12px',
            borderRadius: 8,
            background: m.role === 'user' ? 'rgba(91,141,239,0.2)' : 'rgba(255,255,255,0.04)',
            alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
            maxWidth: '85%',
          }}>
            {m.content}
          </div>
        ))}
        {streaming && (
          <div style={{
            padding: '8px 12px',
            borderRadius: 8,
            background: 'rgba(255,255,255,0.04)',
            alignSelf: 'flex-start',
            maxWidth: '85%',
          }}>
            {streaming}<span style={{ opacity: 0.5 }}>▍</span>
          </div>
        )}
      </div>
      <InputBox />
    </div>
  );
}
