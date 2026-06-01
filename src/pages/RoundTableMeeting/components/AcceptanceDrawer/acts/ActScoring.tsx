import React, { useState, useEffect } from "react";
import { Progress, Statistic } from "antd";
import styles from "./ActScoring.module.css";
import type { PerReq } from "../types";
import { MarkdownText } from "@/components/MarkdownText/MarkdownText";

interface Props {
  scoringStream: string;
  finalScore: number | null;
  perRequirement: PerReq[] | null;
  status: "running" | "passed" | "failed" | "error";
  onComplete?: () => void;
}

interface ModuleScore {
  icon: string;
  title: string;
  score: number;
  maxScore: number;
  desc: string;
  tag: "pass" | "fail";
}

const MODULE_ICONS = ["🎨", "⚡", "🔒", "🧪", "📱", "♿"];

const CRITERIA = [
  { label: "≥ 85 分 PASS", type: "pass" as const },
  { label: "< 85 分 FAIL", type: "fail" as const },
  { label: "执行异常 ERROR", type: "error" as const },
];

// Grade mirrors the real acceptance status published by the backend
// (acceptance_completed → useAcceptanceData), instead of a fixed "EXCELLENT".
const GRADE_LABEL: Record<Props["status"], string> = {
  running: "评分中",
  passed: "PASSED",
  failed: "FAILED",
  error: "ERROR",
};

function stdDev(values: number[]): number {
  if (values.length === 0) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const variance =
    values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length;
  return Math.sqrt(variance);
}

const ModuleItem: React.FC<{
  module: ModuleScore;
  percent: number;
}> = ({ module, percent }) => {
  const isPass = module.tag === "pass";
  return (
    <div className={styles.moduleItem}>
      <div className={styles.moduleIcon}>{module.icon}</div>
      <div className={styles.moduleBody}>
        <div className={styles.moduleTitle}>{module.title}</div>
        <div className={styles.moduleScoreRow}>
          <Progress
            percent={percent}
            showInfo={false}
            strokeColor={isPass ? "#3ac1b3" : "#ff5a5a"}
            trailColor="#3ac1b30f"
            className={styles.moduleProgress}
          />
          <span
            className={`${styles.moduleScore} ${isPass ? "" : styles.moduleScoreFail}`}
          >
            {module.score}
          </span>
        </div>
        <div className={styles.moduleDesc}>
          {module.desc ? <MarkdownText text={module.desc} /> : null}
        </div>
      </div>
      <span
        className={`${styles.moduleTag} ${isPass ? styles.tagPass : styles.tagFail}`}
      >
        {module.tag}
      </span>
    </div>
  );
};

export const ActScoring: React.FC<Props> = ({
  scoringStream,
  finalScore,
  perRequirement,
  status,
  onComplete,
}) => {
  // Modules come straight from the real per-requirement breakdown. No mock
  // fallback: until it arrives we stay in the deliberating view and surface
  // the real scoring stream.
  const modules: ModuleScore[] = (perRequirement ?? []).map((r, i) => ({
    icon: MODULE_ICONS[i % MODULE_ICONS.length],
    title: r.reqId,
    score: Math.round(r.score),
    maxScore: 100,
    desc: r.reason || "",
    tag: r.passed ? ("pass" as const) : ("fail" as const),
  }));

  const hasRealData = modules.length > 0;
  const scores = modules.map((m) => m.score);
  const passCount = modules.filter((m) => m.tag === "pass").length;
  const failCount = modules.filter((m) => m.tag === "fail").length;
  const mean =
    scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : 0;

  // Every metric is derived from the real breakdown — no hard-coded numbers.
  const overview = {
    totalScore: Math.round(finalScore ?? mean),
    weightedAvg: Math.round(mean * 10) / 10,
    stdDev: Math.round(stdDev(scores) * 10) / 10,
    coverage:
      scores.length > 0 ? Math.round((passCount / scores.length) * 100) : 0,
    lowestScore: scores.length > 0 ? Math.min(...scores) : 0,
    passCount,
    failCount,
    errorCount: 0,
  };

  // Initial phase is derived: with the real breakdown already in hand we go
  // straight to "revealing" (the deliberation view only shows while the
  // scoring stream is still coming in). No deliberating→revealing effect is
  // needed because, in the live flow, the arrival of perRequirement bumps the
  // drawer to Act 5 rather than mutating this component in place.
  const [phase, setPhase] = useState<"deliberating" | "revealing" | "done">(
    hasRealData ? "revealing" : "deliberating"
  );
  const [scoreValue, setScoreValue] = useState(0);

  // Count the summary score up to the real total. setState lives inside the
  // interval callback, so this never synchronously re-renders from the effect.
  useEffect(() => {
    if (phase !== "revealing") return;
    const target = overview.totalScore;
    let current = 0;
    const timer = setInterval(() => {
      current += 1;
      if (current >= target) {
        setScoreValue(target);
        clearInterval(timer);
        setPhase("done");
      } else {
        setScoreValue(current);
      }
    }, 20);
    return () => clearInterval(timer);
  }, [phase, overview.totalScore]);

  useEffect(() => {
    if (phase === "done") {
      const timer = setTimeout(() => onComplete?.(), 600);
      return () => clearTimeout(timer);
    }
  }, [phase, onComplete]);

  const isFail = status === "failed" || status === "error";

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.actBadge}>ACT4</span>
        <span className={styles.actTitle}>合议庭 · 评分</span>
      </div>

      {phase === "deliberating" && (
        <div className={`${styles.panel} ${styles.deliberationPanel}`}>
          <div className={styles.deliberationIcon}>⚖️</div>
          <div className={styles.deliberationBody}>
            <div className={styles.deliberationTitle}>评分 Agent 正在会议</div>
            <div className={styles.deliberationText}>
              {scoringStream.trim() ? (
                <MarkdownText text={scoringStream} />
              ) : (
                "正在汇总各维度评分并计算加权平均…"
              )}
            </div>
          </div>
        </div>
      )}

      {phase !== "deliberating" && (
        <>
          <div className={styles.topSection}>
            <div className={styles.leftColumn}>
              <div className={`${styles.panel}`} style={{ flex: 1 }}>
                <div className={styles.overviewTitle}>评分概览</div>
                <div className={styles.overviewList}>
                  {modules.map((m, i) => {
                    const isPass = m.tag === "pass";
                    const pct = (m.score / m.maxScore) * 100;
                    return (
                      <div
                        key={i}
                        className={`${styles.overviewRow} ${styles.revealVisible}`}
                      >
                        <span className={styles.overviewModuleName}>
                          {m.title}
                        </span>
                        <Progress
                          percent={pct}
                          showInfo={false}
                          strokeColor={isPass ? "#3ac1b3" : "#ff5a5a"}
                          trailColor="#3ac1b30f"
                          className={styles.overviewProgress}
                        />
                        <span
                          className={`${styles.overviewModuleScore} ${
                            isPass
                              ? styles.overviewModuleScorePass
                              : styles.overviewModuleScoreFail
                          }`}
                        >
                          {m.score}
                        </span>
                      </div>
                    );
                  })}
                </div>
                <div className={styles.overviewFooter}>
                  <div className={styles.overviewStat}>
                    <span className={styles.overviewStatNum}>
                      {overview.passCount}
                    </span>
                    <span
                      className={`${styles.overviewStatLabel} ${styles.overviewStatLabelPass}`}
                    >
                      通过
                    </span>
                  </div>
                  <div className={styles.overviewStat}>
                    <span className={styles.overviewStatNum}>
                      {overview.failCount}
                    </span>
                    <span
                      className={`${styles.overviewStatLabel} ${styles.overviewStatLabelFail}`}
                    >
                      未通过
                    </span>
                  </div>
                  <div className={styles.overviewStat}>
                    <span className={styles.overviewStatNum}>
                      {modules.length}
                    </span>
                    <span
                      className={`${styles.overviewStatLabel} ${styles.overviewStatLabelDim}`}
                    >
                      维度
                    </span>
                  </div>
                </div>
              </div>
              <div
                className={`${styles.panel}`}
                style={{ padding: 20, flex: "none" }}
              >
                <div className={styles.overviewTitle}>评分标准</div>
                <div className={styles.criteriaList}>
                  {CRITERIA.map((c, i) => (
                    <div key={i} className={styles.criteriaItem}>
                      <span
                        className={`${styles.criteriaSquare} ${
                          c.type === "pass"
                            ? styles.criteriaSquarePass
                            : c.type === "fail"
                            ? styles.criteriaSquareFail
                            : styles.criteriaSquareError
                        }`}
                      />
                      <span>{c.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className={styles.rightColumn}>
              <div className={styles.moduleGrid}>
                {modules.map((m, i) => (
                  <div key={`${m.title}-${i}`} className={styles.moduleReveal}>
                    <ModuleItem
                      module={m}
                      percent={(m.score / m.maxScore) * 100}
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className={styles.bottomSection}>
            <div className={`${styles.panel} ${styles.summaryPanel}`}>
              <div className={styles.summaryMain}>
                <div className={styles.summaryLabel}>综合评分</div>
                <div className={styles.summaryScore}>
                  <Statistic
                    value={scoreValue}
                    formatter={(value) => `${value}`}
                  />
                </div>
                <div
                  className={styles.summaryGrade}
                  style={isFail ? { color: "#ff5a5a" } : undefined}
                >
                  {GRADE_LABEL[status]}
                </div>
              </div>

              <div className={styles.summaryMetrics}>
                <div className={styles.metricItem}>
                  <div className={styles.metricLabel}>加权平均</div>
                  <div className={styles.metricValue}>
                    {overview.weightedAvg}
                  </div>
                </div>
                <div className={styles.metricItem}>
                  <div className={styles.metricLabel}>标准差</div>
                  <div className={styles.metricValue}>{overview.stdDev}</div>
                </div>
                <div className={styles.metricItem}>
                  <div className={styles.metricLabel}>覆盖率</div>
                  <div className={styles.metricValue}>
                    {overview.coverage}%
                  </div>
                </div>
                <div className={styles.metricItem}>
                  <div className={styles.metricLabel}>最低分</div>
                  <div className={styles.metricValue}>
                    {overview.lowestScore}
                  </div>
                </div>
              </div>

              <div className={styles.summaryTags}>
                <div className={styles.tagStat}>
                  <div
                    className={`${styles.tagStatNum} ${styles.tagStatNumPass}`}
                  >
                    {overview.passCount}
                  </div>
                  <div className={styles.tagStatLabel}>Pass</div>
                </div>
                <div className={styles.tagStat}>
                  <div
                    className={`${styles.tagStatNum} ${styles.tagStatNumFail}`}
                  >
                    {overview.failCount}
                  </div>
                  <div className={styles.tagStatLabel}>Fail</div>
                </div>
                <div className={styles.tagStat}>
                  <div
                    className={`${styles.tagStatNum} ${styles.tagStatNumError}`}
                  >
                    {overview.errorCount}
                  </div>
                  <div className={styles.tagStatLabel}>Error</div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
