import type { ChangeEvent } from "react";
import styles from "../HomePage.module.css";

interface HeroProps {
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
  isSending: boolean;
  /** R3 接线预留:向导三步弹层入口回调,本轮未实现 */
  onOpenWizard?: () => void;
}

export function Hero({ value, onChange, onSubmit, isSending, onOpenWizard }: HeroProps) {
  return (
    <section className={styles.hero}>
      <h1 className={styles.heroTitle}>
        <span>说出需求，</span>
        <span>
          收货<span className={styles.heroHighlight}>成品</span>。
        </span>
      </h1>
      <p className={styles.heroCaption}>
        FROM WORDS TO DELIVERY — AI 团队自动开工、自动验收、不合格自动返工
      </p>
      <div className={styles.heroInputCard}>
        <textarea
          className={styles.heroTextarea}
          value={value}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => onChange(e.target.value)}
          placeholder="描述你想要的东西，越具体越好。比如：给我的咖啡店做个官网 / 帮我调研华东地区的包装供应商，出一份比价报告…"
        />
        <div className={styles.heroInputFooter}>
          <button
            type="button"
            className={styles.heroWizardEntry}
            onClick={onOpenWizard}
          >
            <span className={styles.heroWizardDot} />
            不知道怎么描述？用向导三步生成需求
          </button>
          <button
            type="button"
            className={styles.heroSubmit}
            onClick={onSubmit}
            disabled={isSending}
          >
            开始
          </button>
        </div>
      </div>
    </section>
  );
}
