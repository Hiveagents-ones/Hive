import React, { useEffect, useRef, useState } from "react";
import { DownOutlined, UpOutlined } from "@ant-design/icons";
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
  /**
   * Called once when live acceptance activity is first detected while the
   * drawer is collapsed, so the parent can auto-open it. Keyed off the
   * acceptance-events stream rather than the round phase (see effect below).
   */
  onRequestOpen?: () => void;
  embedded?: boolean;
}

export const AcceptanceDrawer: React.FC<Props> = ({
  roundId,
  innerRound,
  open,
  onToggle,
  onRequestOpen,
  embedded,
}) => {
  const state = useAcceptanceData(roundId, innerRound);
  const storageKey = `acceptance-drawer-act-${roundId}-${innerRound}`;
  const [localAct, setLocalAct] = useState(() => {
    const saved = localStorage.getItem(storageKey);
    return saved
      ? Math.max(parseInt(saved, 10), state.currentAct)
      : state.currentAct;
  });
  // 用户点击幕标签的显式选择（回看）。null = 跟随自动推进。直播推进
  // (currentAct 变化)时清空选择,回到跟随模式,避免用户停在旧幕错过直播。
  const [viewAct, setViewAct] = useState<number | null>(null);
  const autoAct = Math.max(state.currentAct, localAct);
  const displayAct = viewAct ?? autoAct;

  useEffect(() => {
    setViewAct(null);
  }, [state.currentAct]);

  // True once any real acceptance signal has arrived on the events stream.
  const hasAcceptanceActivity =
    state.currentAct > 1 ||
    state.prepEvents.length > 0 ||
    !!state.codeStream ||
    !!state.apiStream ||
    !!state.uxStream ||
    !!state.scoringStream ||
    state.uxScreenshots.length > 0 ||
    state.finalScore !== null;

  // Auto-open the drawer the first time live acceptance activity is detected
  // while collapsed. The round-level ``currentPhase`` is an unreliable trigger
  // (the backend overwrites it with transient ``cli_activity`` heartbeats
  // during acceptance), so we key off ``useAcceptanceData`` — which consumes
  // the acceptance-events stream even while the drawer is collapsed. Fires at
  // most once; a later manual close is respected.
  const autoOpenedRef = useRef(false);
  useEffect(() => {
    if (hasAcceptanceActivity && !open && !autoOpenedRef.current) {
      autoOpenedRef.current = true;
      onRequestOpen?.();
    }
  }, [hasAcceptanceActivity, open, onRequestOpen]);

  const handleSetLocalAct = (v: number) => {
    setLocalAct(v);
    localStorage.setItem(storageKey, String(v));
    // 各幕「继续」按钮 = 回到主线推进,清掉回看选择
    setViewAct(null);
  };

  return (
    <div
      className={`${styles.wrapper} ${!open ? styles.wrapperClosed : ""} ${embedded ? styles.wrapperEmbedded : ""}`}
    >
      <div
        className={`${styles.pullTab} ${embedded ? styles.pullTabEmbedded : ""}`}
        onClick={onToggle}
        role="button"
        tabIndex={0}
      >
        {open ? <DownOutlined /> : <UpOutlined />}
      </div>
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
              const done = step < displayAct;
              const active = step === displayAct;
              // 已到达过的幕(≤autoAct)可点击回看;未来幕不可偷看
              const clickable = step <= autoAct;
              const dotColor = done ? "#3bc1b3" : active ? "#4A9EFF" : "#84aaaa";
              const textColor = done ? "#3bc1b3" : active ? "#4A9EFF" : "#84aaaa";
              return (
                <div
                  key={step}
                  className={styles.progressItem}
                  data-testid={`progress-step-${step}`}
                  onClick={
                    clickable
                      ? () => setViewAct(step === autoAct ? null : step)
                      : undefined
                  }
                  style={clickable ? { cursor: "pointer" } : undefined}
                  role={clickable ? "button" : undefined}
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
                background: "#92400e",
                color: "#fef3c7",
                padding: "6px 24px",
                fontSize: 12,
                textAlign: "center",
              }}
              data-testid="backfill-error-banner"
            >
              ⚠️ 历史无法加载,仅显示新事件
            </div>
          )}
          <div className={styles.body}>
            {displayAct === 1 && (
              <ActPrep
                prepEvents={state.prepEvents}
                onComplete={() => handleSetLocalAct(2)}
              />
            )}
            {displayAct === 2 && (
              <ActParallel
                codeStream={state.codeStream}
                apiStream={state.apiStream}
                onComplete={() => handleSetLocalAct(3)}
              />
            )}
            {displayAct === 3 && (
              <ActUX
                uxStream={state.uxStream}
                uxScreenshots={state.uxScreenshots}
                currentTool={state.currentTool}
                onComplete={() => handleSetLocalAct(4)}
              />
            )}
            {displayAct === 4 && (
              <ActScoring
                scoringStream={state.scoringStream}
                finalScore={state.finalScore}
                perRequirement={state.perRequirement}
                status={state.status}
                onComplete={() => handleSetLocalAct(5)}
              />
            )}
            {displayAct === 5 && (
              <ActReport
                finalScore={state.finalScore}
                status={state.status}
                perRequirement={state.perRequirement}
                roundId={roundId}
                onToggle={onToggle}
              />
            )}
          </div>
        </div>
    </div>
  );
};
