import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { ChevronDown, ChevronRight } from "lucide-react";
import { fetchCollaborationsPage, type CollabMessage } from "@/api/collab";
import { MarkdownText } from "@/components/MarkdownText/MarkdownText";
import { humanizeCollabContent } from "../collabText";
import { useAgentNames, resolveAgentName } from "../useAgentNames";
import {
  buildTimeline,
  decisionMarkers,
  phaseColor,
  phaseTopic,
  playheadIndex,
} from "./replayTimeline";
import SubpageChrome from "./SubpageChrome";
import styles from "./ReplayPage.module.css";

const MAX_PAGES = 10;
const MAX_MESSAGES = 200;
const SPEEDS = [1, 2, 4] as const;
const TICK_MS = 250;

/**
 * Fetch all collaboration messages for a project, ascending by createdAt.
 *
 * Follows the DRF `next` cursor rather than assuming a fixed server page
 * size, so an exact-multiple total count doesn't overrun into a 404 on the
 * next page. Bounded by MAX_PAGES to cap worst-case history size. Any fetch
 * error is swallowed after keeping whichever pages already loaded (partial
 * results are still useful), with `error` reported for empty-state display.
 */
async function fetchAllCollaborations(projectId: string): Promise<{
  messages: CollabMessage[];
  truncated: boolean;
  error: boolean;
}> {
  const all: CollabMessage[] = [];
  let error = false;
  let page: number | undefined = 1;
  let pagesFetched = 0;
  while (page !== undefined && pagesFetched < MAX_PAGES) {
    try {
      const { results, next } = await fetchCollaborationsPage(projectId, undefined, "created_at", page);
      all.push(...results);
      pagesFetched += 1;
      if (!next) break;
      page += 1;
    } catch {
      error = true;
      break;
    }
  }
  const truncated = all.length > MAX_MESSAGES;
  return { messages: truncated ? all.slice(0, MAX_MESSAGES) : all, truncated, error };
}

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mm = Math.floor(totalSec / 60)
    .toString()
    .padStart(2, "0");
  const ss = (totalSec % 60).toString().padStart(2, "0");
  return `${mm}:${ss}`;
}

function tagLabel(tag: CollabMessage["tag"]): string {
  if (tag === "output") return "产出";
  if (tag === "decision") return "决策";
  return "讨论";
}

function tagBadgeClass(tag: CollabMessage["tag"]): string {
  if (tag === "output") return styles.badgeOutput;
  if (tag === "decision") return styles.badgeDecision;
  return styles.badgeDiscussion;
}

/** ReplayPage - decision replay: plays back a project's collaboration history with a timeline scrubber. */
export default function ReplayPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const agentNames = useAgentNames(projectId ?? "");
  const [messages, setMessages] = useState<CollabMessage[]>([]);
  const [truncated, setTruncated] = useState(false);
  const [fetchError, setFetchError] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [offsetMs, setOffsetMs] = useState(0);
  const [collapsedRounds, setCollapsedRounds] = useState<ReadonlySet<number>>(new Set());
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!projectId) return;
    void fetchAllCollaborations(projectId).then(({ messages: msgs, truncated: wasTruncated, error }) => {
      setMessages(msgs);
      setTruncated(wasTruncated);
      setFetchError(error);
      // Default view = the latest state: playhead parked at the end (all
      // messages revealed) and only the newest round expanded.
      const loaded = buildTimeline(msgs);
      setOffsetMs(Math.max(0, loaded.endMs - loaded.startMs));
      setCollapsedRounds(new Set(loaded.rounds.slice(0, -1).map((r) => r.round)));
    });
  }, [projectId]);

  const timeline = useMemo(() => buildTimeline(messages), [messages]);
  const flatMessages = useMemo(() => timeline.rounds.flatMap((r) => r.items), [timeline]);
  const durationMs = Math.max(0, timeline.endMs - timeline.startMs);
  const markers = useMemo(() => decisionMarkers(timeline), [timeline]);

  // Unique (color, topic) pairs of the phases actually present, in round order.
  const legendPhases = useMemo(() => {
    const seen = new Set<string>();
    const result: { color: string; label: string }[] = [];
    for (const round of timeline.rounds) {
      if (!round.phase) continue;
      const color = phaseColor(round.phase);
      const label = phaseTopic(round.phase);
      const key = `${color}:${label}`;
      if (seen.has(key)) continue;
      seen.add(key);
      result.push({ color, label });
    }
    return result;
  }, [timeline.rounds]);

  // Accordion behavior: expanding a round collapses every other round;
  // collapsing the open round is allowed (all groups closed).
  const toggleRound = useCallback(
    (round: number) => {
      setCollapsedRounds((prev) => {
        if (prev.has(round)) {
          return new Set(timeline.rounds.filter((r) => r.round !== round).map((r) => r.round));
        }
        return new Set([...prev, round]);
      });
    },
    [timeline.rounds],
  );

  useEffect(() => {
    if (!playing) {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      return;
    }
    timerRef.current = setInterval(() => {
      setOffsetMs((prev) => {
        const next = prev + TICK_MS * speed;
        if (next >= durationMs) {
          setPlaying(false);
          return durationMs;
        }
        return next;
      });
    }, TICK_MS);
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [playing, speed, durationMs]);

  const visibleCount = playheadIndex(offsetMs, flatMessages);

  const currentRoundIdx = useMemo(() => {
    if (flatMessages.length === 0) return 0;
    const currentMsg = flatMessages[Math.max(0, visibleCount - 1)];
    const idx = timeline.rounds.findIndex((r) => r.items.includes(currentMsg));
    return idx >= 0 ? idx : 0;
  }, [flatMessages, visibleCount, timeline.rounds]);

  const handleSeek = useCallback(
    (event: React.MouseEvent<HTMLDivElement>) => {
      const rect = event.currentTarget.getBoundingClientRect();
      const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
      setOffsetMs(Math.round(ratio * durationMs));
    },
    [durationMs],
  );

  const cycleSpeed = useCallback(() => {
    setSpeed((prev) => {
      const idx = SPEEDS.indexOf(prev);
      return SPEEDS[(idx + 1) % SPEEDS.length];
    });
  }, []);

  const progressRatio = durationMs > 0 ? offsetMs / durationMs : 0;

  return (
    <SubpageChrome
      title="完整日志"
      right={
        <span className={styles.roundIndicator}>
          决策回放 · 第 {timeline.rounds.length === 0 ? 0 : currentRoundIdx + 1}/{timeline.rounds.length} 轮
        </span>
      }
    >
      {truncated && <div className={styles.truncatedNotice}>仅展示前 {MAX_MESSAGES} 条</div>}
      <div className={styles.playbar}>
        <button
          type="button"
          className={styles.playButton}
          data-testid="replay-play-toggle"
          onClick={() => {
            // Pressing play while parked at the end restarts from the top.
            if (!playing && durationMs > 0 && offsetMs >= durationMs) setOffsetMs(0);
            setPlaying((p) => !p);
          }}
          disabled={flatMessages.length === 0}
        >
          {playing ? "⏸" : "▶"}
        </button>
        <div className={styles.track} data-testid="replay-track" onClick={handleSeek}>
          <div className={styles.trackFilled} style={{ width: `${progressRatio * 100}%` }} />
          {markers.map((marker) => (
            <span
              key={marker.id}
              data-testid="replay-keynode"
              className={styles.keyNode}
              style={{ left: `${marker.ratio * 100}%`, background: marker.color }}
              title={`关键决策 · ${marker.title}`}
            />
          ))}
        </div>
        <span className={styles.clock}>
          {formatClock(offsetMs)} / {formatClock(durationMs)}
        </span>
        <button type="button" className={styles.speedButton} onClick={cycleSpeed}>
          {speed}×
        </button>
      </div>

      {legendPhases.length > 0 && (
        <div className={styles.legend}>
          <span className={styles.legendLabel}>阶段</span>
          {legendPhases.map((p) => (
            <span key={`${p.color}:${p.label}`} className={styles.legendItem}>
              <span className={styles.legendDiamond} style={{ background: p.color }} />
              {p.label}
            </span>
          ))}
          {markers.length > 0 && (
            <>
              <span className={styles.legendDivider} />
              <span className={styles.legendItem}>
                <span className={`${styles.legendDiamond} ${styles.legendKeyNode}`} />
                关键决策节点
              </span>
            </>
          )}
        </div>
      )}

      {flatMessages.length === 0 && (
        <div className={styles.empty}>
          {fetchError ? "加载协作记录失败" : "暂无协作记录"}
        </div>
      )}

      <div className={styles.body}>
        {timeline.rounds.map((round) => {
          const isCollapsed = collapsedRounds.has(round.round);
          return (
          <div key={round.round} className={styles.roundSection}>
            <button
              type="button"
              className={styles.roundHeader}
              data-testid="replay-round-toggle"
              onClick={() => toggleRound(round.round)}
              aria-expanded={!isCollapsed}
            >
              <span
                className={styles.roundDiamond}
                style={{ background: phaseColor(round.phase) }}
              />
              <span className={styles.roundTitle}>{round.title}</span>
              <span className={styles.roundMeta}>
                {isCollapsed ? `${round.items.length} 条 · 已折叠` : `${round.items.length} 条`}
                {isCollapsed ? (
                  <ChevronRight size={14} className={styles.roundChevron} />
                ) : (
                  <ChevronDown size={14} className={styles.roundChevron} />
                )}
              </span>
            </button>
            {!isCollapsed && round.items.map((item) => {
              const globalIdx = flatMessages.indexOf(item);
              const revealed = globalIdx < visibleCount;
              const humanized = humanizeCollabContent(item.content);
              return (
                <div
                  key={item.id}
                  data-testid="replay-item"
                  className={styles.item}
                  style={{ opacity: revealed ? 1 : 0.25 }}
                >
                  <span className={styles.itemTime}>
                    {new Date(item.createdAt).toISOString().slice(11, 16)}
                  </span>
                  <span className={styles.itemAgent}>{resolveAgentName(agentNames, item.agentNo)}</span>
                  <span className={`${styles.badge} ${tagBadgeClass(item.tag)}`}>
                    {tagLabel(item.tag)}
                  </span>
                  {humanized.structured ? (
                    <div
                      className={styles.itemContent}
                      style={{ fontSize: "13px", color: "#9cacc9" }}
                    >
                      {humanized.text}
                    </div>
                  ) : (
                    <MarkdownText className={styles.itemContent} text={humanized.text} />
                  )}
                </div>
              );
            })}
          </div>
          );
        })}
      </div>
    </SubpageChrome>
  );
}
