import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import roundTableFrontEndIcon from "@/assets/roundTable_front_end_icon.png";
import roundTableQAIcon from "@/assets/roundTable_QA_icon.png";
import roundTableUiIcon from "@/assets/roundTable_ui_icon.png";
import roundTableBackendIcon from "@/assets/roundTable_backend_icon.png";
import styles from "./Agent.module.css";
import type {
  TeamMember,
  LiveCollab,
  LiveThinking,
} from "../../useRoundTableData";

export interface AgentProps {
  projectId: number | null;
  teamMembers: TeamMember[];
  liveCollabs: LiveCollab[];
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
 *   - Card entries come purely from the SSE live channel:
 *     ``liveThinkings`` (agent_thinking events) +
 *     ``liveCollabs`` (collaboration_message events from the round-table
 *     consensus phase).
 *   - speakingContent likewise uses the most recent live collab matching
 *     this agent's ``agentNo``.
 */
function AgentCard({
  member,
  liveCollabs,
  liveThinkings,
  cardIndex,
}: {
  member: TeamMember;
  liveCollabs: LiveCollab[];
  liveThinkings: LiveThinking[];
  cardIndex: number;
}) {
  const preset = rolePreset(member.role || member.agent?.name || '');
  const { label: statusLab, speaking } = statusLabel(member.status);
  const agentName = member.agent?.name || member.role || '未命名';
  const skills = member.persona || member.agent?.duty || member.role || '通用';
  const agentNoVal = member.agent?.agentNo || '';

  const latestLiveCollab = [...liveCollabs]
    .reverse()
    .find((c) =>
      agentNoVal
        ? c.senderAgentId === agentNoVal || c.senderAgentId.includes(agentNoVal)
        : c.senderRole === member.role,
    );
  const speakingContent = speaking
    ? latestLiveCollab?.content?.slice(0, 200)
    : undefined;

  const entries: CardEntry[] = [];

  // liveThinkings — SSE-pushed reasoning for this agent during R1-R4.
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

  // liveCollabs from this sender — agent's contribution to the round-table
  // discussion (broadcast / question / answer / artifact-share).
  liveCollabs
    .filter((c) =>
      agentNoVal
        ? c.senderAgentId === agentNoVal || c.senderAgentId.includes(agentNoVal)
        : c.senderRole === member.role,
    )
    .forEach((c, i) => {
      const typeLabel: CardEntry['type'] =
        c.msgType.toLowerCase().includes('question')
          ? '提问'
          : c.msgType.toLowerCase().includes('artifact')
            ? '产出'
            : c.msgType.toLowerCase().includes('decision')
              ? '决策'
              : '想法';
      entries.push({
        id: `lc-${i}-${c.ts}`,
        type: typeLabel,
        content: c.content,
        time: new Date(c.ts).toLocaleTimeString(undefined, {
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
          {speakingContent}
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
                  style={{ opacity: 0.6 }}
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
                        {item.content}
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
  liveCollabs,
  liveThinkings,
}: AgentProps) => {
  if (teamMembers.length === 0) {
    return (
      <div className={styles.agentWrapper}>
        <div className={styles.agentGrid}>
          <div style={{ padding: 24, opacity: 0.6 }}>(未分配 agent)</div>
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
            liveCollabs={liveCollabs}
            liveThinkings={liveThinkings}
            cardIndex={i}
          />
        ))}
      </div>
    </div>
  );
};

export default Agent;
