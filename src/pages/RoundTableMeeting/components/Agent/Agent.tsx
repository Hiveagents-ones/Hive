import { useEffect, useState } from "react";
import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import roundTableFrontEndIcon from "@/assets/roundTable_front_end_icon.png";
import roundTableQAIcon from "@/assets/roundTable_QA_icon.png";
import roundTableUiIcon from "@/assets/roundTable_ui_icon.png";
import roundTableBackendIcon from "@/assets/roundTable_backend_icon.png";
import styles from "./Agent.module.css";
import { MarkdownText } from "@/components/MarkdownText/MarkdownText";
import type {
  TeamMember,
  LiveThinking,
  TimelineCollab,
} from "../../useRoundTableData";

/**
 * Agent speech content can be:
 *  - regular markdown text (R1/R3 discussion), or
 *  - a phase-prefixed consensus payload like
 *    ``[consensus_r4] {"subtasks":[...],"estimated_files":[...]}``.
 * The latter used to dump raw JSON into the bubble. ``extractPlan`` pulls the
 * embedded JSON plan out so it can be rendered as a readable subtask list;
 * everything else falls through to markdown rendering.
 */
function extractPlan(
  content: string,
): { intro: string; subtasks: string[]; files: number } | null {
  // 1) Complete, well-formed JSON object with a subtasks array.
  const m = content.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const obj = JSON.parse(m[0]) as {
        subtasks?: Array<{ description?: string; id?: string }>;
        estimated_files?: unknown[];
      };
      if (Array.isArray(obj.subtasks) && obj.subtasks.length > 0) {
        return {
          intro: content
            .slice(0, m.index)
            .replace(/^\[[^\]]*\]\s*/, "")
            .trim(),
          subtasks: obj.subtasks
            .map((s) => s.description || s.id || "")
            .filter(Boolean),
          files: Array.isArray(obj.estimated_files)
            ? obj.estimated_files.length
            : 0,
        };
      }
    } catch {
      /* truncated / invalid JSON — salvage below */
    }
  }
  // 2) Salvage a truncated plan payload (backend caps content at ~8000 chars,
  //    which can chop the JSON mid-object → parse fails). Regex-extract any
  //    subtask descriptions so we still render a list instead of raw JSON;
  //    if none survive the truncation, fall through to a generic label.
  if (/"subtasks"|"estimated_files"|"dependencies_on_others"/.test(content)) {
    const subtasks = [
      ...content.matchAll(/"description"\s*:\s*"((?:[^"\\]|\\.)*)"/g),
    ].map((x) => x[1].replace(/\\"/g, '"'));
    return {
      intro: content
        .replace(/\{[\s\S]*$/, "")
        .replace(/^\[[^\]]*\]\s*/, "")
        .trim(),
      subtasks,
      files: 0,
    };
  }
  return null;
}

/** Render one agent message: structured plan summary or markdown text. */
const AgentMessageBody = ({ content }: { content: string }) => {
  const plan = extractPlan(content);
  if (plan) {
    return (
      <div>
        {plan.intro && <div style={{ marginBottom: 4 }}>{plan.intro}</div>}
        <div style={{ fontWeight: 600, marginBottom: 4 }}>
          📋{" "}
          {plan.subtasks.length > 0
            ? `规划 ${plan.subtasks.length} 个子任务`
            : "任务规划"}
          {plan.files ? ` · 预计 ${plan.files} 个文件` : ""}
        </div>
        {plan.subtasks.length > 0 && (
          <ul style={{ margin: 0, paddingLeft: 18 }}>
            {plan.subtasks.map((s, i) => (
              <li key={i} style={{ margin: "2px 0" }}>
                {s}
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }
  return <MarkdownText text={content} />;
};

/** Strip a phase prefix and avoid dumping raw JSON into the speaking bubble. */
function humanizePreview(s: string): string {
  const stripped = s.replace(/^\[[^\]]*\]\s*/, "");
  if (/^[[{]/.test(stripped.trim())) return "正在规划任务…";
  return stripped;
}

/** How long (ms) a speakingOverlay stays visible after the most recent
 *  collab arrives. After this many milliseconds the bubble fades out so
 *  the agent card surface isn't permanently obscured during a long round. */
const SPEAKING_BUBBLE_TTL_MS = 30_000;

/** Re-render cadence for the bubble — checks freshness every 2s. */
const SPEAKING_TICK_INTERVAL_MS = 2_000;

export interface AgentProps {
  projectId: number | null;
  teamMembers: TeamMember[];
  /**
   * Persisted round-table collab (TimelineEvent-backed, augmented in
   * real time by SSE). Cards filter this by sender to render each
   * agent's R1 / R3 turns. SSE-only liveCollabs is no longer consumed
   * here — the persisted feed is the source of truth.
   */
  timelineCollabs: TimelineCollab[];
  liveThinkings: LiveThinking[];
}

// Pick an icon/color for a given role string. Best-effort: keyword match.
function rolePreset(role: string): { icon: string; color: string } {
  const r = role.toLowerCase();
  if (r.includes('前端') || r.includes('frontend')) {
    return { icon: roundTableFrontEndIcon, color: '#A7D9B844' };
  }
  if (r.includes('后端') || r.includes('backend')) {
    return { icon: roundTableBackendIcon, color: '#E8B07A44' };
  }
  if (r.includes('设计') || r.includes('ui') || r.includes('ux')) {
    return { icon: roundTableUiIcon, color: '#C9A7E844' };
  }
  if (r.includes('qa') || r.includes('测试') || r.includes('test')) {
    return { icon: roundTableQAIcon, color: '#7AD0C244' };
  }
  return { icon: roundTableFrontEndIcon, color: '#A7D9B844' };
}

// Map backend MemberStatus enum to CN status label shown on card.
function statusLabel(status: string): { label: string; speaking: boolean } {
  if (status === 'Working') return { label: '发言中', speaking: true };
  if (status === 'Complete') return { label: '已完成', speaking: false };
  if (status === 'Error') return { label: '出错', speaking: false };
  return { label: '聆听', speaking: false };
}

type CardEntry = {
  type: '想法' | '提问' | '产出' | '决策';
  content: string;
  time: string;
  id: string;
};

/**
 * Per-agent card. RoundTable scope (post-2026-05-21 refactor):
 *   - REST AgentThinking / AgentCollaboration tables are execution-phase
 *     data; we deliberately do NOT pull them here.
 *   - Card entries come from ``timelineCollabs`` (persisted via
 *     TimelineEvent — survives page refresh / historical replay) plus
 *     SSE ``liveThinkings``. Each timelineCollab carries a ``phase``
 *     tag (consensus_r1 / r2 / r3 / r3_final) which we surface as the
 *     entry's round badge.
 *   - speakingContent uses the most recent timeline collab matching
 *     this agent's runtime id or role.
 */
function AgentCard({
  member,
  timelineCollabs,
  liveThinkings,
  cardIndex,
}: {
  member: TeamMember;
  timelineCollabs: TimelineCollab[];
  liveThinkings: LiveThinking[];
  cardIndex: number;
}) {
  const preset = rolePreset(member.role || member.agent?.name || '');
  const { label: statusLab, speaking } = statusLabel(member.status);
  const agentName = member.agent?.name || member.role || '未命名';
  const skills = member.persona || member.agent?.duty || member.role || '通用';
  const agentNoVal = member.agent?.agentNo || '';

  // Match a timeline collab to this agent — runtime id contains agentNo,
  // or sender_role equals the team-member role string.
  const matchesAgent = (c: TimelineCollab) =>
    agentNoVal
      ? c.senderAgentId === agentNoVal || c.senderAgentId.includes(agentNoVal)
      : c.senderRole === member.role;

  const myTimelineCollabs = timelineCollabs.filter(matchesAgent);

  const latestTimelineCollab = [...myTimelineCollabs].sort((a, b) =>
    a.timestamp < b.timestamp ? 1 : -1,
  )[0];

  // Tick state so the bubble can fade out on its own without needing
  // any parent re-render. We sample Date.now() every 2s and compare
  // against the latest collab's timestamp; bubble shows only if the
  // most recent collab arrived within SPEAKING_BUBBLE_TTL_MS.
  const [now, setNow] = useState<number>(() => Date.now());
  useEffect(() => {
    const handle = setInterval(
      () => setNow(Date.now()),
      SPEAKING_TICK_INTERVAL_MS,
    );
    return () => clearInterval(handle);
  }, []);

  const collabAgeMs = latestTimelineCollab
    ? now - new Date(latestTimelineCollab.timestamp).getTime()
    : Number.POSITIVE_INFINITY;
  const speakingContent =
    speaking && collabAgeMs < SPEAKING_BUBBLE_TTL_MS
      ? latestTimelineCollab?.content?.slice(0, 200)
      : undefined;

  const entries: CardEntry[] = [];

  // liveThinkings — SSE-pushed reasoning for this agent (transient).
  liveThinkings
    .filter((lt) => lt.agentName === agentName || lt.agentName === member.role)
    .forEach((lt, i) =>
      entries.push({
        id: `lt-${i}-${lt.ts}`,
        type: '想法',
        content: lt.content,
        time: new Date(lt.ts).toLocaleTimeString(undefined, {
          hour: '2-digit',
          minute: '2-digit',
        }),
      }),
    );

  // Persisted round-table collab (R1 / R3 — Manager turns belong on the
  // Manager card, not here). Sorted chronologically.
  [...myTimelineCollabs]
    .sort((a, b) => (a.timestamp < b.timestamp ? -1 : 1))
    .forEach((c) => {
      const typeLabel: CardEntry['type'] =
        c.msgType.toLowerCase().includes('question')
          ? '提问'
          : c.msgType.toLowerCase().includes('artifact')
            ? '产出'
            : c.msgType.toLowerCase().includes('decision')
              ? '决策'
              : '想法';
      const phaseBadge =
        c.phase === 'consensus_r1'
          ? '[R1]'
          : c.phase === 'consensus_r3'
            ? '[R3]'
            : c.phase
              ? `[${c.phase}]`
              : '';
      entries.push({
        id: `tc-${c.id}`,
        type: typeLabel,
        content: phaseBadge ? `${phaseBadge} ${c.content}` : c.content,
        time: new Date(c.timestamp).toLocaleTimeString(undefined, {
          hour: '2-digit',
          minute: '2-digit',
        }),
      });
    });

  return (
    <>
      {speaking && speakingContent && (
        <div
          className={`${styles.speakingOverlay} ${
            cardIndex % 2 === 0
              ? styles.speakingOverlayLeft
              : styles.speakingOverlayRight
          }`}
          style={{
            bottom: `calc(100% - ${Math.floor(cardIndex / 2) * 312 - 8}px)`,
          }}
        >
          {humanizePreview(speakingContent)}
        </div>
      )}
      <div className={styles.agentItemWrapper}>
        <div
          className={`${styles.container} ${
            speaking ? styles.speaking : ''
          }`}
        >
          <div className={styles.header}>
            <div className={styles.agentDetail}>
              <div className={styles.avatarWrapper}>
                <Avatar
                  icon={<UserOutlined style={{ color: '#ffffff' }} />}
                  size={40}
                  shape="circle"
                  style={{ background: preset.color }}
                />
                {speaking && <div className={styles.onlineDot} />}
              </div>
              <div className={styles.agentInfo}>
                <div className={styles.agentName}>
                  <span>{agentName}</span>
                  <img
                    src={preset.icon}
                    alt="agent-icon"
                    className={styles.agentIcon}
                  />
                </div>
                <div className={styles.agentSkills}>{skills}</div>
              </div>
            </div>
            <div className={styles.agentStatus}>{statusLab}</div>
          </div>
          <div className={styles.agentContent}>
            <div className={styles.agentList}>
              {entries.length === 0 ? (
                <div
                  className={styles.agentMessageItem}
                  style={{ opacity: 0.6, color: '#8a9a9a' }}
                >
                  <div className={styles.agentMessageContent}>
                    (本轮暂无发言)
                  </div>
                </div>
              ) : (
                entries.map((item) => {
                  const typeClass =
                    item.type === '提问'
                      ? styles.agentMessageQuestion
                      : item.type === '产出'
                        ? styles.agentMessageOutput
                        : item.type === '决策'
                          ? styles.agentMessageDecision
                          : '';
                  return (
                    <div
                      key={item.id}
                      className={`${styles.agentMessageItem} ${typeClass}`}
                    >
                      <div className={styles.agentMessageHeader}>
                        <div className={styles.agentMessageTypeWrapper}>
                          <span className={styles.agentMessageType}>
                            {item.type}
                          </span>
                        </div>
                        <span className={styles.agentMessageTime}>
                          {item.time}
                        </span>
                      </div>
                      <div className={styles.agentMessageContent}>
                        <AgentMessageBody content={item.content} />
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

const Agent = ({
  teamMembers,
  timelineCollabs,
  liveThinkings,
}: AgentProps) => {
  if (teamMembers.length === 0) {
    return (
      <div className={styles.agentWrapper}>
        <div className={styles.agentGrid}>
          <div style={{ padding: 24, opacity: 0.6, color: '#8a9a9a' }}>(未分配 agent)</div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.agentWrapper}>
      <div className={styles.agentGrid}>
        {teamMembers.map((m, i) => (
          <AgentCard
            key={m.id}
            member={m}
            timelineCollabs={timelineCollabs}
            liveThinkings={liveThinkings}
            cardIndex={i}
          />
        ))}
      </div>
    </div>
  );
};

export default Agent;
