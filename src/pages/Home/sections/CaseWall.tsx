import { HOME_CASES } from "../cases";
import styles from "../HomePage.module.css";

interface CaseWallProps {
  onUsePrefill: (text: string) => void;
}

// 本期纯展示,点击不筛选;R6 探索页做真筛选(见任务简报)
const TABS = ["官网", "管理后台", "数据应用", "报告站"];

export function CaseWall({ onUsePrefill }: CaseWallProps) {
  return (
    <section className={styles.caseWall}>
      <div className={styles.caseWallHead}>
        <h2 className={styles.caseWallTitle}>它们都是这样被做出来的</h2>
        <div className={styles.caseWallTabs}>
          {TABS.map((tab, i) => (
            <span
              key={tab}
              className={
                i === 0
                  ? `${styles.caseTab} ${styles.caseTabActive}`
                  : styles.caseTab
              }
            >
              {tab}
            </span>
          ))}
        </div>
      </div>
      <div className={styles.caseGrid}>
        {HOME_CASES.map((c) => (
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
