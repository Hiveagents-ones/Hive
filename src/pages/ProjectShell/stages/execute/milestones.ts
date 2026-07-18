export interface Milestone {
  key: string;
  agentName: string | null;
  text: string;
  tone: "done" | "active" | "info";
  at: number;
  /** Artifact file name for backfilled artifact milestones, used to render a chip. */
  fileName?: string | null;
}

const IGNORED_EVENTS = new Set([
  "heartbeat",
  "connected",
  "agent_thinking",
  "agent_thinking_delta",
  "collaboration_message",
  "topology_update",
]);

interface MilestoneRule {
  tone: Milestone["tone"];
  text: (agentName: string | null, detail: EventDetail) => string;
}

/** Extra fields forwarded alongside agent_name to render task/file detail. */
interface EventDetail {
  task?: string | null;
  fileName?: string | null;
}

const TASK_TRUNCATE_LEN = 60;

function truncate(text: string, len: number): string {
  return text.length > len ? `${text.slice(0, len)}…` : text;
}

const RULES: Record<string, MilestoneRule> = {
  execution_started: { tone: "info", text: () => "团队已开工" },
  agent_started: {
    tone: "active",
    text: (a, d) =>
      d.task
        ? `${a ?? "Agent"} 开始:${truncate(d.task, TASK_TRUNCATE_LEN)}`
        : `${a ?? "Agent"} 开始工作`,
  },
  agent_completed: {
    tone: "done",
    text: (a, d) =>
      d.task
        ? `${a ?? "Agent"} 完成了:${truncate(d.task, TASK_TRUNCATE_LEN)}`
        : `${a ?? "Agent"} 完成了当前任务`,
  },
  agent_error: { tone: "info", text: (a) => `${a ?? "Agent"} 遇到问题,正在重试` },
  artifact_created: {
    tone: "done",
    text: (a, d) => (d.fileName ? `${a ?? "团队"} 产出了 ${d.fileName}` : `${a ?? "团队"} 产出了新文件`),
  },
  requirement_changed: { tone: "info", text: () => "需求进度更新" },
  round_completed: { tone: "info", text: () => "本轮工作完成,进入验收" },
  execution_completed: { tone: "info", text: () => "执行完成" },
  execution_failed: { tone: "info", text: () => "本轮未达标,自动返工中" },
  delivery_ready: { tone: "done", text: () => "交付物已就绪" },
};

/**
 * Map a machine phase tag to a human-readable one-liner.
 *
 * Uses prefix buckets (not exact matches) because ``current_phase`` has 30+
 * granular variants (``consensus_r1`` … ``consensus_r5_5``, ``acceptance_ux`` …)
 * that keep growing; prefix matching degrades gracefully for new variants.
 * Terminal states are checked first, then prefixes.
 */
export function phaseToText(phase: string): string {
  const p = (phase || "").toLowerCase();
  if (!p) return "AI 团队工作中…";
  if (p === "completed") return "已完成";
  if (p === "failed") return "执行遇到问题";
  if (p.startsWith("consensus")) return "团队圆桌共识中…";
  if (p.startsWith("task_graph") || p === "planning") return "正在规划任务图…";
  if (p === "executing" || p === "agents_running") return "AI 团队开发中…";
  if (p.startsWith("acceptance")) return "自动验收中…";
  if (p === "merging" || p === "committing" || p === "finalizing")
    return "正在合并与收尾…";
  if (p === "queued" || p === "launching" || p.startsWith("ecs_"))
    return "正在启动云端工作环境…";
  return "AI 团队工作中…";
}

/** Minimal ExecutionProgress shape needed to seed the current-state milestone. */
export interface ProgressSeedInput {
  currentPhase?: string | null;
  currentTask?: string | null;
  currentAgent?: string | null;
  updatedAt?: string | null;
}

/**
 * Build a single "current activity" milestone from ExecutionProgress, used to
 * backfill the feed on mount so a mid-execution join isn't blank.
 *
 * Prefers ``currentTask`` when it contains Chinese characters (i.e. it's the
 * human-readable text the backend sometimes writes, e.g.
 * "共识完成,正在规划任务图…"); backend also writes raw English machine strings
 * for this field (e.g. "Board execution started for 2 agent(s)") which are
 * not fit to show verbatim, so those fall back to a Chinese phase bucket.
 * Returns null when neither yields text.
 */
const CJK_RE = /[一-鿿]/;

export function seedMilestoneFromProgress(
  progress: ProgressSeedInput | null | undefined,
  now: number = Date.now(),
): Milestone | null {
  if (!progress) return null;
  const task = (progress.currentTask ?? "").trim();
  const phase = (progress.currentPhase ?? "").trim();
  const text = (task && CJK_RE.test(task) ? task : "") || (phase ? phaseToText(phase) : "");
  if (!text) return null;
  const parsed = progress.updatedAt ? Date.parse(progress.updatedAt) : NaN;
  const at = Number.isNaN(parsed) ? now : parsed;
  return {
    key: `progress-seed-${at}`,
    agentName: (progress.currentAgent ?? "").trim() || null,
    text,
    tone: "active",
    at,
  };
}

/** Minimal artifact shape needed to synthesize a backfilled "produced file" milestone. */
export interface BackfillArtifactInput {
  file_name: string;
  author_agent_name: string;
  created_at: string;
}

/** Minimal collaboration message shape needed to synthesize a backfilled decision milestone. */
export interface BackfillCollabInput {
  content: string;
  agentNo: string;
  tag: string;
  createdAt: string;
}

/**
 * Synthesize historical activity-feed milestones from artifacts and
 * collaboration messages, for backfilling the feed when a page load (or
 * mid-execution join) has no realtime history to show.
 *
 * Artifacts become ``done`` "produced {file_name}" milestones. Collaboration
 * messages tagged ``decision`` become ``info`` "达成决策:..." milestones
 * (content truncated to 40 chars); ``discussion``/``output`` tagged messages
 * are dropped — they're too noisy for the feed. Results are merged and
 * sorted newest-first, capped at ``limit`` (default 20).
 */
export function synthesizeBackfill(
  artifacts: BackfillArtifactInput[],
  collabs: BackfillCollabInput[],
  limit: number = 20,
): Milestone[] {
  const items: Milestone[] = [];

  for (const a of artifacts) {
    const parsed = Date.parse(a.created_at);
    items.push({
      key: `backfill-artifact-${a.file_name}-${a.created_at}`,
      agentName: a.author_agent_name || null,
      text: `产出了 ${a.file_name}`,
      tone: "done",
      at: Number.isNaN(parsed) ? 0 : parsed,
      fileName: a.file_name,
    });
  }

  for (const c of collabs) {
    if (c.tag !== "decision") continue;
    const parsed = Date.parse(c.createdAt);
    items.push({
      key: `backfill-collab-${c.agentNo}-${c.createdAt}`,
      agentName: c.agentNo || null,
      text: `达成决策:${c.content.slice(0, 40)}`,
      tone: "info",
      at: Number.isNaN(parsed) ? 0 : parsed,
    });
  }

  items.sort((a, b) => b.at - a.at);
  return items.slice(0, limit);
}

/**
 * Format a timestamp as a short Chinese relative-time string ("刚刚",
 * "N 分钟前", "N 小时前"), used by the activity feed rows.
 */
export function formatRelativeTime(at: number, now: number = Date.now()): string {
  const diffMin = Math.floor((now - at) / 60000);
  if (diffMin < 1) return "刚刚";
  if (diffMin < 60) return `${diffMin} 分钟前`;
  return `${Math.floor(diffMin / 60)} 小时前`;
}

let _seq = 0;

export function milestoneFromEvent(
  eventType: string,
  data: Record<string, unknown>,
  now: number = Date.now(),
): Milestone | null {
  if (IGNORED_EVENTS.has(eventType)) return null;
  const rule = RULES[eventType];
  if (!rule) return null;
  const agentName =
    typeof data.agent_name === "string" ? data.agent_name : null;
  const task = typeof data.task === "string" ? data.task : null;
  const fileName = typeof data.file_name === "string" ? data.file_name : null;
  _seq += 1;
  return {
    key: `${eventType}-${now}-${_seq}`,
    agentName,
    text: rule.text(agentName, { task, fileName }),
    tone: rule.tone,
    at: now,
    ...(fileName ? { fileName } : {}),
  };
}
