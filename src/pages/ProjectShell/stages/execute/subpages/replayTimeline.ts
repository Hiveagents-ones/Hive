import type { CollabMessage } from "@/api/collab";

export interface TimelineRound {
  round: number;
  title: string;
  items: CollabMessage[];
}

export interface Timeline {
  rounds: TimelineRound[];
  startMs: number;
  endMs: number;
}

const DECISION_KEYWORDS = /决策|决定|采用|锁定/;

const PHASE_TOPICS: Record<string, string> = {
  consensus_r1: "发起讨论",
  consensus_r2: "方案综合",
  consensus_r3: "分歧与权衡",
  consensus_r3_final: "达成共识",
  consensus_r4: "任务规划",
  planning: "任务图规划",
};

/** Map a non-empty phase value to its display topic; unmapped phases fall back to "讨论". */
function phaseTopic(phase: string): string {
  return PHASE_TOPICS[phase] ?? "讨论";
}

/**
 * Reclassify a discussion-tagged message as "decision" when its content
 * matches a decision keyword. Only used as a fallback heuristic for legacy
 * data where every message was tagged "discussion" (i.e. tags were never
 * meaningfully assigned).
 */
function heuristicTag(msg: CollabMessage): CollabMessage["tag"] {
  if (DECISION_KEYWORDS.test(msg.content)) return "decision";
  return "discussion";
}

/**
 * Build a replay timeline from persisted collaboration messages.
 *
 * Messages are sorted ascending by createdAt, then grouped by
 * innerRoundNumber into ordered rounds titled "第 N 轮". When every message
 * in the input carries the legacy "discussion" tag, a content-based
 * heuristic reclassifies obvious decision messages so the replay still
 * distinguishes decisions on old data.
 *
 * @param msgs - Collaboration messages for a project (any order).
 * @returns Timeline - grouped rounds plus the overall start/end timestamps
 *   (in epoch ms) spanning the sorted messages. Both are 0 when msgs is empty.
 */
export function buildTimeline(msgs: CollabMessage[]): Timeline {
  if (msgs.length === 0) {
    return { rounds: [], startMs: 0, endMs: 0 };
  }

  const sorted = [...msgs].sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));

  const allDiscussion = sorted.every((m) => m.tag === "discussion");
  const effective = allDiscussion
    ? sorted.map((m) => ({ ...m, tag: heuristicTag(m) }))
    : sorted;

  const hasPhaseData = effective.some((m) => !!m.phase);

  let rounds: TimelineRound[];
  if (hasPhaseData) {
    // Group by phase, in first-appearance order. Messages with an empty
    // phase (mixed legacy rows) fall into their own "讨论" bucket keyed by
    // the empty string so they don't collide with a mapped phase.
    const phaseOrder: string[] = [];
    const phaseMap = new Map<string, CollabMessage[]>();
    for (const msg of effective) {
      const key = msg.phase ?? "";
      const bucket = phaseMap.get(key);
      if (bucket) {
        bucket.push(msg);
      } else {
        phaseOrder.push(key);
        phaseMap.set(key, [msg]);
      }
    }
    rounds = phaseOrder.map((phase, idx) => ({
      round: idx + 1,
      title: `第 ${idx + 1} 轮 · ${phaseTopic(phase)}`,
      items: phaseMap.get(phase) as CollabMessage[],
    }));
  } else {
    const roundMap = new Map<number, CollabMessage[]>();
    for (const msg of effective) {
      const bucket = roundMap.get(msg.innerRoundNumber);
      if (bucket) {
        bucket.push(msg);
      } else {
        roundMap.set(msg.innerRoundNumber, [msg]);
      }
    }

    rounds = [...roundMap.keys()]
      .sort((a, b) => a - b)
      .map((round) => ({
        round,
        title: `第 ${round} 轮`,
        items: roundMap.get(round) as CollabMessage[],
      }));
  }

  return {
    rounds,
    startMs: Date.parse(sorted[0].createdAt),
    endMs: Date.parse(sorted[sorted.length - 1].createdAt),
  };
}

/**
 * Determine how many messages of a sorted, ascending message list should be
 * visible at a given virtual playback offset.
 *
 * @param nowOffsetMs - Elapsed virtual time since the first message, in ms.
 *   Values below 0 clamp to 0 messages visible.
 * @param msgs - Messages sorted ascending by createdAt (e.g. from
 *   buildTimeline's flattened rounds).
 * @returns `number` - Count of messages whose offset from the first message
 *   is <= nowOffsetMs (i.e. the index to slice/reveal up to, exclusive).
 */
export function playheadIndex(nowOffsetMs: number, msgs: CollabMessage[]): number {
  if (msgs.length === 0) return 0;
  if (nowOffsetMs < 0) return 0;
  const startMs = Date.parse(msgs[0].createdAt);
  let count = 0;
  for (const msg of msgs) {
    const offset = Date.parse(msg.createdAt) - startMs;
    if (offset <= nowOffsetMs) {
      count += 1;
    } else {
      break;
    }
  }
  return count;
}
