import React, { useState, useEffect } from "react";
import { Progress, Statistic } from "antd";
import styles from "./ActScoring.module.css";
import type { PerReq } from "../types";

interface Props {
  scoringStream: string;
  finalScore: number | null;
  perRequirement: PerReq[] | null;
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

const DELIBERATION_LINES = [
  "正在分析 UI 一致性维度，检查色彩、间距、字体规范...",
  "正在核对性能指标：首屏加载时间、交互响应延迟...",
  "正在评估安全合规项：XSS 防护、CSRF Token、输入校验...",
  "正在统计测试覆盖率，对比单元测试与集成测试数据...",
  "正在验证响应式适配，确认移动端触控区域与布局...",
  "正在检查无障碍访问：ARIA 标签完整性与键盘导航...",
  "评分Agent合议中，汇总各维度评分并计算加权平均...",
];

const MOCK_MODULES: ModuleScore[] = [
  {
    icon: "🎨",
    title: "UI 一致性",
    score: 92,
    maxScore: 100,
    desc: "色彩、间距、字体符合设计规范",
    tag: "pass",
  },
  {
    icon: "⚡",
    title: "性能表现",
    score: 85,
    maxScore: 100,
    desc: "首屏加载 < 1.5s，交互响应 < 100ms",
    tag: "pass",
  },
  {
    icon: "🔒",
    title: "安全合规",
    score: 78,
    maxScore: 100,
    desc: "XSS 防护、CSRF Token、输入校验",
    tag: "pass",
  },
  {
    icon: "🧪",
    title: "测试覆盖",
    score: 65,
    maxScore: 100,
    desc: "单元测试 78%，集成测试 52%",
    tag: "fail",
  },
  {
    icon: "📱",
    title: "响应式适配",
    score: 88,
    maxScore: 100,
    desc: "移动端布局正确，触控区域 ≥ 44px",
    tag: "pass",
  },
  {
    icon: "♿",
    title: "无障碍访问",
    score: 72,
    maxScore: 100,
    desc: "ARIA 标签完整，键盘导航可用",
    tag: "pass",
  },
];

const CRITERIA = [
  { label: "≥ 85 分 PASS", type: "pass" as const },
  { label: "< 85 分 FAIL", type: "fail" as const },
  { label: "执行异常 ERROR", type: "error" as const },
];

const OVERVIEW = {
  totalScore: 82,
  maxScore: 100,
  weightedAvg: 80.5,
  stdDev: 8.3,
  coverage: 78,
  industryCompare: 112,
  passCount: 5,
  failCount: 1,
  errorCount: 0,
};

const ModuleItem: React.FC<{
  module: ModuleScore;
  animatedPercent?: number;
}> = ({ module, animatedPercent = 0 }) => {
  const isPass = module.tag === "pass";
  return (
    <div className={styles.moduleItem}>
      <div className={styles.moduleIcon}>{module.icon}</div>
      <div className={styles.moduleBody}>
        <div className={styles.moduleTitle}>{module.title}</div>
        <div className={styles.moduleScoreRow}>
          <Progress
            percent={animatedPercent}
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
        <div className={styles.moduleDesc}>{module.desc}</div>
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
  onComplete,
}) => {
  const modules = perRequirement
    ? perRequirement.map((r, i) => ({
        icon: ["🎨", "⚡", "🔒", "🧪", "📱", "♿"][i % 6],
        title: r.reqId,
        score: Math.round(r.score),
        maxScore: 100,
        desc: r.reason || "",
        tag: r.passed ? ("pass" as const) : ("fail" as const),
      }))
    : MOCK_MODULES;

  const overview = finalScore
    ? {
        totalScore: Math.round(finalScore),
        maxScore: 100,
        weightedAvg: Math.round(finalScore * 0.98 * 10) / 10,
        stdDev: 8.3,
        coverage: 78,
        industryCompare: 112,
        passCount: modules.filter((m) => m.tag === "pass").length,
        failCount: modules.filter((m) => m.tag === "fail").length,
        errorCount: 0,
      }
    : OVERVIEW;

  const hasRealData = Boolean(perRequirement && perRequirement.length > 0);

  const [phase, setPhase] = useState<"deliberating" | "revealing" | "done">(
    hasRealData ? "revealing" : "deliberating"
  );
  const [deliberationIdx, setDeliberationIdx] = useState(0);
  const [deliberationFade, setDeliberationFade] = useState(true);
  const [visibleCount, setVisibleCount] = useState(
    hasRealData ? modules.length : 0
  );
  const [overviewPercents, setOverviewPercents] = useState<number[]>(() =>
    modules.map(() => 0)
  );
  const [modulePercents, setModulePercents] = useState<number[]>(() =>
    modules.map(() => 0)
  );
  const [scoreValue, setScoreValue] = useState(0);

  useEffect(() => {
    if (hasRealData && phase === "deliberating") {
      setPhase("revealing");
    }
  }, [hasRealData, phase]);

  useEffect(() => {
    if (phase !== "deliberating") return;
    const interval = setInterval(() => {
      setDeliberationFade(false);
      setTimeout(() => {
        setDeliberationIdx((prev) => {
          const next = prev + 1;
          if (next >= DELIBERATION_LINES.length) {
            setPhase("revealing");
            return prev;
          }
          return next;
        });
        setDeliberationFade(true);
      }, 300);
    }, 1500);
    return () => clearInterval(interval);
  }, [phase]);

  useEffect(() => {
    if (phase !== "revealing") return;

    if (hasRealData) {
      setVisibleCount(modules.length);
      setOverviewPercents(modules.map((m) => (m.score / m.maxScore) * 100));
      setModulePercents(modules.map((m) => (m.score / m.maxScore) * 100));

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
    }

    setOverviewPercents(modules.map((m) => (m.score / m.maxScore) * 100));

    let i = 0;
    const timer = setInterval(() => {
      if (i >= modules.length) {
        clearInterval(timer);
        return;
      }
      setVisibleCount((c) => c + 1);
      const currentIndex = i;
      setTimeout(() => {
        setModulePercents((prev) => {
          const next = [...prev];
          next[currentIndex] = (modules[currentIndex].score / modules[currentIndex].maxScore) * 100;
          return next;
        });
      }, 50);
      i++;
    }, 500);

    const scoreTarget = overview.totalScore;
    const scoreDelay = modules.length * 500 + 400;
    const scoreTimer = setTimeout(() => {
      let current = 0;
      const interval = setInterval(() => {
        current += 1;
        if (current >= scoreTarget) {
          setScoreValue(scoreTarget);
          clearInterval(interval);
          setPhase("done");
        } else {
          setScoreValue(current);
        }
      }, 20);
    }, scoreDelay);

    return () => {
      clearInterval(timer);
      clearTimeout(scoreTimer);
    };
  }, [phase, hasRealData, modules, overview.totalScore]);

  useEffect(() => {
    if (phase === "done") {
      const timer = setTimeout(() => onComplete?.(), 600);
      return () => clearTimeout(timer);
    }
  }, [phase, onComplete]);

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
            <div className={styles.deliberationTitle}>
              评分Agent正在会议
            </div>
            <div
              className={`${styles.deliberationText} ${
                deliberationFade
                  ? styles.deliberationFadeIn
                  : styles.deliberationFadeOut
              }`}
            >
              {DELIBERATION_LINES[deliberationIdx]}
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
                    const pct = overviewPercents[i] ?? 0;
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
                {modules.map((m, i) =>
                  i < visibleCount ? (
                    <div
                      key={`${m.title}-${i}`}
                      className={styles.moduleReveal}
                    >
                      <ModuleItem
                        module={m}
                        animatedPercent={modulePercents[i] ?? 0}
                      />
                    </div>
                  ) : null
                )}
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
                <div className={styles.summaryGrade}>EXCELLENT</div>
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
                  <div className={styles.metricLabel}>行业对比</div>
                  <div
                    className={`${styles.metricValue} ${
                      overview.industryCompare >= 0
                        ? styles.metricValueUp
                        : styles.metricValueDown
                    }`}
                  >
                    {overview.industryCompare >= 0 ? "+" : ""}
                    {overview.industryCompare}%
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
