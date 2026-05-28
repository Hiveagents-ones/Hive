import React, { useState, useEffect } from "react";
import { CheckOutlined } from "@ant-design/icons";
import styles from "./ActPrep.module.css";

interface Props {
  prepEvents: { title: string; desc: string; ok: boolean }[];
  onComplete?: () => void;
}

const MOCK_DATA: Props["prepEvents"] = [
  { title: "环境初始化", desc: "正在检查运行环境...", ok: false },
  { title: "依赖安装", desc: "已安装 12/12 个依赖", ok: true },
  { title: "服务启动", desc: "服务运行中", ok: true },
  { title: "数据库连接", desc: "已连接至 PostgreSQL", ok: true },
  { title: "Playwright 就绪", desc: "浏览器驱动已加载", ok: true },
  { title: "文件系统检查", desc: "正在扫描目录结构...", ok: false },
];

const PrepItem: React.FC<{
  title: string;
  desc: string;
  ok: boolean;
  testId?: string;
}> = ({ title, desc, ok, testId }) => {
  return (
    <div className={styles.item} data-testid={testId}>
      <div className={styles.itemLeft}>
        {ok ? (
          <div className={styles.doneIcon}>
            <CheckOutlined
              style={{
                fontSize: 13,
                color:
                  "var(--v-acceptance-drawer-actprep-done-icon-text-color)",
              }}
            />
          </div>
        ) : (
          <div className={styles.loadingIcon} />
        )}
        <span className={ok ? styles.doneTitle : styles.loadingTitle}>
          {title}
        </span>
      </div>
      <div className={styles.itemRight}>{desc}</div>
    </div>
  );
};

export const ActPrep: React.FC<Props> = ({ prepEvents, onComplete }) => {
  const events = prepEvents.length > 0 ? prepEvents : MOCK_DATA;
  const mid = Math.ceil(events.length / 2);
  const leftItems = events.slice(0, mid);
  const rightItems = events.slice(mid);

  const totalItems = events.length;
  const [completedCount, setCompletedCount] = useState(0);

  useEffect(() => {
    if (completedCount >= totalItems) {
      const timer = setTimeout(() => {
        onComplete?.();
      }, 500);
      return () => clearTimeout(timer);
    }
    const timer = setTimeout(() => {
      setCompletedCount((c) => c + 1);
    }, 800);
    return () => clearTimeout(timer);
  }, [completedCount, totalItems, onComplete]);

  const isItemDone = (side: "left" | "right", row: number) => {
    const index = side === "left" ? row * 2 : row * 2 + 1;
    return index < completedCount;
  };

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.actBadge}>ACT1</span>
        <span className={styles.actTitle}>准备</span>
      </div>
      <div className={styles.columns}>
        <div className={styles.column}>
          {leftItems.map((evt, row) => (
            <PrepItem
              key={evt.title}
              title={evt.title}
              desc={evt.desc}
              ok={isItemDone("left", row)}
              testId={`prep-item-${evt.title}`}
            />
          ))}
        </div>
        <div className={styles.column}>
          {rightItems.map((evt, row) => (
            <PrepItem
              key={evt.title}
              title={evt.title}
              desc={evt.desc}
              ok={isItemDone("right", row)}
              testId={`prep-item-${evt.title}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
