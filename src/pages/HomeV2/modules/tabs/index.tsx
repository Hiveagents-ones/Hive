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
    <div className="tabs-module">
      <div className="tab-bar" style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
        {visibleTabs.map(t => {
          const active = t.id === activeId;
          return (
            <button
              key={t.id}
              onClick={() => setActiveId(t.id)}
              style={{
                padding: '6px 14px',
                background: active
                  ? 'var(--color-brand-primary, #14c9c9)'
                  : 'var(--color-bg-card, transparent)',
                border: '1px solid ' + (active
                  ? 'var(--color-brand-primary, #14c9c9)'
                  : 'var(--color-border-default, rgba(0,0,0,0.12))'),
                borderRadius: 6,
                color: active
                  ? 'var(--color-text-inverse, #ffffff)'
                  : 'var(--color-text-body, inherit)',
                fontWeight: active ? 600 : 400,
                cursor: 'pointer',
                transition: 'all .15s ease',
              }}>
              {t.title}
            </button>
          );
        })}
      </div>
      <div className="tab-content">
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
