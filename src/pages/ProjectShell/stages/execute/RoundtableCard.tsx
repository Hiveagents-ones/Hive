import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listCollaborations, type CollabMessage } from "@/api/collab";
import type { CollaborationEvent } from "@/api/execution";
import { humanizeCollabContent } from "./collabText";
import styles from "./RoundtableCard.module.css";

function truncate(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

interface DisplayEntry {
  key: string;
  agent: string;
  content: string;
  isDecision: boolean;
}

export interface RoundtableCardProps {
  projectId: number | string;
  latestRealtime: CollaborationEvent | null;
  replayHref: string;
}

/**
 * Roundtable collaboration card: backfills the most recent persisted
 * collaboration messages on mount, then prepends realtime messages as they
 * arrive (deduplicated), showing the latest 2-3 entries. Hides itself
 * entirely when there is no data at all.
 */
export default function RoundtableCard({ projectId, latestRealtime, replayHref }: RoundtableCardProps) {
  const [backfill, setBackfill] = useState<CollabMessage[]>([]);

  useEffect(() => {
    let cancelled = false;
    void listCollaborations(projectId, undefined, "-created_at")
      .then((messages) => {
        if (cancelled) return;
        setBackfill(messages);
      })
      .catch(() => {
        /* no persisted collaboration data — realtime feed still populates the card */
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  const entries = useMemo<DisplayEntry[]>(() => {
    const backfillEntries: DisplayEntry[] = backfill
      .filter((m) => !humanizeCollabContent(m.content).structured)
      .map((m) => ({
        key: `backfill-${m.id}`,
        agent: m.agentNo,
        content: m.content,
        isDecision: m.tag === "decision",
      }));

    let merged = backfillEntries;
    if (latestRealtime) {
      const realtimeEntry: DisplayEntry = {
        key: `realtime-${latestRealtime.senderAgentId}-${latestRealtime.content}`,
        agent: latestRealtime.senderRole,
        content: latestRealtime.content,
        isDecision: false,
      };
      const deduped = backfillEntries.filter(
        (e) => e.agent !== realtimeEntry.agent || e.content !== realtimeEntry.content,
      );
      merged = [realtimeEntry, ...deduped];
    }

    return merged.slice(0, 3);
  }, [backfill, latestRealtime]);

  const roundNumber = useMemo(() => {
    if (backfill.length === 0) return null;
    return Math.max(...backfill.map((m) => m.innerRoundNumber));
  }, [backfill]);

  if (entries.length === 0) return null;

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <span className={styles.headerLeft}>
          <span className={styles.dot} />
          <span className={styles.title}>
            圆桌协作进行中{roundNumber != null ? ` · 第 ${roundNumber} 轮` : ""}
          </span>
        </span>
        <Link to={replayHref} className={styles.link}>
          旁听全程 →
        </Link>
      </div>
      <div className={styles.body}>
        {entries.map((e) => (
          <p key={e.key} className={styles.line}>
            {e.isDecision && <span className={styles.decisionTag}>【决策】</span>}
            {e.agent} :{truncate(e.content, 80)}
          </p>
        ))}
      </div>
    </div>
  );
}
