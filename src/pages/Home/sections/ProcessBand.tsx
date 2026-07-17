import styles from "../HomePage.module.css";

interface Step {
  num: string;
  title: string;
  anchor: string;
}

const STEPS: Step[] = [
  { num: "01", title: "说出需求", anchor: "一句话或用向导，1 分钟" },
  { num: "02", title: "确认方向", anchor: "开工前看到设计预览，分歧在最便宜处解决" },
  { num: "03", title: "团队开工", anchor: "多智能体圆桌协作，你可以关掉页面" },
  { num: "04", title: "自动验收", anchor: "≥90% 门槛，不达标自动返工" },
  { num: "05", title: "交付上线", anchor: "拿到验收合格、可直接访问的成品" },
];

export function ProcessBand() {
  return (
    <section className={styles.processBand}>
      <p className={styles.processCaption}>从需求到上线，约 2~4 小时</p>
      <div className={styles.processCols}>
        {STEPS.map((step, i) => (
          <div
            key={step.num}
            className={
              i === 0
                ? `${styles.processCol} ${styles.processColFirst}`
                : styles.processCol
            }
          >
            <span className={styles.processNum}>{step.num}</span>
            <h3 className={styles.processTitle}>{step.title}</h3>
            <p className={styles.processAnchor}>{step.anchor}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
