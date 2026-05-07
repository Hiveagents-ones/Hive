import { InputBox } from './InputBox';

export function DialogEmptyState() {
  return (
    <div style={{
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      width: '100%',
      height: '100%',
      gap: 24,
      padding: 24,
    }}>
      <h1 style={{ fontSize: 32, margin: 0, fontWeight: 300 }}>想做什么？</h1>
      <p style={{ opacity: 0.6, margin: 0 }}>描述你的产品需求，让 AI 帮你拆解</p>
      <div style={{ width: '100%', maxWidth: 640 }}>
        <InputBox />
      </div>
    </div>
  );
}
