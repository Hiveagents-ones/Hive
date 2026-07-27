import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { GitBranch, ScrollText, FolderOpen } from "lucide-react";
import {
  subscribeToExecution,
  getExecutionStatus,
  getExecutionRound,
  getAgentUsage,
  getExecutionArtifacts,
  postUserGateReply,
  type AgentEvent,
  type ArtifactEvent,
  type CollaborationEvent,
  type ExecutionProgressEvent,
  type ExecutionStatus,
  type RequirementChangedEvent,
  type RoundCompletedEvent,
  type UserGateRequestEvent,
  type UserGateResolvedEvent,
} from "@/api/execution";
import { listCollaborations } from "@/api/collab";
import { useLifecycleStore } from "../../store/lifecycleStore";
import {
  formatRelativeTime,
  milestoneFromEvent,
  phaseToText,
  seedMilestoneFromProgress,
  synthesizeBackfill,
  type Milestone,
} from "./milestones";
import TrustHeader, { phaseToSegment } from "./TrustHeader";
import ActivityFeed from "./ActivityFeed";
import RoundtableCard from "./RoundtableCard";
import { useAgentNames, resolveAgentName } from "./useAgentNames";
import styles from "./ExecuteStage.module.css";

export { formatRelativeTime };

interface TrustState {
  roundNumber: number;
  passed: number;
  total: number;
  phase: string;
  progressPercent: number;
}

const EXPANDED_KEY = "project-shell:execute-expanded";

export function formatEta(etaSeconds: number | null): string | null {
  if (etaSeconds == null) return null;
  const hours = etaSeconds / 3600;
  if (hours < 1) return "预计 1 小时内完成";
  return `预计 ${Math.ceil(hours)} 小时后完成`;
}

export default function ExecuteStage({
  roundId,
  projectId,
  etaSeconds,
  roundNumber = null,
}: {
  roundId: string;
  projectId: number | string;
  etaSeconds: number | null;
  /** Optional round-number badge shown in the page header. `null`/omitted
   * keeps current behavior (no badge). Caller passes `>1` to flag a
   * continuation ("增量") round; the value is display-only and independent
   * of the `trust.roundNumber` fetched internally for TrustHeader. */
  roundNumber?: number | null;
}) {
  const [expanded, setExpanded] = useState(
    () => localStorage.getItem(EXPANDED_KEY) === "1",
  );
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [latestCollab, setLatestCollab] = useState<CollaborationEvent | null>(null);
  const [trust, setTrust] = useState<TrustState | null>(null);
  const [totalCost, setTotalCost] = useState<number | null>(null);
  const [agentCosts, setAgentCosts] = useState<Record<string, number>>({});
  // P3 user-gate: an agent paused to ask the user a yes/no question. `userGate`
  // holds the pending request; `gateReplied` flips to the "waiting for resume"
  // state after the user answers, until the round emits user_gate_resolved.
  const [userGate, setUserGate] = useState<UserGateRequestEvent | null>(null);
  const [gateReplied, setGateReplied] = useState(false);
  const [gateSubmitting, setGateSubmitting] = useState(false);
  const [gateError, setGateError] = useState<string | null>(null);
  const agentNames = useAgentNames(String(projectId));

  // Backfill one "current activity" milestone on mount. The realtime feed only
  // shows events that arrive AFTER subscribing (recovered:false, no replay), so
  // joining mid-execution — or being in a phase that emits no agent/artifact
  // events (consensus/planning) — would otherwise show a blank feed. Seed from
  // ExecutionProgress, which carries meaningful state at every phase.
  useEffect(() => {
    let cancelled = false;
    void getExecutionStatus(roundId)
      .then((status) => {
        if (cancelled) return;
        const seed = seedMilestoneFromProgress(status.progress);
        if (seed) {
          // Only seed when no realtime event has landed yet, so live events win.
          setMilestones((prev) => (prev.length === 0 ? [seed] : prev));
        }
        setTrust({
          roundNumber: status.roundNumber,
          passed: status.progress?.completedRequirements ?? 0,
          total: status.progress?.totalRequirements ?? 0,
          phase: status.progress?.currentPhase ?? "",
          progressPercent: status.progress?.progressPercent ?? 0,
        });
      })
      .catch(() => {
        /* status fetch failed — realtime stream still populates the feed */
      });
    return () => {
      cancelled = true;
    };
  }, [roundId]);

  // Round-level cost is not part of the realtime progress stream — fetched
  // once on mount. Older rounds (or a backend that hasn't shipped the
  // agent-usage endpoint yet) fail silently and the cost row stays hidden.
  useEffect(() => {
    let cancelled = false;
    void getAgentUsage(roundId)
      .then((usage) => {
        if (cancelled) return;
        setTotalCost(usage.round_total_cost);
        const costs: Record<string, number> = {};
        for (const agent of usage.agents) {
          costs[agent.agent_name] = agent.cost;
        }
        setAgentCosts(costs);
      })
      .catch(() => {
        /* no usage data available — cost row and cost badges stay hidden */
      });
    return () => {
      cancelled = true;
    };
  }, [roundId]);

  // Backfill historical feed rows from persisted artifacts + collaboration
  // decisions. Fetched once on mount and merged only when the realtime feed
  // hasn't produced anything of its own yet (empty, or just the progress
  // seed) — once live events start arriving they take priority and this
  // backfill is never re-applied.
  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      getExecutionArtifacts(roundId).catch(() => []),
      listCollaborations(projectId, undefined, "-created_at").catch(() => []),
    ]).then(([artifacts, collabs]) => {
      if (cancelled) return;
      const synthesized = synthesizeBackfill(
        artifacts.map((a) => ({
          file_name: a.file_name,
          author_agent_name: a.author_agent_name ?? "",
          created_at: a.created_at,
        })),
        collabs.map((c) => ({
          content: c.content,
          agentNo: resolveAgentName(agentNames, c.agentNo),
          tag: c.tag,
          createdAt: c.createdAt,
        })),
      );
      if (synthesized.length === 0) return;
      setMilestones((prev) => {
        const onlySeed =
          prev.length === 0 ||
          (prev.length === 1 && prev[0].key.startsWith("progress-seed-"));
        if (!onlySeed) return prev;
        return [...prev, ...synthesized];
      });
    });
    return () => {
      cancelled = true;
    };
  }, [roundId, projectId, agentNames]);

  useEffect(() => {
    // ExecutionHandlers 是按事件分派的具名回调(见 src/api/execution.ts:1081-1108),
    // 而非单一 onEvent(type, data)。这里把每个回调重新映射回
    // milestoneFromEvent 期望的 (eventType, { agent_name }) 形状。
    const push = (
      eventType: string,
      agentName: string | null,
      detail?: { task?: string | null; fileName?: string | null },
    ) => {
      const m = milestoneFromEvent(eventType, {
        agent_name: agentName,
        task: detail?.task ?? null,
        file_name: detail?.fileName ?? null,
      });
      if (m) setMilestones((prev) => [m, ...prev].slice(0, 50));
      useLifecycleStore.applyExecutionEvent(eventType);
    };

    const cleanup = subscribeToExecution(roundId, {
      onProgress: (data: ExecutionProgressEvent) => {
        setTrust((prev) => {
          // The realtime stream interleaves transient activity tags
          // (cli_activity / usage_update, fired every few seconds while an
          // agent runs) into `phase`. Those map to no stage-track segment and
          // would knock the track back to the all-grey startup state — only
          // adopt phases that carry stage semantics, keep the previous
          // meaningful phase otherwise.
          const incoming = (data.phase || "").toLowerCase();
          const meaningful =
            incoming &&
            (phaseToSegment(incoming) >= 0 ||
              incoming === "queued" ||
              incoming === "launching" ||
              incoming.startsWith("ecs_"));
          return {
            roundNumber: prev?.roundNumber ?? 0,
            passed: data.completedRequirements ?? prev?.passed ?? 0,
            total: data.totalRequirements ?? prev?.total ?? 0,
            phase: meaningful ? incoming : prev?.phase ?? "",
            progressPercent: data.progressPercent ?? prev?.progressPercent ?? 0,
          };
        });
      },
      onAgentStart: (data: AgentEvent) =>
        push("agent_started", data.agentName ?? null, { task: data.task ?? null }),
      onAgentComplete: (data: AgentEvent) =>
        push("agent_completed", data.agentName ?? null, { task: data.task ?? null }),
      onAgentError: (data: AgentEvent) => push("agent_error", data.agentName ?? null),
      onArtifactCreated: (data: ArtifactEvent) =>
        push("artifact_created", data.generatedBy ?? null, { fileName: data.fileName ?? null }),
      onRequirementChanged: (_data: RequirementChangedEvent) => push("requirement_changed", null),
      onUserGateRequest: (data: UserGateRequestEvent) => {
        setUserGate(data);
        setGateReplied(false);
        setGateSubmitting(false);
      },
      onUserGateResolved: (data: UserGateResolvedEvent) => {
        // Only clear the gate that was actually resolved.
        setUserGate((prev) =>
          prev && prev.requestId === data.requestId ? null : prev,
        );
        setGateReplied(false);
        setGateSubmitting(false);
      },
      onCollaborationMessage: (data: CollaborationEvent) => setLatestCollab(data),
      onRoundCompleted: (_data: RoundCompletedEvent) => {
        push("round_completed", null);
        void useLifecycleStore.load(projectId);
      },
      onCompleted: (_data: ExecutionStatus) => push("execution_completed", null),
      onFailed: (_data: ExecutionStatus) => push("execution_failed", null),
      onDeliveryReady: () => {
        push("delivery_ready", null);
        void useLifecycleStore.load(projectId);
      },
    });
    return cleanup;
  }, [roundId, projectId]);

  // P3 user-gate hydration: the SSE request event is ephemeral, so after a
  // page reload the pending confirmation would vanish while the round stays
  // waiting_user. Re-hydrate from the persisted gate on the round detail
  // (backend keeps it in ecs_context until the user replies). The live SSE
  // event stays authoritative — hydration never overwrites an existing gate.
  useEffect(() => {
    let cancelled = false;
    getExecutionRound(roundId)
      .then((round) => {
        if (cancelled) return;
        const gate = round.user_gate;
        if (round.status !== "waiting_user" || !gate?.question) return;
        setUserGate((prev) =>
          prev ?? {
            executionRoundId: roundId,
            question: gate.question,
            agentId: gate.agent_id || "",
            agentName: "",
            taskId: gate.task_id || "",
            requestId: gate.request_id || "",
          },
        );
      })
      .catch(() => {
        // Best-effort: a failed hydration fetch must not break the stream UI.
      });
    return () => {
      cancelled = true;
    };
  }, [roundId]);

  // P3 user-gate: flag the browser tab while a confirmation is pending so the
  // user notices even when this tab isn't focused. Cleared as soon as they
  // reply (gateReplied) or the component unmounts, restoring whatever title
  // was in place before we touched it.
  useEffect(() => {
    if (!userGate || gateReplied) return;
    const original = document.title;
    document.title = `【等待确认】${original}`;
    return () => {
      document.title = original;
    };
  }, [userGate, gateReplied]);

  const pulse = useMemo(
    () => milestones.find((m) => m.tone === "active") ?? milestones[0] ?? null,
    [milestones],
  );

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    localStorage.setItem(EXPANDED_KEY, next ? "1" : "0");
  };

  const replyGate = async (answer: "yes" | "no") => {
    if (!userGate || gateSubmitting) return;
    setGateSubmitting(true);
    setGateError(null);
    try {
      await postUserGateReply(roundId, {
        answer,
        requestId: userGate.requestId,
        agentId: userGate.agentId,
        taskId: userGate.taskId,
      });
      // Switch to the "replied, waiting for resume" state; the card clears
      // for good once the round emits user_gate_resolved.
      setGateReplied(true);
    } catch (err) {
      console.error("[ExecuteStage] user-gate reply failed:", err);
      // A reply is rejected (400) when the gate went stale — the round was
      // cancelled, swept, or resumed elsewhere. Re-check and drop the card
      // instead of leaving a dead button; otherwise surface a retryable error.
      try {
        const round = await getExecutionRound(roundId);
        if (round.status !== "waiting_user") {
          setUserGate(null);
          setGateSubmitting(false);
          return;
        }
      } catch {
        // Status check failed too (network) — fall through to retry state.
      }
      setGateError("提交失败，请重试");
      setGateSubmitting(false);
    }
  };

  const gateAgentName = userGate
    ? resolveAgentName(
        agentNames,
        userGate.agentName || userGate.agentId,
      ) ||
      "AI 团队"
    : "";

  const gateCard = userGate ? (
    <div className={styles.gateCard} role="alertdialog" aria-live="assertive">
      <div className={styles.gateHeader}>
        <span className={styles.gateDot} />
        <span className={styles.gateTitle}>等待你的确认</span>
        <span className={styles.gateAgent}>{gateAgentName}</span>
      </div>
      <p className={styles.gateQuestion}>{userGate.question}</p>
      {gateReplied ? (
        <>
          <p className={styles.gateReplied}>已回复,等待团队继续…</p>
          <p className={styles.gateDisclaimer}>
            执行环境按实际规格与时长计费，等待确认同样计费、不设时限；余额耗尽后本轮自动结束
          </p>
        </>
      ) : (
        <>
          <div className={styles.gateActions}>
            <button
              type="button"
              className={styles.gateConfirm}
              disabled={gateSubmitting}
              onClick={() => void replyGate("yes")}
            >
              确认
            </button>
            <button
              type="button"
              className={styles.gateReject}
              disabled={gateSubmitting}
              onClick={() => void replyGate("no")}
            >
              拒绝
            </button>
          </div>
          {gateError && <p className={styles.gateError}>{gateError}</p>}
          <p className={styles.gateDisclaimer}>
            执行环境按实际规格与时长计费，等待确认同样计费、不设时限；余额耗尽后本轮自动结束
          </p>
        </>
      )}
    </div>
  ) : null;

  const eta = formatEta(etaSeconds);
  // Display-only round badge for the page header; independent of the
  // internally-fetched `trust.roundNumber` shown inside TrustHeader.
  const roundBadgeText =
    roundNumber != null
      ? `第 ${roundNumber} 轮${roundNumber > 1 ? " · 增量" : ""}`
      : null;

  if (!expanded) {
    const progressPercent = trust?.progressPercent ?? 0;
    return (
      <div className={styles.calm}>
        {gateCard}
        <span className={styles.phasePill}>{phaseToText(trust?.phase ?? "")}</span>
        {roundBadgeText && <span className={styles.roundBadge}>{roundBadgeText}</span>}
        <h1 className={styles.title}>AI 团队工作中</h1>
        <div className={styles.progressRow}>
          <div className={styles.progressBar}>
            <div className={styles.progressFill} style={{ width: `${progressPercent}%` }} />
          </div>
          <span className={styles.progressPercent}>{Math.round(progressPercent)}%</span>
        </div>
        <p className={styles.subtitle}>
          {eta ? `${eta} · 可以关闭页面,完成后通知你 · 不达标自动返工` : "可以关闭页面,完成后通知你 · 不达标自动返工"}
        </p>
        {pulse && <p className={styles.pulse}>{pulse.text}</p>}
        <button type="button" className={styles.expandBtn} onClick={toggle}>
          看看团队在干嘛 ↓
        </button>
        <p className={styles.footer}>完成后我们会通知你,不合格会自动返工</p>
      </div>
    );
  }

  return (
    <div className={styles.open}>
      {gateCard}
      <div className={styles.summaryBar}>
        <span className={styles.summaryTitleLeft}>
          <span className={styles.dot} />
          <h2 className={styles.summaryTitle}>{eta ? `AI 团队工作中 · ${eta}` : "AI 团队工作中"}</h2>
          {roundBadgeText && <span className={styles.roundBadge}>{roundBadgeText}</span>}
        </span>
        <button type="button" className={styles.expandBtn} onClick={toggle}>
          收起 ↑
        </button>
      </div>
      <TrustHeader
        roundNumber={trust?.roundNumber ?? 0}
        passed={trust?.passed ?? 0}
        total={trust?.total ?? 0}
        etaText={eta}
        phase={trust?.phase ?? ""}
        totalCost={totalCost}
      />
      <RoundtableCard
        projectId={projectId}
        latestRealtime={latestCollab}
        replayHref={`/project/${projectId}/replay`}
        phase={trust?.phase ?? ""}
      />
      <div className={styles.feed}>
        <p className={styles.feedLabel}>团队动态</p>
        <ActivityFeed milestones={milestones} agentCosts={agentCosts} />
      </div>
      <div className={styles.entryCards}>
        <Link to={`/project/${projectId}/worktree`} className={styles.entryCard}>
          <GitBranch size={16} className={styles.entryIcon} />
          <span className={styles.entryName}>工作树</span>
          <span className={styles.entrySub}>查看代码变更与分支</span>
        </Link>
        <Link to={`/project/${projectId}/replay`} className={styles.entryCard}>
          <ScrollText size={16} className={styles.entryIcon} />
          <span className={styles.entryName}>完整日志</span>
          <span className={styles.entrySub}>旁听团队协作全过程</span>
        </Link>
        <Link to={`/project/${projectId}/files`} className={styles.entryCard}>
          <FolderOpen size={16} className={styles.entryIcon} />
          <span className={styles.entryName}>产出文件</span>
          <span className={styles.entrySub}>查看已生成的交付物</span>
        </Link>
      </div>
    </div>
  );
}
