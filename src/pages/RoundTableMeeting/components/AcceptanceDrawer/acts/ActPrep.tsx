import React, { useState, useEffect } from "react";
import { CheckOutlined } from "@ant-design/icons";
import styles from "./ActPrep.module.css";

interface Props {
  prepEvents: { title: string; desc: string; ok: boolean }[];
  onComplete?: () => void;
}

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
  // Real preparation steps streamed from the backend (acceptance_prep
  // tool_called events, see _acceptance.py _emit_prep_step). No mock
  // fallback: until steps arrive we show a neutral placeholder and let
  // the phase-driven displayAct (state.currentAct) carry the drawer to
  // Act 2, so an empty list never silently skips the act.
  const events = prepEvents;
  const mid = Math.ceil(events.length / 2);
  const leftItems = events.slice(0, mid);
  const rightItems = events.slice(mid);

  const totalItems = events.length;
  const [completedCount, setCompletedCount] = useState(0);

  useEffect(() => {
    if (totalItems === 0) return; // no prep steps yet — wait for phase advance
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
      {events.length === 0 ? (
        <div
          style={{
            flex: 1,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            color: "#84aaaa",
            fontSize: 14,
          }}
          data-testid="prep-placeholder"
        >
          正在准备验收环境…
        </div>
      ) : (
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
      )}
    </div>
  );
};
