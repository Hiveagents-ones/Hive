import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { listCollaborations, type CollabMessage } from "@/api/collab";
import type { CollaborationEvent } from "@/api/execution";
import { MarkdownText } from "@/components/MarkdownText/MarkdownText";
import { humanizeCollabContent } from "./collabText";
import { phaseToSegment } from "./TrustHeader";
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
  createdAt?: string;
}

/** Human-readable label + swatch styling for a viewpoint tag badge. */
const TAG_META: Record<string, { label: string; className: string }> = {
  decision: { label: "决策", className: "tagDecision" },
  output: { label: "产出", className: "tagOutput" },
  discussion: { label: "讨论", className: "tagDiscussion" },
};

/** Formats an ISO timestamp as "HH:MM"; returns empty string if unparsable. */
function formatTime(iso: string | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${hh}:${mm}`;
}

export interface RoundtableCardProps {
  projectId: number | string;
  latestRealtime: CollaborationEvent | null;
  replayHref: string;
  /** Current round phase; past the consensus segment the card renders its concluded state. */
  phase?: string;
}

/**
 * Roundtable collaboration card: backfills recent persisted collaboration
 * messages on mount, merges in the latest realtime message (deduplicated),
 * and renders a card-structured summary — header/round, participant chips,
 * up to two viewpoint sub-cards, an AA moderator region, and a topic
 * progress bar. Hides itself entirely when there is no data at all.
 */
export default function RoundtableCard({ projectId, latestRealtime, replayHref, phase = "" }: RoundtableCardProps) {
  const [backfill, setBackfill] = useState<CollabMessage[]>([]);
  const [detailMessage, setDetailMessage] = useState<UnifiedMessage | null>(null);
  const agentNames = useAgentNames(String(projectId));
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!detailMessage) return;
    closeButtonRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setDetailMessage(null);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [detailMessage]);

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
      createdAt: m.createdAt,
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
      if (!m.agent) continue;
      const displayName = resolveAgentName(agentNames, m.agent);
      if (seen.has(displayName)) continue;
      seen.add(displayName);
      result.push(displayName);
      if (result.length >= 6) break;
    }
    return result;
  }, [agentNames, merged]);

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
  const concluded = phaseToSegment(phase) > 0;
  const roundSuffix = hasPhase
    ? concluded
      ? ` · 共 ${maxPhaseIndex} 轮`
      : ` · 第 ${maxPhaseIndex} / ${TOTAL_PHASES} 轮`
    : legacyRoundNumber != null
      ? concluded
        ? ` · 共 ${legacyRoundNumber} 轮`
        : ` · 第 ${legacyRoundNumber} 轮`
      : "";

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <span className={styles.headerLeft}>
          <span className={concluded ? styles.dotConcluded : styles.dot} />
          <span className={styles.title}>
            {concluded ? "圆桌会议已结束" : "圆桌会议进行中"}
            {roundSuffix}
          </span>
        </span>
        <Link to={replayHref} className={styles.link}>
          {concluded ? "查看回放 →" : "旁听全程 →"}
        </Link>
      </div>

      {participants.length > 0 && (
        <div className={styles.participantsRow}>
          <span className={styles.sectionLabel}>参与讨论</span>
          <div className={styles.chips}>
            {participants.map((agent, index) => (
              <span key={agent} className={styles.chip}>
                <span className={styles.chipDot} style={{ background: participantColor(index) }} />
                <span className={styles.chipName}>{agent}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {!concluded && viewpoints.length > 0 && (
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
                  <button
                    type="button"
                    className={styles.detailButton}
                    onClick={() => setDetailMessage(v)}
                  >
                    详情
                  </button>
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
            <span className={styles.managerTitle}>
              {concluded ? "AA 主持人 · 会议结论" : "AA 主持人 · 正在归纳"}
            </span>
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
              const segClass = concluded
                ? styles.progressDone
                : step < maxPhaseIndex
                  ? styles.progressDone
                  : step === maxPhaseIndex
                    ? styles.progressCurrent
                    : styles.progressFuture;
              return <span key={step} className={`${styles.progressSegment} ${segClass}`} />;
            })}
          </div>
          <span className={styles.progressLabel}>
            {decisionCount > 0
              ? `已达成 ${decisionCount} 项共识`
              : concluded
                ? "会议已结束"
                : "讨论进行中"}
          </span>
        </div>
      )}

      {detailMessage && (
        <div className={styles.modalOverlay} onClick={() => setDetailMessage(null)}>
          <div
            className={styles.modalDialog}
            role="dialog"
            aria-modal="true"
            onClick={(event) => event.stopPropagation()}
          >
            <div className={styles.modalHeader}>
              <span
                className={styles.modalDot}
                style={{
                  background: participantColor(
                    Math.max(participants.indexOf(detailMessage.agent), 0),
                  ),
                }}
              />
              <span className={styles.modalName}>{resolveAgentName(agentNames, detailMessage.agent)}</span>
              {detailMessage.tag && TAG_META[detailMessage.tag] && (
                <span className={`${styles.modalTag} ${styles[TAG_META[detailMessage.tag].className]}`}>
                  {TAG_META[detailMessage.tag].label}
                </span>
              )}
              <button
                type="button"
                className={styles.modalClose}
                onClick={() => setDetailMessage(null)}
                ref={closeButtonRef}
                aria-label="关闭"
              >
                ×
              </button>
            </div>
            {detailMessage.createdAt && (
              <div className={styles.modalTime}>{formatTime(detailMessage.createdAt)}</div>
            )}
            <MarkdownText className={styles.modalBody} text={detailMessage.content} />
          </div>
        </div>
      )}
    </div>
  );
}
