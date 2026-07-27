import type { LifecycleStage } from "@/api/lifecycle";
import styles from "./ProjectShell.module.css";

const STEPS: Array<{ stage: LifecycleStage; number: string; label: string }> = [
  { stage: "ideate", number: "①", label: "说出需求" },
  { stage: "clarify", number: "②", label: "确认方向" },
  { stage: "execute", number: "③", label: "团队开工" },
  { stage: "accept", number: "④", label: "自动验收" },
  { stage: "deliver", number: "⑤", label: "交付上线" },
];

export function LifecycleBar({ stage }: { stage: LifecycleStage }) {
  return (
    <nav className={styles.lifecycleBar} aria-label="项目进度">
      {STEPS.map((step) => (
        <span
          key={step.stage}
          className={`${styles.lifecycleStep} ${
            step.stage === stage ? styles.lifecycleStepActive : ""
          }`}
          aria-current={step.stage === stage ? "step" : undefined}
        >
          <span>{step.number}</span>
          <span className={styles.lifecycleStepLabel}>{step.label}</span>
        </span>
      ))}
    </nav>
  );
}
