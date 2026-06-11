/**
 * Round-context auto-navigation between 会议室 (RoundTable) and 办公室 (WorkSpace).
 *
 * The roundtable removed the manual「立即执行 / 散会」buttons (commit 2c07e23) but
 * never replaced the page transition, so users were stranded in the meeting room
 * after consensus. We drive the active tab from the round phase instead:
 *   - consensus              → stay in 会议室 (no forced nav)
 *   - execution / build       → 办公室  (UNLESS a skill approval is pending)
 *   - acceptance (验收)        → 会议室
 *
 * ``current_phase`` is noisy: the orchestrator overwrites it with transient
 * ``cli_activity`` heartbeats during execution. Such transient / unknown phases
 * return ``"ignore"`` so callers keep the previous target instead of flapping.
 */

export type RoundNavTarget = "office" | "meeting" | null;

/**
 * Activity / usage event tags that ride the ``execution_progress`` phase channel
 * but are NOT stages — ``cli_activity`` (per-tool-call CLI heartbeat) and
 * ``usage_update`` (token usage tick). Mirrors the backend
 * ``_TRANSIENT_PROGRESS_PHASES``; these must never overwrite the live
 * ``currentPhase`` (they update the activity message instead).
 */
export const TRANSIENT_PHASES: ReadonlySet<string> = new Set([
  "cli_activity",
  "usage_update",
]);

export function isTransientPhase(phaseRaw: string | null | undefined): boolean {
  return TRANSIENT_PHASES.has((phaseRaw || "").toLowerCase());
}

/** Build / execution phases → land the user in 办公室. Whitelisted on purpose so
 *  transient phases (``cli_activity`` …) never spuriously trigger a navigation. */
const EXECUTION_PHASES: ReadonlySet<string> = new Set([
  "executing",
  "working",
  "launching",
  "merging",
  "uploading",
  "fix_round",
  "plan-critique",
  "retrying",
  "self_test",
  "self-test",
  "self-test-retry",
  "code-validation",
  "ux-validation",
  "api-validation",
  "cross-diagnosis",
  "verify-fallback",
  "preview_keepalive",
]);

/** Phases that are meaningful but imply "no forced navigation" (consensus is in
 *  the meeting room already; init/terminal should not yank the user anywhere). */
const NEUTRAL_PHASES: ReadonlySet<string> = new Set([
  "init",
  "round_start",
  "initializing",
  "queued",
  "pending",
  // planning(规划任务图)出现在 R5 之后、首个任务执行之前，部分轮次
  // 还会在排队期提前出现 —— 实测会把还在看共识的用户提前弹进空白
  // 办公室。保持中立，等 executing 再拉人。
  "planning",
  "preparing",
  "ecs_starting",
  "ecs_started",
  "completed",
  "failed",
  "cancelled",
  "delivery",
]);

function isAcceptancePhase(phase: string): boolean {
  return phase === "accepting" || phase.startsWith("acceptance");
}

/**
 * Map a round phase to the tab the user should be on.
 *
 * @returns ``"office"`` / ``"meeting"`` / ``null`` for a meaningful phase, or
 *   ``"ignore"`` for a transient / unknown phase (caller keeps the last target).
 */
export function computeRoundNavTarget(
  phaseRaw: string | null | undefined,
  hasPendingApproval: boolean,
): RoundNavTarget | "ignore" {
  const phase = (phaseRaw || "").toLowerCase();
  if (!phase) return "ignore";
  if (isAcceptancePhase(phase)) return "meeting";
  if (EXECUTION_PHASES.has(phase)) {
    // 有待审批的 skill 申请 → 留在会议室等用户签字(「有申请则等待」);
    // 无待审批 → 直接进办公室(「不用申请就不等待」)。
    return hasPendingApproval ? null : "office";
  }
  if (phase.startsWith("consensus")) return null;
  if (NEUTRAL_PHASES.has(phase)) return null;
  return "ignore";
}
