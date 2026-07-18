import styles from "./TrustHeader.module.css";

const SEGMENTS = ["共识", "规划", "开发", "验收", "收尾"] as const;

/**
 * Map a machine phase tag to a stage-track segment index (0-4), or -1 when
 * the phase is still in the pre-consensus startup window (or unknown /
 * terminal). Buckets mirror ``phaseToText`` in milestones.ts so the stage
 * track and the pulse copy never disagree about which phase we're in.
 */
export function phaseToSegment(phase: string): number {
  const p = (phase || "").toLowerCase();
  if (!p) return -1;
  if (p.startsWith("consensus")) return 0;
  if (p.startsWith("task_graph") || p === "planning") return 1;
  if (p === "executing" || p === "agents_running") return 2;
  if (p.startsWith("acceptance")) return 3;
  if (p === "merging" || p === "committing" || p === "finalizing") return 4;
  return -1;
}

export interface TrustHeaderProps {
  roundNumber: number;
  passed: number;
  total: number;
  etaText: string | null;
  phase: string;
  totalCost: number | null;
}

export default function TrustHeader({
  roundNumber,
  passed,
  total,
  phase,
  totalCost,
}: TrustHeaderProps) {
  const currentSegment = phaseToSegment(phase);

  return (
    <div className={styles.header}>
      <div className={styles.row}>
        <span className={styles.left}>
          第 {roundNumber} 轮 · 已完成 {passed}/{total} 项需求
        </span>
        {totalCost != null && (
          <span className={styles.right}>本轮成本 ¥{totalCost.toFixed(2)}</span>
        )}
      </div>
      <div className={styles.trackRow}>
        {currentSegment === -1 && (
          <span className={styles.startupLabel}>环境启动中</span>
        )}
        <div className={styles.track}>
          {SEGMENTS.map((label, i) => {
            const state =
              currentSegment === -1
                ? "future"
                : i < currentSegment
                ? "done"
                : i === currentSegment
                ? "current"
                : "future";
            return (
              <div key={label} className={styles.segment} data-state={state}>
                <span className={styles.segmentBar} />
                <span className={styles.segmentLabel}>{label}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
