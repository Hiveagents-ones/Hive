/**
 * Translation table for ``ExecutionProgress.current_phase`` SSE phase tags.
 *
 * The backend emits ~40 distinct phase strings across the round lifecycle
 * (preparing → consensus_r1..r5 → executing / fix_round / merging /
 * uploading / acceptance_* → completed). The 5-stage RoundTable indicator
 * only covers the consensus R1–R5 axis; everything past R5 collapses to
 * "all stages done" with no visible signal for what the orchestrator is
 * currently doing (acceptance UX check vs. plan-critique vs. merging
 * artifacts vs. uploading to OSS, etc.).
 *
 * This map is the single source of truth for "what to call the current
 * phase in human-facing UI." Consume from RoundTable header, WorkSpace
 * Manager card, Acceptance Drawer, etc. Unknown phases fall through to
 * ``phaseLabel`` returning ``null`` so callers can decide whether to hide
 * the badge or surface the raw token.
 */
export const PHASE_LABEL: Record<string, string> = {
  // ── Pre-consensus ───────────────────────────────────────────────────
  pending: "排队中",
  init: "初始化",
  round_start: "轮次启动",
  initializing: "初始化",
  queued: "排队中",
  preparing: "正在准备",
  ecs_starting: "启动容器",
  ecs_started: "容器就绪",
  planning: "规划任务图",
  launching: "启动 Agent",

  // ── 5-stage consensus ──────────────────────────────────────────────
  consensus_r1: "R1 开放讨论",
  consensus_r2: "R2 综合",
  consensus_r3: "R3 决议",
  consensus_r3_final: "R3 终稿",
  consensus_r4: "R4 任务分配",
  consensus_r5: "R5 计划评审",
  consensus_r5_5: "R5+ 计划终稿",

  // ── Execution / fix-round ──────────────────────────────────────────
  executing: "执行中",
  working: "执行中",
  fix_round: "增量修复",
  "plan-critique": "对抗循环",
  retrying: "重试",
  self_test: "自检",
  "self-test": "自检",
  "self-test-retry": "自检重试",
  "code-validation": "代码验证",
  "ux-validation": "UX 验证",
  "api-validation": "API 验证",
  "cross-diagnosis": "交叉诊断",
  "verify-fallback": "兜底验证",
  regression_detected: "检出回归",
  requirement_change: "需求变更",
  preview_keepalive: "预览保活",
  cli_activity: "CLI 活动",
  usage_update: "用量更新",

  // ── Acceptance ─────────────────────────────────────────────────────
  acceptance: "验收中",
  accepting: "验收中",
  acceptance_prep: "验收准备",
  "acceptance-prep": "验收准备",
  "acceptance-prep-retry": "验收准备重试",
  acceptance_code: "代码验收",
  acceptance_api: "API 验收",
  acceptance_ux: "UX 验收",
  acceptance_scoring: "验收评分",
  acceptance_done: "验收完成",
  acceptance_error: "验收异常",

  // ── Finalize / delivery ────────────────────────────────────────────
  merging: "合并产物",
  uploading: "上传产物",
  delivery: "交付",
  completed: "已完成",
  failed: "失败",
  cancelled: "已取消",
};

/** Return the Chinese label for a phase tag, or null if unknown.
 *
 * Callers receive ``null`` (not the raw phase) when the phase is missing
 * from the map — this lets the UI hide the badge rather than leak a
 * mysterious internal token to the user.
 */
export function phaseLabel(phase: string | null | undefined): string | null {
  if (!phase) return null;
  const key = phase.toLowerCase().trim();
  return PHASE_LABEL[key] ?? null;
}

/** True if the phase indicates round-level termination (no more work).
 *
 * Used to decide whether to render "进入下一阶段" hints vs. "前往交付"
 * actions on round-context headers.
 */
export function isTerminalPhase(phase: string | null | undefined): boolean {
  if (!phase) return false;
  return ["completed", "failed", "cancelled", "delivery"].includes(
    phase.toLowerCase().trim(),
  );
}

/** True if the phase is inside the acceptance sub-pipeline. */
export function isAcceptancePhase(phase: string | null | undefined): boolean {
  if (!phase) return false;
  const p = phase.toLowerCase().trim();
  return p === "acceptance" || p === "accepting" || p.startsWith("acceptance_") || p.startsWith("acceptance-");
}
