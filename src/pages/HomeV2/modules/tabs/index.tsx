import { useEffect, useMemo, useRef, useState } from "react";
import {
  TeamOutlined,
  LayoutOutlined,
  FolderOutlined,
} from "@ant-design/icons";
import { useChatStreamStore } from "@/features/chat/chatStreamStore";
import type { ModuleDescriptor } from "../types";
import styles from "./index.module.css";
import { TABS } from "./manifest";

const TAB_ICONS: Record<string, React.ReactNode> = {
  team: <TeamOutlined />,
  preview: <LayoutOutlined />,
  files: <FolderOutlined />,
};

// eslint-disable-next-line react-refresh/only-export-components
function TabsModule() {
  const state = useChatStreamStore();
  const visibleTabs = useMemo(
    () =>
      TABS.filter((t) => t.visibleWhen(state)).sort(
        (a, b) => a.order - b.order,
      ),
    [state],
  );
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!visibleTabs.some((t) => t.id === activeId)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveId(visibleTabs[0]?.id ?? null);
    }
  }, [visibleTabs, activeId]);

  // Auto-focus the preview tab the moment the prototype starts drawing, i.e.
  // when a design session id is published (来源: chatStreamStore.setDesignSession
  // -> design.sessionId, chatStreamStore.ts:246). Keyed on the rising edge of the
  // session id (also re-fires for a fresh id from a "modify" action) so it never
  // fights a manual tab click afterwards. Declared after the fallback effect so
  // that, in the rare commit where both fire, this one wins the activeId write.
  const designSessionId = state.design.sessionId;
  const focusedDesignSessionRef = useRef<string | null>(null);
  useEffect(() => {
    if (designSessionId && focusedDesignSessionRef.current !== designSessionId) {
      focusedDesignSessionRef.current = designSessionId;
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setActiveId("preview");
    }
  }, [designSessionId]);

  // Lazy keep-alive: a tab body is mounted the first time it becomes active and
  // then kept mounted (toggled with `display`) instead of being unmounted on
  // every switch. This preserves the preview tab's live SSE subscription, view
  // state (zoom / page / scroll) and avoids the "Connecting…" reload flash when
  // returning to it, while still deferring each tab's mount cost (and any
  // on-mount fetch) until the user first opens it.
  const [mountedIds, setMountedIds] = useState<Set<string>>(() => new Set());
  useEffect(() => {
    if (activeId && !mountedIds.has(activeId)) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMountedIds((prev) => new Set(prev).add(activeId));
    }
  }, [activeId, mountedIds]);

  if (visibleTabs.length === 0) return null;

  return (
    <div className="tabs-module" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      <div className={styles.tabBar}>
        {visibleTabs.map((t) => (
          <button
            className={`${styles.tabItem} ${activeId === t.id ? styles.tabItemActive : ""}`}
            type="button"
            key={t.id}
            onClick={() => setActiveId(t.id)}
          >
            {TAB_ICONS[t.id]}
            <span>{t.title}</span>
          </button>
        ))}
      </div>
      <div className="tab-content" style={{ flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        {visibleTabs
          .filter((t) => mountedIds.has(t.id))
          .map((t) => {
            const TabContent = t.Component;
            const isActive = t.id === activeId;
            return (
              <div
                key={t.id}
                style={{
                  display: isActive ? 'flex' : 'none',
                  flex: 1,
                  minHeight: 0,
                  flexDirection: 'column',
                  overflow: 'hidden',
                }}
              >
                <TabContent />
              </div>
            );
          })}
      </div>
    </div>
  );
}

export const tabsDescriptor: ModuleDescriptor = {
  id: "tabs",
  title: "预览 / 团队 / 文件",
  Component: TabsModule,
  visibleWhen: (s) => TABS.some((t) => t.visibleWhen(s)),
  defaultColumn: "right",
  defaultOrder: 1,
  defaultHeightWeight: 70,
};
