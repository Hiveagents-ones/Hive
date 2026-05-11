import { useEffect, useMemo, useState } from 'react';
import { useChatStreamStore } from '../../store/chatStreamStore';
import type { ModuleDescriptor } from '../types';
import { TABS } from './manifest';

// eslint-disable-next-line react-refresh/only-export-components
function TabsModule() {
  const state = useChatStreamStore();
  const visibleTabs = useMemo(
    () => TABS.filter(t => t.visibleWhen(state)).sort((a, b) => a.order - b.order),
    [state],
  );
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!visibleTabs.some(t => t.id === activeId)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveId(visibleTabs[0]?.id ?? null);
    }
  }, [visibleTabs, activeId]);

  if (visibleTabs.length === 0) return null;
  const ActiveContent = visibleTabs.find(t => t.id === activeId)?.Component;

  return (
    <div
      className="tabs-module"
      style={{ display: 'flex', flexDirection: 'column', height: '100%' }}
    >
      <div
        className="tab-bar"
        style={{
          display: 'flex',
          gap: 4,
          marginBottom: 12,
          borderBottom: '1px solid var(--color-border-divider)',
          flexShrink: 0,
        }}
      >
        {visibleTabs.map((t) => {
          const active = t.id === activeId;
          return (
            <button
              key={t.id}
              onClick={() => setActiveId(t.id)}
              style={{
                padding: '8px 16px',
                background: 'transparent',
                border: 'none',
                borderBottom: active
                  ? '2px solid var(--color-brand-primary)'
                  : '2px solid transparent',
                marginBottom: '-1px',
                color: active
                  ? 'var(--color-brand-primary)'
                  : 'var(--color-text-secondary)',
                fontWeight: active ? 600 : 400,
                cursor: 'pointer',
                transition: 'color 120ms ease, border-color 120ms ease',
              }}
            >
              {t.title}
            </button>
          );
        })}
      </div>
      <div className="tab-content" style={{ flex: 1, minHeight: 0, overflow: 'auto' }}>
        {ActiveContent && <ActiveContent />}
      </div>
    </div>
  );
}

export const tabsDescriptor: ModuleDescriptor = {
  id: 'tabs',
  title: '预览 / 团队 / 文件',
  Component: TabsModule,
  visibleWhen: (s) => TABS.some(t => t.visibleWhen(s)),
  defaultColumn: 'right',
  defaultOrder: 1,
  defaultHeightWeight: 70,
};
