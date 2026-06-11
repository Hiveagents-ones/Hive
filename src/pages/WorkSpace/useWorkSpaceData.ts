/**
 * WorkSpace data hook.
 *
 * Wraps ``useRoundTableData`` and re-shapes the raw observability rows
 * into the three WorkSpace modules (WorkDetail / WorkTab / Mailbox).
 * Lives next to the consumers so the mapping logic stays close to the
 * UI that uses it.
 *
 * Single source of truth: the backend dual-write feed
 *   - ExecutionRound (stats / estimates)
 *   - TeamMember     (agents list)
 *   - AgentTaskItem  (board counts + gantt + subtasks)
 *   - AgentThinking  (current-work text / message)
 *   - AgentCollab    (mailbox inbox / outbox)
 * Plus the same SSE live channel ``execution:<round_id>`` that RoundTable
 * subscribes to, so progress flows in real time without a manual refresh.
 */
import { useEffect, useMemo, useState } from "react";
import {
  useRoundTableData,
  type AgentTaskItem,
  type AgentCollaboration,
  type TeamMember,
} from "../RoundTableMeeting/useRoundTableData";
import type { TopologyResponse, TopologyNode } from "@/api/execution";

/** AgentTaskItem.status → topology node status (ProjectFlowChart 用的取值)。 */
const TASK_TO_TOPOLOGY_STATUS: Record<
  AgentTaskItem["status"],
  TopologyNode["status"]
> = {
  waiting: "waiting",
  working: "running",
  done: "completed",
  error: "failed",
};

/**
 * Derive a minimal TopologyResponse from the AgentTaskItem snapshot so the
 * 任务图 has data even when backend ``task_graph_state`` is empty (which is
 * the norm for rounds executed by the new ContainerOrchestrator — it writes
 * to AgentTaskItem but not to ExecutionRound.task_graph_state).
 *
 * Coverage: ALL task items (not just started ones). The gantt has a narrower
 * filter (startedAt != null); here we want the full plan so waiting tasks
 * are visible as Agent TaskBoard nodes.
 *
 * Limitation: AgentTaskItem has no ``parent_reqs`` field, so the resulting
 * topology only feeds Agent TaskBoard. Project TaskBoard (top row) stays
 * empty — ProjectFlowChart already skips that row gracefully when
 * ``requirements`` and ``parent_reqs`` are both empty.
 *
 * Args:
 *   items (`AgentTaskItem[]`):
 *     Snapshot of the round's task items.
 *   members (`TeamMember[]`):
 *     Used to resolve ``agent_no`` → display name so the Agent group
 *     header reads "通用工程师" instead of "Agent-665-1-...".
 *
 * Returns:
 *   `TopologyResponse | null`:
 *     Null when there are no usable items. Otherwise a pipeline whose
 *     ``exec`` stage contains one node per task.
 */
function deriveTopologyFromTaskItems(
  items: AgentTaskItem[],
  members: TeamMember[],
): TopologyResponse | null {
  if (!items.length) return null;
  const memberByNo = new Map(
    members.map((m) => [m.agent?.agentNo || "", m]),
  );
  const execNodes: TopologyNode[] = items
    .filter((t) => (t.content || "").trim() && !isPlanCritiqueTask(t))
    .map((t) => {
      const owner = memberByNo.get(t.agentNo);
      // ``taskUid`` is sidecar's stable ``<agent_id>/<subtask_id>`` —
      // safest x6 cell id. Fallback to a synthetic id when the column
      // is blank (older rows pre-task_uid migration).
      const id = t.taskUid || `task-${t.id}`;
      return {
        id,
        label: t.content.slice(0, 80),
        status: TASK_TO_TOPOLOGY_STATUS[t.status] ?? "waiting",
        agent_name: owner?.agent?.name || t.agentNo || "未分配",
        started_at: t.startedAt ?? undefined,
        completed_at: t.completedAt ?? undefined,
        parent_reqs: [],
      } as TopologyNode;
    });
  if (!execNodes.length) return null;
  const done = execNodes.filter((n) =>
    ["completed", "merged", "skipped"].includes(n.status),
  ).length;
  return {
    execution_round_id: "",
    round_number: 0,
    max_rounds: 0,
    status: "running",
    pipeline: [{ id: "exec", label: "执行", nodes: execNodes }],
    edges: [],
    progress: {
      completed_nodes: done,
      total_nodes: execNodes.length,
      percent:
        execNodes.length === 0
          ? 0
          : Math.round((done / execNodes.length) * 100),
    },
  };
}

export type WorkAgentStatusType = "working" | "waiting" | "done" | "error";

export interface WorkSpaceStats {
  /** Wall-clock elapsed since started_at, formatted "Xh Ymin"/"Ymin". */
  elapsed: string;
  /** Cumulative cost — backend stores USD; we display as-is with $ prefix. */
  cumulativeCost: string;
  /** Manager's planning-time estimate. */
  estimatedDuration: string;
  estimatedCost: string;
}

export interface WorkBoardCounts {
  pending: number;
  processing: number;
  done: number;
}

export interface WorkSubtask {
  name: string;
  progress: number;
  status: WorkAgentStatusType;
}

export interface WorkAgent {
  /** TeamMember.id — stable across re-render. */
  id: number;
  agentNo: string;
  name: string;
  role: string;
  status: WorkAgentStatusType;
  statusLabel: string;
  /** Latest AgentThinking content; falls back to TeamMember.persona snippet. */
  currentWork: string;
  /** Compact one-liner shown in agent card list. */
  message: string;
  subtasks: WorkSubtask[];
  skills: string[];
  deliverables: string[];
}

export interface WorkGanttTask {
  /** Stable id for React key; derived from agent_no + content hash. */
  id: string;
  ownerAgentNo: string;
  ownerName: string;
  name: string;
  status: WorkAgentStatusType;
  statusLabel: string;
  /** Epoch-ms the task transitioned into ``working``. Never null —
   *  callers should filter pending/waiting tasks before this point. */
  startedAtMs: number;
  /** Epoch-ms when the task finished. Null while still ``working``. */
  completedAtMs: number | null;
}

export interface WorkMailItem {
  id: string;
  senderName: string;
  time: string;
  title: string;
  content: string;
}

export interface WorkSpaceData {
  loading: boolean;
  error: string | null;
  hasRound: boolean;
  /** Round.status: pending / running / completed / failed / cancelled. */
  roundStatus: string | null;
  /** ExecutionProgress.current_phase (dual-written by ContainerOrchestrator
   *  on every phase transition; SSE ``execution_progress`` events patch
   *  this in real time). Used by WorkDetail header to label the current
   *  execution sub-stage (e.g. ``acceptance_ux`` → "UX 验收"). */
  currentPhase: string | null;
  stats: WorkSpaceStats;
  board: WorkBoardCounts;
  agents: WorkAgent[];
  ganttTasks: WorkGanttTask[];
  /** Per-agent_no inbox / outbox maps. */
  mailboxInbox: Record<string, WorkMailItem[]>;
  mailboxOutbox: Record<string, WorkMailItem[]>;
  /** Pass-through for downstream views (e.g. WorkTab → ProjectFlowChart)
   *  that need the original execution context, not the WorkSpace projections. */
  roundId: string | null;
  /** Project pk — used to resolve the conversation id for AA exec-chat. */
  projectId: number | null;
  teamMembersRaw: TeamMember[];
  topologyData: TopologyResponse | null;
  /**
   * Topology specifically for the 任务图 module. Prefers the real
   * SSE/REST topology when it carries exec nodes, otherwise falls back
   * to AgentTaskItem-derived data so the graph is non-empty for rounds
   * whose backend ``task_graph_state`` was never populated (most new
   * ContainerOrchestrator rounds today).
   */
  taskGraphTopology: TopologyResponse | null;
  refresh: () => Promise<void>;
}

const STATUS_LABELS: Record<WorkAgentStatusType, string> = {
  waiting: "等待中",
  working: "工作中",
  done: "已完成",
  error: "报错",
};

function memberStatus(m: TeamMember): WorkAgentStatusType {
  switch (m.status) {
    case "Working":
      return "working";
    case "Complete":
      return "done";
    case "Error":
      return "error";
    default:
      return "waiting";
  }
}

function formatMinutes(totalMin: number): string {
  if (!Number.isFinite(totalMin) || totalMin <= 0) return "—";
  const h = Math.floor(totalMin / 60);
  const m = Math.round(totalMin % 60);
  if (h <= 0) return `${m}min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}min`;
}

function formatUsd(value: string | number | undefined): string {
  if (value === undefined || value === null || value === "") return "$0";
  const num = typeof value === "string" ? Number(value) : value;
  if (!Number.isFinite(num) || num <= 0) return "$0";
  return num < 0.01 ? `$<0.01` : `$${num.toFixed(2)}`;
}

function taskItemStatus(t: AgentTaskItem): WorkAgentStatusType {
  if (t.status) return t.status;
  if (t.isChecked) return "done";
  return "waiting";
}

/** True if this task is a fix-round plan-critique adversarial invocation.
 *
 * ClaudeRunner spawns planner(蓝队) / critic(红队) board tasks inside an
 * agent's own taskboard during fix_round; they show up as AgentTaskItem
 * rows with content starting "[PLAN_CRITIQUE_REQUIRED]" or "你是...红队
 * critic...". They are internal mechanics, not user-visible subtasks, and
 * pollute the WorkSpace gantt / counts if displayed.
 */
function isPlanCritiqueTask(t: AgentTaskItem): boolean {
  const c = (t.content || "").trim();
  // PLAN_CRITIQUE_REQUIRED / _PASSED / _FORCE_PASS — all variants of the
  // adversarial loop's board entries (the planner prompt, the critic
  // prompt, and the critic-approved 'execute this plan' instruction).
  if (c.startsWith("[PLAN_CRITIQUE_")) return true;
  if (c.includes("fix-round plan 对抗系统")) return true;
  if (c.includes("红队 critic") || c.includes("蓝队")) return true;
  if (c.includes("对抗循环 cap 耗尽")) return true;
  if ((t.taskUid || "").includes("/plan-critique")) return true;
  return false;
}

/** Make a stable, human-friendly short title from the collab body. */
function deriveCollabTitle(c: AgentCollaboration): string {
  if (c.title) return c.title;
  const head = (c.content || "").split("\n")[0] || "";
  return head.slice(0, 30).trim() || "(无主题)";
}

export function useWorkSpaceData(
  roundId: string | null,
  /**
   * Inner round to scope the gantt / task graph / mailbox to. Supplied by
   * the shared RoundTableLayout sidebar selector so switching rounds in the
   * office actually changes the view. ``undefined`` (e.g. the standalone,
   * layout-less fallback) keeps the historical default of "latest round".
   */
  selectedInnerRound?: number,
): WorkSpaceData {
  const rt = useRoundTableData(roundId);

  // Tick every 60s so the "elapsed" useMemo re-evaluates Date.now()
  // while the round is still running (without this, Date.now() gets
  // cached by useMemo until rt.round changes).
  const [tickMs, setTickMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setTickMs(Date.now()), 60_000);
    return () => clearInterval(id);
  }, []);

  // Default scope is the latest inner round — the gantt / task graph show
  // what the agents are doing *now*. The sidebar selector overrides this via
  // ``selectedInnerRound`` so the operator can review a past round's
  // execution view (gantt / mailbox) the same way the meeting room does.
  const latestInnerRound = useMemo(() => {
    const fromRound = Math.max(
      rt.round?.progress?.currentInnerRound ?? 1,
      rt.round?.totalInnerRounds ?? 0,
    );
    const fromItems = rt.taskItems.reduce(
      (acc, t) => Math.max(acc, t.innerRoundNumber || 1),
      1,
    );
    return Math.max(1, fromRound, fromItems);
  }, [rt.round, rt.taskItems]);
  const targetInnerRound = selectedInnerRound ?? latestInnerRound;

  const taskItems = useMemo(
    () => {
      const inRound = rt.taskItems.filter(
        (t) => (t.innerRoundNumber || 1) === targetInnerRound,
      );
      // If the selected inner round produced no user-visible work (i.e.
      // fix_round populated only adversarial plan-critique board entries
      // and no real subtasks), fall back to all inner rounds so the
      // operator still sees the actual user-level tasks (typically in
      // inner_round=1) instead of an empty gantt.
      const userVisible = inRound.filter((t) => !isPlanCritiqueTask(t));
      return userVisible.length > 0 ? inRound : rt.taskItems;
    },
    [rt.taskItems, targetInnerRound],
  );
  const collaborations = useMemo(
    () => rt.collaborations.filter(
      (c) => (c.innerRoundNumber || 1) === targetInnerRound,
    ),
    [rt.collaborations, targetInnerRound],
  );

  // --- Stats ------------------------------------------------------------
  const stats: WorkSpaceStats = useMemo(() => {
    const startedAt = rt.round?.startedAt
      ? new Date(rt.round.startedAt).getTime()
      : null;
    const endedAt = rt.round?.completedAt
      ? new Date(rt.round.completedAt).getTime()
      : tickMs;
    const elapsedMin =
      startedAt != null ? Math.max(0, (endedAt - startedAt) / 60_000) : 0;
    return {
      elapsed: formatMinutes(elapsedMin),
      cumulativeCost: formatUsd(rt.round?.totalCostUsd),
      estimatedDuration: rt.round?.estimatedDurationMs
        ? formatMinutes(rt.round.estimatedDurationMs / 60_000)
        : "—",
      estimatedCost: formatUsd(rt.round?.estimatedCostUsd),
    };
  }, [rt.round, tickMs]);

  // --- Board counts -----------------------------------------------------
  const board: WorkBoardCounts = useMemo(() => {
    let pending = 0;
    let processing = 0;
    let done = 0;
    for (const t of taskItems) {
      if (isPlanCritiqueTask(t)) continue;
      switch (taskItemStatus(t)) {
        case "working":
          processing += 1;
          break;
        case "done":
          done += 1;
          break;
        default:
          pending += 1;
      }
    }
    return { pending, processing, done };
  }, [taskItems]);

  // --- Agents -----------------------------------------------------------
  const agents: WorkAgent[] = useMemo(() => {
    const tasksByAgentNo = new Map<string, AgentTaskItem[]>();
    for (const t of taskItems) {
      const key = t.agentNo || "";
      if (!key) continue;
      if (isPlanCritiqueTask(t)) continue;
      const arr = tasksByAgentNo.get(key) ?? [];
      arr.push(t);
      tasksByAgentNo.set(key, arr);
    }

    return rt.teamMembers.map((m) => {
      const agentNo = m.agent?.agentNo || "";
      const status = memberStatus(m);
      const myTasks = (tasksByAgentNo.get(agentNo) ?? []).sort(
        (a, b) => a.order - b.order,
      );
      const latestThinking = [...rt.thinkings]
        .filter((th) => {
          // AgentThinking.agent is FK int; we match against TeamMember.agent.id.
          return m.agent?.id != null && th.agent === m.agent.id;
        })
        .sort((a, b) =>
          a.createdAt < b.createdAt ? 1 : -1,
        )[0];
      const currentWork =
        latestThinking?.content?.slice(0, 200) ||
        m.agent?.duty ||
        m.persona ||
        "暂无进展";
      return {
        id: m.id,
        agentNo,
        name: m.agent?.name || m.role || "未命名",
        role: m.role,
        status,
        statusLabel: STATUS_LABELS[status],
        currentWork,
        message: currentWork.slice(0, 40),
        subtasks: myTasks.map((t) => ({
          name: t.content.slice(0, 30),
          progress: t.progress ?? (t.isChecked ? 100 : 0),
          status: taskItemStatus(t),
        })),
        skills: [],
        deliverables: [],
      };
    });
  }, [rt.teamMembers, taskItems, rt.thinkings]);

  // --- Gantt ------------------------------------------------------------
  // Per product spec: only tasks that have *actually started* show up
  // on the gantt — pending/waiting tasks neither display nor reserve a
  // row, so the chart stays clean while work ramps up.
  const ganttTasks: WorkGanttTask[] = useMemo(() => {
    const memberByNo = new Map(
      rt.teamMembers.map((m) => [m.agent?.agentNo || "", m]),
    );
    return taskItems
      .filter((t) => (t.content || "").trim() && t.startedAt && !isPlanCritiqueTask(t))
      .map((t) => {
        const status = taskItemStatus(t);
        const owner = memberByNo.get(t.agentNo);
        const startedAtMs = new Date(t.startedAt as string).getTime();
        const completedAtMs = t.completedAt
          ? new Date(t.completedAt).getTime()
          : null;
        return {
          id: `${t.agentNo}-${t.id}`,
          ownerAgentNo: t.agentNo,
          ownerName: owner?.agent?.name || owner?.role || t.agentNo || "未知",
          name: t.content.slice(0, 60),
          status,
          statusLabel: STATUS_LABELS[status],
          startedAtMs,
          completedAtMs,
        };
      })
      // Group by owner first (so the gantt's "负责人" column can span
      // the agent's task block), and within each owner sort by start
      // time. Owner order is determined by their earliest started task.
      .sort((a, b) => {
        if (a.ownerAgentNo !== b.ownerAgentNo) {
          return a.ownerAgentNo.localeCompare(b.ownerAgentNo);
        }
        return a.startedAtMs - b.startedAtMs;
      });
  }, [taskItems, rt.teamMembers]);

  // --- Mailbox ----------------------------------------------------------
  const { mailboxInbox, mailboxOutbox } = useMemo(() => {
    const memberByNo = new Map(
      rt.teamMembers.map((m) => [m.agent?.agentNo || "", m]),
    );
    const memberById = new Map(
      rt.teamMembers
        .filter((m) => m.agent?.id != null)
        .map((m) => [m.agent.id, m]),
    );
    const inbox: Record<string, WorkMailItem[]> = {};
    const outbox: Record<string, WorkMailItem[]> = {};
    for (const c of collaborations) {
      const owner = memberByNo.get(c.agentNo);
      if (!owner) continue;
      const counterpartyId =
        c.direction === "received" ? c.fromAgentId : c.toAgentId;
      const counterparty =
        counterpartyId != null ? memberById.get(counterpartyId) : null;
      const senderName =
        counterparty?.agent?.name ||
        counterparty?.role ||
        (c.direction === "received" ? "系统" : owner.agent?.name || owner.role);
      const time = c.createdAt
        ? new Date(c.createdAt).toLocaleTimeString(undefined, {
            hour: "2-digit",
            minute: "2-digit",
          })
        : "";
      const item: WorkMailItem = {
        id: String(c.id),
        senderName: senderName || "未知",
        time,
        title: deriveCollabTitle(c),
        content: c.content || "",
      };
      const key = owner.agent?.agentNo || "";
      if (c.direction === "received") {
        (inbox[key] ??= []).push(item);
      } else {
        (outbox[key] ??= []).push(item);
      }
    }
    return { mailboxInbox: inbox, mailboxOutbox: outbox };
  }, [collaborations, rt.teamMembers]);

  // --- Task graph topology --------------------------------------------
  // Prefer the real backend topology when its exec stage actually has
  // nodes; otherwise fall back to AgentTaskItem-derived data so the
  // module is not empty for rounds whose task_graph_state was never
  // populated.
  const taskGraphTopology: TopologyResponse | null = useMemo(() => {
    const real = rt.topologyData;
    const realHasExec =
      !!real &&
      (real.pipeline.find((s) => s.id === "exec")?.nodes.length ?? 0) > 0;
    if (realHasExec) return real;
    return deriveTopologyFromTaskItems(taskItems, rt.teamMembers);
  }, [rt.topologyData, taskItems, rt.teamMembers]);

  return {
    loading: rt.loading,
    error: rt.error,
    hasRound: rt.round != null,
    roundStatus: rt.round?.status ?? null,
    currentPhase: rt.round?.progress?.currentPhase ?? null,
    stats,
    board,
    agents,
    ganttTasks,
    mailboxInbox,
    mailboxOutbox,
    roundId,
    projectId: rt.round?.project ?? null,
    teamMembersRaw: rt.teamMembers,
    topologyData: rt.topologyData,
    taskGraphTopology,
    refresh: rt.refresh,
  };
}
