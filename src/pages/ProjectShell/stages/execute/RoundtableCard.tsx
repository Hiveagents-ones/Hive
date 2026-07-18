import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { listCollaborations, type CollabMessage } from "@/api/collab";
import type { CollaborationEvent } from "@/api/execution";
import { MarkdownText } from "@/components/MarkdownText/MarkdownText";
import { humanizeCollabContent } from "./collabText";
import { useAgentNames, resolveAgentName } from "./useAgentNames";
import styles from "./RoundtableCard.module.css";

/** Known consensus/planning sub-round sequence, in chronological order. */
const PHASE_ORDER = [
  "consensus_r1",
  "consensus_r2",
  "consensus_r3",
  "consensus_r3_final",
  "consensus_r4",
  "planning",
];

const TOTAL_PHASES = 6;

/** Sender names recognized as the AA moderator. */
const MANAGER_NAMES = ["manager", "Manager", "AA"];

/** Chip / dot color cycle for distinct participants, applied by first-seen order. */
const PARTICIPANT_COLORS = ["#0da5aa", "#808A80", "#D4A020", "#e32019"];

function participantColor(index: number): string {
  return PARTICIPANT_COLORS[index % PARTICIPANT_COLORS.length];
}

interface UnifiedMessage {
  key: string;
  agent: string;
  content: string;
  tag?: string;
}

export interface RoundtableCardProps {
  projectId: number | string;
  latestRealtime: CollaborationEvent | null;
  replayHref: string;
}

/**
 * Roundtable collaboration card: backfills recent persisted collaboration
 * messages on mount, merges in the latest realtime message (deduplicated),
 * and renders a card-structured summary — header/round, participant chips,
 * up to two viewpoint sub-cards, an AA moderator region, and a topic
 * progress bar. Hides itself entirely when there is no data at all.
 */
export default function RoundtableCard({ projectId, latestRealtime, replayHref }: RoundtableCardProps) {
  const [backfill, setBackfill] = useState<CollabMessage[]>([]);
  const agentNames = useAgentNames(String(projectId));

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

  const merged = useMemo<UnifiedMessage[]>(() => {
    const backfillUnified: UnifiedMessage[] = backfill.map((m) => ({
      key: `backfill-${m.id}`,
      agent: m.agentNo,
      content: m.content,
      tag: m.tag,
    }));

    if (!latestRealtime) return backfillUnified;

    const realtimeUnified: UnifiedMessage = {
      key: `realtime-${latestRealtime.senderAgentId}-${latestRealtime.content}`,
      agent: latestRealtime.senderRole,
      content: latestRealtime.content,
    };
    const deduped = backfillUnified.filter(
      (e) => e.agent !== realtimeUnified.agent || e.content !== realtimeUnified.content,
    );
    return [realtimeUnified, ...deduped];
  }, [backfill, latestRealtime]);

  const participants = useMemo(() => {
    const seen = new Set<string>();
    const result: string[] = [];
    for (const m of merged) {
      if (!m.agent || seen.has(m.agent)) continue;
      seen.add(m.agent);
      result.push(m.agent);
      if (result.length >= 6) break;
    }
    return result;
  }, [merged]);

  const viewpoints = useMemo(() => {
    return merged.filter((m) => !humanizeCollabContent(m.content).structured).slice(0, 2);
  }, [merged]);

  const managerMessage = useMemo(() => {
    return merged.find((m) => MANAGER_NAMES.includes(m.agent)) ?? null;
  }, [merged]);

  const decisionCount = useMemo(() => merged.filter((m) => m.tag === "decision").length, [merged]);

  const maxPhaseIndex = useMemo(() => {
    let max = 0;
    for (const m of backfill) {
      const idx = m.phase ? PHASE_ORDER.indexOf(m.phase) : -1;
      if (idx >= 0 && idx + 1 > max) max = idx + 1;
    }
    return max;
  }, [backfill]);

  const legacyRoundNumber = useMemo(() => {
    if (backfill.length === 0) return null;
    return Math.max(...backfill.map((m) => m.innerRoundNumber));
  }, [backfill]);

  if (merged.length === 0) return null;

  const hasPhase = maxPhaseIndex > 0;

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <span className={styles.headerLeft}>
          <span className={styles.dot} />
          <span className={styles.title}>
            圆桌会议进行中
            {hasPhase
              ? ` · 第 ${maxPhaseIndex} / ${TOTAL_PHASES} 轮`
              : legacyRoundNumber != null
                ? ` · 第 ${legacyRoundNumber} 轮`
                : ""}
          </span>
        </span>
        <Link to={replayHref} className={styles.link}>
          旁听全程 →
        </Link>
      </div>

      {participants.length > 0 && (
        <div className={styles.participantsRow}>
          <span className={styles.sectionLabel}>参与讨论</span>
          <div className={styles.chips}>
            {participants.map((agent, index) => (
              <span key={agent} className={styles.chip}>
                <span className={styles.chipDot} style={{ background: participantColor(index) }} />
                <span className={styles.chipName}>{resolveAgentName(agentNames, agent)}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {viewpoints.length > 0 && (
        <div className={styles.viewpointsRow}>
          {viewpoints.map((v) => {
            const participantIndex = participants.indexOf(v.agent);
            const color = participantColor(participantIndex < 0 ? 0 : participantIndex);
            return (
              <div
                key={v.key}
                className={styles.viewpointCard}
                style={viewpoints.length === 1 ? { width: "50%" } : undefined}
              >
                <div className={styles.viewpointHeader}>
                  <span className={styles.viewpointDot} style={{ background: color }} />
                  <span className={styles.viewpointName}>{resolveAgentName(agentNames, v.agent)}</span>
                </div>
                <MarkdownText className={styles.viewpointBody} text={v.content} />
              </div>
            );
          })}
        </div>
      )}

      {managerMessage && (
        <div className={styles.managerRegion}>
          <div className={styles.managerHeader}>
            <span className={styles.managerDot} />
            <span className={styles.managerTitle}>AA 主持人 · 正在归纳</span>
          </div>
          <MarkdownText className={styles.managerBody} text={managerMessage.content} />
        </div>
      )}

      {hasPhase && (
        <div className={styles.progressRow}>
          <span className={styles.sectionLabel}>议题进度</span>
          <div className={styles.progressBars}>
            {Array.from({ length: TOTAL_PHASES }, (_, i) => {
              const step = i + 1;
              const segClass =
                step < maxPhaseIndex
                  ? styles.progressDone
                  : step === maxPhaseIndex
                    ? styles.progressCurrent
                    : styles.progressFuture;
              return <span key={step} className={`${styles.progressSegment} ${segClass}`} />;
            })}
          </div>
          <span className={styles.progressLabel}>
            {decisionCount > 0 ? `已达成 ${decisionCount} 项共识` : "讨论进行中"}
          </span>
        </div>
      )}
    </div>
  );
}
