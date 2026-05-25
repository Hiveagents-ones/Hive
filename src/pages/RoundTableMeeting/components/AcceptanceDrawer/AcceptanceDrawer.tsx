import React from "react";
import styles from "./AcceptanceDrawer.module.css";
import { useAcceptanceData } from "./useAcceptanceData";
import { ActPrep } from "./acts/ActPrep";
import { ActParallel } from "./acts/ActParallel";
import { ActUX } from "./acts/ActUX";
import { ActScoring } from "./acts/ActScoring";
import { ActReport } from "./acts/ActReport";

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
      {state.backfillError && (
        <div
          style={{
            background: "#92400e", color: "#fef3c7",
            padding: "6px 24px", fontSize: 12, textAlign: "center",
          }}
          data-testid="backfill-error-banner"
        >
          ⚠️ 历史无法加载,仅显示新事件
        </div>
      )}
      <div className={styles.body}>
        {state.currentAct === 1 && <ActPrep prepEvents={state.prepEvents} />}
        {state.currentAct === 2 && (
          <ActParallel codeStream={state.codeStream} apiStream={state.apiStream} />
        )}
        {state.currentAct === 3 && (
          <ActUX
            uxStream={state.uxStream}
            uxScreenshots={state.uxScreenshots}
            currentTool={state.currentTool}
          />
        )}
        {state.currentAct === 4 && (
          <ActScoring
            scoringStream={state.scoringStream}
            finalScore={state.finalScore}
            perRequirement={state.perRequirement}
          />
        )}
        {state.currentAct === 5 && state.finalScore !== null && state.status !== "running" && (
          <ActReport
            finalScore={state.finalScore}
            status={state.status as "passed" | "failed" | "error"}
            roundId={roundId}
          />
        )}
      </div>
    </div>
  );
};
