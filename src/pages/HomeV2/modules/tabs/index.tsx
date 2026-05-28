import { useEffect, useMemo, useState } from "react";
import {
  TeamOutlined,
  LayoutOutlined,
  FolderOutlined,
} from "@ant-design/icons";
import { useChatStreamStore } from "../../store/chatStreamStore";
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

  if (visibleTabs.length === 0) return null;
  const ActiveContent = visibleTabs.find((t) => t.id === activeId)?.Component;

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
        {ActiveContent && <ActiveContent />}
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
