import type { ReactNode } from "react";
import { CheckOutlined } from "@ant-design/icons";
import styles from "./StagePanel.module.css";

export type StageStatus = "done" | "active" | "pending";

export interface StagePanelProps {
  index: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  status: StageStatus;
  inputs: string;
  outputs: string;
  /**
   * Where the produced artifact is *persisted*. Round-table consumers
   * read this column, not the transient SSE stream — SSE may evaporate
   * mid-round and is unreliable for historical playback.
   */
  source: string;
  children: ReactNode;
}

const STATUS_LABEL: Record<StageStatus, string> = {
  done: "已完成",
  active: "进行中",
  pending: "等待",
};

/**
 * Generic round-table stage panel.
 *
 * Each panel represents one stage of ``_run_consensus`` in
 * ``backend/orchestration/container_orchestrator.py``:
 *
 *   R1 (open discussion)    — SSE ``consensus_round1``
 *   R2 (manager synthesis)  — SSE ``consensus_manager``
 *   R3 (conflict resolution)— SSE ``consensus_round3`` / ``consensus_final``
 *                             + persisted ``ProjectDecision`` rows
 *   R4 (per-agent planning) — SSE ``consensus_plan`` / ``consensus_plan_review``
 *                             + persisted ``AgentTaskItem`` rows
 *
 * The component is data-shape agnostic; ``children`` renders the actual
 * stage artifacts.
 */
const StagePanel = ({
  index,
  title,
  subtitle,
  status,
  inputs,
  outputs,
  source,
  children,
}: StagePanelProps) => {
  const panelCls =
    status === "active"
      ? `${styles.panel} ${styles.panelActive}`
      : status === "done"
        ? `${styles.panel} ${styles.panelDone}`
        : styles.panel;
  const badgeCls =
    status === "active"
      ? `${styles.indexBadge} ${styles.indexBadgeActive}`
      : status === "done"
        ? `${styles.indexBadge} ${styles.indexBadgeDone}`
        : styles.indexBadge;
  const tagCls =
    status === "active"
      ? `${styles.statusTag} ${styles.statusTagActive}`
      : status === "done"
        ? `${styles.statusTag} ${styles.statusTagDone}`
        : styles.statusTag;

  return (
    <div className={panelCls}>
      <div className={styles.header}>
        <div className={styles.titleRow}>
          <span className={badgeCls}>
            {status === "done" ? <CheckOutlined /> : index}
          </span>
          <span className={styles.title}>{title}</span>
          <span className={styles.subtitle}>· {subtitle}</span>
          <span className={tagCls}>{STATUS_LABEL[status]}</span>
        </div>
        <div className={styles.meta}>
          <div>
            <span className={styles.metaLabel}>输入</span>
            {inputs}
          </div>
          <div>
            <span className={styles.metaLabel}>产物</span>
            {outputs}
          </div>
          <div>
            <span className={styles.metaLabel}>数据源</span>
            {source}
          </div>
        </div>
      </div>
      <div className={styles.body}>{children}</div>
    </div>
  );
};

export default StagePanel;
export { styles as stagePanelStyles };
