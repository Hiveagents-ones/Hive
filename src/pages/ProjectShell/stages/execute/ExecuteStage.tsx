import { useEffect, useMemo, useState } from "react";
import {
  subscribeToExecution,
  getExecutionStatus,
  type AgentEvent,
  type ArtifactEvent,
  type CollaborationEvent,
  type ExecutionStatus,
  type RequirementChangedEvent,
  type RoundCompletedEvent,
} from "@/api/execution";
import { useLifecycleStore } from "../../store/lifecycleStore";
import {
  milestoneFromEvent,
  seedMilestoneFromProgress,
  type Milestone,
} from "./milestones";
import styles from "./ExecuteStage.module.css";

const EXPANDED_KEY = "project-shell:execute-expanded";

function truncate(text: string, maxLength: number): string {
  return text.length > maxLength ? `${text.slice(0, maxLength)}…` : text;
}

export function formatEta(etaSeconds: number | null): string | null {
  if (etaSeconds == null) return null;
  const hours = etaSeconds / 3600;
  if (hours < 1) return "预计 1 小时内完成";
  return `预计 ${Math.ceil(hours)} 小时后完成`;
}

export function formatRelativeTime(at: number, now: number = Date.now()): string {
  const diffMin = Math.floor((now - at) / 60000);
  if (diffMin < 1) return "刚刚";
  if (diffMin < 60) return `${diffMin} 分钟前`;
  return `${Math.floor(diffMin / 60)} 小时前`;
}

export default function ExecuteStage({
  roundId,
  projectId,
  etaSeconds,
}: {
  roundId: string;
  projectId: number | string;
  etaSeconds: number | null;
}) {
  const [expanded, setExpanded] = useState(
    () => localStorage.getItem(EXPANDED_KEY) === "1",
  );
  const [milestones, setMilestones] = useState<Milestone[]>([]);
  const [latestCollab, setLatestCollab] = useState<CollaborationEvent | null>(null);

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
      })
      .catch(() => {
        /* status fetch failed — realtime stream still populates the feed */
      });
    return () => {
      cancelled = true;
    };
  }, [roundId]);

  useEffect(() => {
    // ExecutionHandlers 是按事件分派的具名回调(见 src/api/execution.ts:1081-1108),
    // 而非单一 onEvent(type, data)。这里把每个回调重新映射回
    // milestoneFromEvent 期望的 (eventType, { agent_name }) 形状。
    const push = (eventType: string, agentName: string | null) => {
      const m = milestoneFromEvent(eventType, { agent_name: agentName });
      if (m) setMilestones((prev) => [m, ...prev].slice(0, 50));
      useLifecycleStore.applyExecutionEvent(eventType);
    };

    const cleanup = subscribeToExecution(roundId, {
      onAgentStart: (data: AgentEvent) => push("agent_started", data.agentName ?? null),
      onAgentComplete: (data: AgentEvent) => push("agent_completed", data.agentName ?? null),
      onAgentError: (data: AgentEvent) => push("agent_error", data.agentName ?? null),
      onArtifactCreated: (data: ArtifactEvent) => push("artifact_created", data.generatedBy ?? null),
      onRequirementChanged: (_data: RequirementChangedEvent) => push("requirement_changed", null),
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

  const pulse = useMemo(
    () => milestones.find((m) => m.tone === "active") ?? milestones[0] ?? null,
    [milestones],
  );

  const toggle = () => {
    const next = !expanded;
    setExpanded(next);
    localStorage.setItem(EXPANDED_KEY, next ? "1" : "0");
  };

  const eta = formatEta(etaSeconds);

  if (!expanded) {
    return (
      <div className={styles.calm}>
        <span className={styles.dot} />
        <h1 className={styles.title}>AI 团队工作中</h1>
        <p className={styles.subtitle}>
          {eta ? `${eta} · 可以关闭页面,完成后通知你` : "可以关闭页面,完成后通知你"}
        </p>
        {pulse && <p className={styles.pulse}>{pulse.text}</p>}
        <button type="button" className={styles.expandBtn} onClick={toggle}>
          看看团队在干嘛 ↓
        </button>
      </div>
    );
  }

  return (
    <div className={styles.open}>
      <div className={styles.summaryBar}>
        <h2 className={styles.summaryTitle}>{eta ? `AI 团队工作中 · ${eta}` : "AI 团队工作中"}</h2>
        <button type="button" className={styles.expandBtn} onClick={toggle}>
          收起 ↑
        </button>
      </div>
      {latestCollab && (
        <div className={styles.collabCard}>
          <div className={styles.collabHeader}>
            <span className={styles.collabHeaderLeft}>
              <span className={styles.collabDot} />
              圆桌协作进行中
            </span>
            <span className={styles.collabLinkDisabled} title="新版圆桌视图开发中">
              旁听全程 →
            </span>
          </div>
          <p className={styles.collabBody}>
            {latestCollab.senderRole} 正在发言:{truncate(latestCollab.content, 120)}
          </p>
        </div>
      )}
      <div className={styles.feed}>
        <p className={styles.feedLabel}>团队动态</p>
        <ul className={styles.feedList}>
          {milestones.map((m) => (
            <li key={m.key} className={styles.feedItem} data-tone={m.tone}>
              <span className={styles.toneIndicator} />
              <div className={styles.feedContent}>
                {m.agentName && <strong>{m.agentName}</strong>} {m.text}
              </div>
              <span className={styles.relativeTime}>{formatRelativeTime(m.at)}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className={styles.drawers}>
        <span className={styles.disabledLink} title="新版圆桌视图开发中">
          旁听圆桌
        </span>
        <span className={styles.disabledLink} title="新版圆桌视图开发中">
          工作树
        </span>
      </div>
    </div>
  );
}
