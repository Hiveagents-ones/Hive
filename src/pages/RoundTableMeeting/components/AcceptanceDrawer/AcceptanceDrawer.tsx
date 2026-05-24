import React from "react";
import styles from "./AcceptanceDrawer.module.css";
import { useAcceptanceData } from "./useAcceptanceData";

interface Props {
  roundId: string;
  innerRound: number;
  open: boolean;
  onToggle?: () => void;
}

export const AcceptanceDrawer: React.FC<Props> = ({
  roundId,
  innerRound,
  open,
  onToggle,
}) => {
  const state = useAcceptanceData(roundId, innerRound);
  if (!open) return null;

  return (
    <div
      data-testid="acceptance-drawer"
      className={styles.drawer}
    >
      <div
        className={styles.pullTab}
        onClick={onToggle}
        role="button"
        tabIndex={0}
      >
        ⬇ 验收进行中
      </div>
      <div className={styles.progress} data-testid="acceptance-progress-dots">
        {[1, 2, 3, 4, 5].map((idx) => (
          <span
            key={idx}
            data-testid={`progress-dot-${idx}`}
            style={{
              display: "inline-block",
              width: 28, height: 6, marginRight: 4, borderRadius: 3,
              background:
                idx < state.currentAct ? "#4ade80"
                : idx === state.currentAct ? "#60a5fa"
                : "#334155",
            }}
          />
        ))}
      </div>
      <div className={styles.body}>
        {/* Placeholder: ActX components rendered here in Phase F */}
        当前幕 {state.currentAct}
      </div>
    </div>
  );
};
