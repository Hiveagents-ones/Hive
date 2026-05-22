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
import { useMemo } from "react";
import {
  useRoundTableData,
  type AgentTaskItem,
  type AgentCollaboration,
  type TeamMember,
} from "../RoundTableMeeting/useRoundTableData";
import type { TopologyResponse } from "@/api/execution";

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
  teamMembersRaw: TeamMember[];
  topologyData: TopologyResponse | null;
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

/** Make a stable, human-friendly short title from the collab body. */
function deriveCollabTitle(c: AgentCollaboration): string {
  if (c.title) return c.title;
  const head = (c.content || "").split("\n")[0] || "";
  return head.slice(0, 30).trim() || "(无主题)";
}

export function useWorkSpaceData(roundId: string | null): WorkSpaceData {
  const rt = useRoundTableData(roundId);

  // --- Stats ------------------------------------------------------------
  const stats: WorkSpaceStats = useMemo(() => {
    const startedAt = rt.round?.startedAt
      ? new Date(rt.round.startedAt).getTime()
      : null;
    const endedAt = rt.round?.completedAt
      ? new Date(rt.round.completedAt).getTime()
      : Date.now();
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
  }, [rt.round]);

  // --- Board counts -----------------------------------------------------
  const board: WorkBoardCounts = useMemo(() => {
    let pending = 0;
    let processing = 0;
    let done = 0;
    for (const t of rt.taskItems) {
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
  }, [rt.taskItems]);

  // --- Agents -----------------------------------------------------------
  const agents: WorkAgent[] = useMemo(() => {
    const tasksByAgentNo = new Map<string, AgentTaskItem[]>();
    for (const t of rt.taskItems) {
      const key = t.agentNo || "";
      if (!key) continue;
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
  }, [rt.teamMembers, rt.taskItems, rt.thinkings]);

  // --- Gantt ------------------------------------------------------------
  // Per product spec: only tasks that have *actually started* show up
  // on the gantt — pending/waiting tasks neither display nor reserve a
  // row, so the chart stays clean while work ramps up.
  const ganttTasks: WorkGanttTask[] = useMemo(() => {
    const memberByNo = new Map(
      rt.teamMembers.map((m) => [m.agent?.agentNo || "", m]),
    );
    return rt.taskItems
      .filter((t) => (t.content || "").trim() && t.startedAt)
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
  }, [rt.taskItems, rt.teamMembers]);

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
    for (const c of rt.collaborations) {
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
  }, [rt.collaborations, rt.teamMembers]);

  return {
    loading: rt.loading,
    error: rt.error,
    hasRound: rt.round != null,
    stats,
    board,
    agents,
    ganttTasks,
    mailboxInbox,
    mailboxOutbox,
    roundId,
    teamMembersRaw: rt.teamMembers,
    topologyData: rt.topologyData,
    refresh: rt.refresh,
  };
}
