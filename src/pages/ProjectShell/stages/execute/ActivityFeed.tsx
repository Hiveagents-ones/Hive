import type { Milestone } from "./milestones";
import ActivityRow from "./ActivityRow";
import styles from "./ActivityFeed.module.css";

export interface ActivityFeedProps {
  milestones: Milestone[];
  /** agent_name -> accumulated cost (¥), used to render per-row cost badges. */
  agentCosts?: Record<string, number>;
}

/**
 * Renders the "团队动态" activity feed: one ``ActivityRow`` per milestone,
 * looking up each row's per-agent cost badge from ``agentCosts`` by agent name.
 */
export default function ActivityFeed({ milestones, agentCosts }: ActivityFeedProps) {
  return (
    <ul className={styles.list}>
      {milestones.map((m) => (
        <ActivityRow
          key={m.key}
          milestone={m}
          cost={m.agentName != null ? agentCosts?.[m.agentName] : undefined}
        />
      ))}
    </ul>
  );
}
