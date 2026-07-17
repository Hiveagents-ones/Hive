import { useState } from "react";
import { HOME_CASES, type HomeCase } from "../cases";
import styles from "../HomePage.module.css";

interface CaseWallProps {
  onUsePrefill: (text: string) => void;
  /**
   * When true, tabs become clickable and filter caseGrid by `group`.
   * Default (homepage) keeps the original non-interactive display: first
   * tab shown active, all cases rendered, no click handling.
   */
  interactive?: boolean;
}

const TAB_GROUPS: { label: string; group: HomeCase["group"] }[] = [
  { label: "官网", group: "site" },
  { label: "管理后台", group: "admin" },
  { label: "数据应用", group: "data" },
  { label: "报告站", group: "report" },
];

export function CaseWall({ onUsePrefill, interactive = false }: CaseWallProps) {
  const [activeGroup, setActiveGroup] = useState<HomeCase["group"]>(
    TAB_GROUPS[0].group,
  );
  const visibleCases = interactive
    ? HOME_CASES.filter((c) => c.group === activeGroup)
    : HOME_CASES;

  return (
    <section className={styles.caseWall}>
      <div className={styles.caseWallHead}>
        <h2 className={styles.caseWallTitle}>它们都是这样被做出来的</h2>
        <div className={styles.caseWallTabs}>
          {TAB_GROUPS.map((tab, i) => {
            const isActive = interactive
              ? tab.group === activeGroup
              : i === 0;
            return (
              <span
                key={tab.group}
                className={
                  isActive
                    ? `${styles.caseTab} ${styles.caseTabActive}`
                    : styles.caseTab
                }
                onClick={
                  interactive ? () => setActiveGroup(tab.group) : undefined
                }
                role={interactive ? "button" : undefined}
                style={interactive ? { cursor: "pointer" } : undefined}
              >
                {tab.label}
              </span>
            );
          })}
        </div>
      </div>
      <div className={styles.caseGrid}>
        {visibleCases.map((c) => (
          <div key={c.id} className={styles.caseCard}>
            <div
              className={styles.caseImage}
              style={
                c.screenshot
                  ? { backgroundImage: `url(${c.screenshot})` }
                  : undefined
              }
            />
            <div className={styles.caseBody}>
              <h3 className={styles.caseTitle}>{c.title}</h3>
              <p className={styles.caseQuote}>{c.quote}</p>
              <div className={styles.caseMeta}>
                <span className={styles.caseScore}>验收 {c.score}</span>
                <span>{c.hours}h</span>
                <span>{c.reworks} 次自动返工</span>
                <span>圆桌 {c.roundtableRounds} 轮</span>
              </div>
              <div className={styles.caseFoot}>
                <button
                  type="button"
                  className={styles.caseUseBtn}
                  onClick={() => onUsePrefill(c.prefillText)}
                >
                  用这个开头 →
                </button>
                {c.liveUrl ? (
                  <a
                    href={c.liveUrl}
                    target="_blank"
                    rel="noreferrer"
                    className={styles.caseLiveLink}
                  >
                    看成品
                  </a>
                ) : null}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
