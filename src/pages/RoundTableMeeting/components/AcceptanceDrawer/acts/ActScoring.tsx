import React from "react";
import { Progress } from "antd";
import styles from "./ActScoring.module.css";
import type { PerReq } from "../types";

interface Props {
  scoringStream: string;
  finalScore: number | null;
  perRequirement: PerReq[] | null;
}

interface ModuleScore {
  icon: string;
  title: string;
  score: number;
  maxScore: number;
  desc: string;
  tag: "pass" | "fail";
}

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
    desc: "首屏加载 \u003c 1.5s，交互响应 \u003c 100ms",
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

const ModuleItem: React.FC<{ module: ModuleScore }> = ({ module }) => {
  const isPass = module.tag === "pass";
  const pct = (module.score / module.maxScore) * 100;
  return (
    <div className={styles.moduleItem}>
      <div className={styles.moduleIcon}>{module.icon}</div>
      <div className={styles.moduleBody}>
        <div className={styles.moduleTitle}>{module.title}</div>
        <div className={styles.moduleScoreRow}>
          <Progress
            percent={pct}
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

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.actBadge}>ACT4</span>
        <span className={styles.actTitle}>合议庭 · 评分</span>
      </div>

      <div className={styles.topSection}>
        <div className={styles.leftColumn}>
          <div className={`${styles.panel}`} style={{ flex: 1 }}>
            <div className={styles.overviewTitle}>评分概览</div>
            <div className={styles.overviewList}>
              {modules.map((m, i) => {
                const isPass = m.tag === "pass";
                const pct = (m.score / m.maxScore) * 100;
                return (
                  <div key={i} className={styles.overviewRow}>
                    <span className={styles.overviewModuleName}>{m.title}</span>
                    <Progress
                      percent={pct}
                      showInfo={false}
                      strokeColor={isPass ? "#3ac1b3" : "#ff5a5a"}
                      trailColor="#3ac1b30f"
                      className={styles.overviewProgress}
                    />
                    <span
                      className={`${styles.overviewModuleScore} ${isPass ? styles.overviewModuleScorePass : styles.overviewModuleScoreFail}`}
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
                <span className={styles.overviewStatNum}>{modules.length}</span>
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
          {/* <div className={styles.overviewSubtitle} style={{ marginBottom: 12 }}>
            模块评分详情
          </div> */}
          <div className={styles.moduleGrid}>
            {modules.map((m, i) => (
              <ModuleItem key={`${m.title}-${i}`} module={m} />
            ))}
          </div>
        </div>
      </div>

      <div className={styles.bottomSection}>
        <div className={`${styles.panel} ${styles.summaryPanel}`}>
          <div className={styles.summaryMain}>
            <div className={styles.summaryLabel}>综合评分</div>
            <div className={styles.summaryScore}>{overview.totalScore}</div>
            <div className={styles.summaryGrade}>EXCELLENT</div>
          </div>

          <div className={styles.summaryMetrics}>
            <div className={styles.metricItem}>
              <div className={styles.metricLabel}>加权平均</div>
              <div className={styles.metricValue}>{overview.weightedAvg}</div>
            </div>
            <div className={styles.metricItem}>
              <div className={styles.metricLabel}>标准差</div>
              <div className={styles.metricValue}>{overview.stdDev}</div>
            </div>
            <div className={styles.metricItem}>
              <div className={styles.metricLabel}>覆盖率</div>
              <div className={styles.metricValue}>{overview.coverage}%</div>
            </div>
            <div className={styles.metricItem}>
              <div className={styles.metricLabel}>行业对比</div>
              <div
                className={`${styles.metricValue} ${overview.industryCompare >= 0 ? styles.metricValueUp : styles.metricValueDown}`}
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
    </div>
  );
};
