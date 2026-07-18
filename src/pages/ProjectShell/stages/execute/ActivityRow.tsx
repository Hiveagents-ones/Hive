import { formatRelativeTime, type Milestone } from "./milestones";
import styles from "./ActivityFeed.module.css";

export interface ActivityRowProps {
  milestone: Milestone;
  /** This agent's accumulated cost (¥), when known. Omitted/undefined hides the cost badge. */
  cost?: number | null;
}

/**
 * A single activity-feed row: tone dot, agent name, description, optional
 * artifact-file chip, optional per-agent cost badge, and relative time.
 */
export default function ActivityRow({ milestone, cost }: ActivityRowProps) {
  return (
    <li className={styles.row} data-tone={milestone.tone}>
      <span className={styles.dot} />
      {milestone.agentName && <span className={styles.agentName}>{milestone.agentName}</span>}
      <span className={styles.text}>{milestone.text}</span>
      {milestone.fileName && <span className={styles.chip}>{milestone.fileName}</span>}
      {cost != null && <span className={styles.cost}>¥{cost.toFixed(2)}</span>}
      <span className={styles.time}>{formatRelativeTime(milestone.at)}</span>
    </li>
  );
}
