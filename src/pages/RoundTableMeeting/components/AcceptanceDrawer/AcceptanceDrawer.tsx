import React from "react";
import { DownOutlined } from "@ant-design/icons";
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
  embedded?: boolean;
}

export const AcceptanceDrawer: React.FC<Props> = ({
  roundId,
  innerRound,
  open,
  onToggle,
  embedded,
}) => {
  const state = useAcceptanceData(roundId, innerRound);

  return (
    <>
      {open && (
        <div
          data-testid="acceptance-drawer"
          className={`${styles.drawer} ${embedded ? styles.drawerEmbedded : ""}`}
        >
          <div className={styles.progress} data-testid="acceptance-progress">
            {[
              "开幕 · 准备",
              "双线作战",
              "UX真人秀",
              "合议庭评分",
              "闭幕 · 报告",
            ].map((label, idx) => {
              const step = idx + 1;
              const done = step < state.currentAct;
              const active = step === state.currentAct;
              const dotColor = done ? "#3bc1b3" : active ? "#4A9EFF" : "#84aaaa";
              const textColor = done ? "#3bc1b3" : active ? "#4A9EFF" : "#84aaaa";
              return (
                <div
                  key={step}
                  className={styles.progressItem}
                  data-testid={`progress-step-${step}`}
                >
                  <span
                    className={styles.progressDot}
                    style={{ backgroundColor: dotColor }}
                  />
                  <span style={{ color: textColor }}>{label}</span>
                </div>
              );
            })}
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
                onToggle={onToggle}
              />
            )}
          </div>
        </div>
      )}
      <div
        className={`${styles.pullTab} ${!open ? styles.pullTabClosed : ""} ${embedded ? styles.pullTabEmbedded : ""}`}
        onClick={onToggle}
        role="button"
        tabIndex={0}
      >
        <DownOutlined />
      </div>
    </>
  );
};
