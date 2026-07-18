export interface Milestone {
  key: string;
  agentName: string | null;
  text: string;
  tone: "done" | "active" | "info";
  at: number;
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
  text: (agentName: string | null) => string;
}

const RULES: Record<string, MilestoneRule> = {
  execution_started: { tone: "info", text: () => "团队已开工" },
  agent_started: { tone: "active", text: (a) => `${a ?? "Agent"} 开始工作` },
  agent_completed: { tone: "done", text: (a) => `${a ?? "Agent"} 完成了当前任务` },
  agent_error: { tone: "info", text: (a) => `${a ?? "Agent"} 遇到问题,正在重试` },
  artifact_created: { tone: "done", text: (a) => `${a ?? "团队"} 产出了新文件` },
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
 * Prefers ``currentTask`` (already human-readable Chinese written by the
 * backend, e.g. "共识完成,正在规划任务图…"); falls back to a phase bucket when
 * it's empty. Returns null when neither yields text.
 */
export function seedMilestoneFromProgress(
  progress: ProgressSeedInput | null | undefined,
  now: number = Date.now(),
): Milestone | null {
  if (!progress) return null;
  const task = (progress.currentTask ?? "").trim();
  const phase = (progress.currentPhase ?? "").trim();
  const text = task || (phase ? phaseToText(phase) : "");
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
  _seq += 1;
  return {
    key: `${eventType}-${now}-${_seq}`,
    agentName,
    text: rule.text(agentName),
    tone: rule.tone,
    at: now,
  };
}
