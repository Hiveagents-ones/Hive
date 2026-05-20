import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import roundTableFrontEndIcon from "@/assets/roundTable_front_end_icon.png";
import roundTableQAIcon from "@/assets/roundTable_QA_icon.png";
import roundTableUiIcon from "@/assets/roundTable_ui_icon.png";
import roundTableBackendIcon from "@/assets/roundTable_backend_icon.png";
import styles from "./Agent.module.css";
import type {
  TeamMember,
  AgentThinking,
  AgentCollaboration,
  LiveCollab,
  LiveThinking,
} from "../../useRoundTableData";

export interface AgentProps {
  teamMembers: TeamMember[];
  thinkings: AgentThinking[];
  collaborations: AgentCollaboration[];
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
  // fallback: generic
  return { icon: roundTableFrontEndIcon, color: '#A7D9B844' };
}

// Map backend MemberStatus enum to CN status label shown on card.
function statusLabel(status: string): { label: string; speaking: boolean } {
  if (status === 'Working') return { label: '发言中', speaking: true };
  if (status === 'Complete') return { label: '已完成', speaking: false };
  if (status === 'Error') return { label: '出错', speaking: false };
  return { label: '聆听', speaking: false };
}

// Classify a collaboration message into 想法/提问/产出/决策 based on msg_type
// or content heuristic (best-effort, since backend doesn't tag in CN).
function classify(msgType: string, content: string): '想法' | '提问' | '产出' | '决策' {
  const t = msgType.toLowerCase();
  if (t.includes('question') || content.includes('?') || content.includes('?')) return '提问';
  if (t.includes('decision') || t.includes('decide')) return '决策';
  if (t.includes('output') || t.includes('result') || t.includes('artifact')) return '产出';
  return '想法';
}

const Agent = ({
  teamMembers,
  thinkings,
  collaborations,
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

  // For each team member, compute card data on the fly.
  type CardEntry = {
    type: '想法' | '提问' | '产出' | '决策';
    content: string;
    time: string;
    target?: string;
    id: string;
  };

  const cardsData = teamMembers.map((m) => {
    const preset = rolePreset(m.role || m.agent?.name || '');
    const { label: statusLab, speaking } = statusLabel(m.status);
    const agentName = m.agent?.name || m.role || '未命名';
    const skills = m.persona || m.agent?.duty || m.role || '通用';
    const agentNoVal = m.agent?.agentNo || '';

    // Speaking content: latest liveCollab where senderAgentId matches this agent's agent_no
    const latestLiveCollab = [...liveCollabs]
      .reverse()
      .find((c) =>
        agentNoVal
          ? c.senderAgentId === agentNoVal || c.senderAgentId.includes(agentNoVal)
          : c.senderRole === m.role,
      );
    const speakingContent = speaking
      ? latestLiveCollab?.content?.slice(0, 200)
      : undefined;

    // Card message list: combine thinkings (filter by agentId) + collaborations
    // (filter by agentId) + SSE liveThinkings (filter by agent_name).
    // Use most recent 3.
    const entries: CardEntry[] = [];

    thinkings
      .filter((t) => t.agentId === m.agent?.id)
      .slice(0, 3)
      .forEach((t) =>
        entries.push({
          id: `t-${t.id}`,
          type: '想法',
          content: t.content,
          time: new Date(t.createdAt).toLocaleTimeString(undefined, {
            hour: '2-digit',
            minute: '2-digit',
          }),
        }),
      );

    collaborations
      .filter((c) => c.agentId === m.agent?.id)
      .slice(0, 3)
      .forEach((c) =>
        entries.push({
          id: `c-${c.id}`,
          type: classify('', c.content),
          content: c.content,
          time: new Date(c.createdAt).toLocaleTimeString(undefined, {
            hour: '2-digit',
            minute: '2-digit',
          }),
        }),
      );

    liveThinkings
      .filter((lt) => lt.agentName === agentName || lt.agentName === m.role)
      .slice(-2)
      .forEach((lt, i) =>
        entries.push({
          id: `lt-${i}-${lt.ts}`,
          type: lt.thinkingType === 'planning' ? '想法' : '想法',
          content: lt.content,
          time: new Date(lt.ts).toLocaleTimeString(undefined, {
            hour: '2-digit',
            minute: '2-digit',
          }),
        }),
      );

    return {
      member: m,
      preset,
      statusLab,
      speaking,
      speakingContent,
      agentName,
      skills,
      entries: entries.slice(0, 3),
    };
  });

  return (
    <div className={styles.agentWrapper}>
      {cardsData.map((card, index) =>
        card.speaking && card.speakingContent ? (
          <div
            key={`speak-${card.member.id}`}
            className={`${styles.speakingOverlay} ${
              index % 2 === 0
                ? styles.speakingOverlayLeft
                : styles.speakingOverlayRight
            }`}
            style={{
              bottom: `calc(100% - ${Math.floor(index / 2) * 312 - 8}px)`,
            }}
          >
            {card.speakingContent}
          </div>
        ) : null,
      )}
      <div className={styles.agentGrid}>
        {cardsData.map((card) => (
          <div key={card.member.id} className={styles.agentItemWrapper}>
            <div
              className={`${styles.container} ${
                card.speaking ? styles.speaking : ''
              }`}
            >
              <div className={styles.header}>
                <div className={styles.agentDetail}>
                  <div className={styles.avatarWrapper}>
                    <Avatar
                      icon={<UserOutlined style={{ color: '#ffffff' }} />}
                      size={40}
                      shape="circle"
                      style={{ background: card.preset.color }}
                    />
                    {card.speaking && <div className={styles.onlineDot} />}
                  </div>
                  <div className={styles.agentInfo}>
                    <div className={styles.agentName}>
                      <span>{card.agentName}</span>
                      <img
                        src={card.preset.icon}
                        alt="agent-icon"
                        className={styles.agentIcon}
                      />
                    </div>
                    <div className={styles.agentSkills}>{card.skills}</div>
                  </div>
                </div>
                <div className={styles.agentStatus}>{card.statusLab}</div>
              </div>
              <div className={styles.agentContent}>
                <div className={styles.agentList}>
                  {card.entries.length === 0 ? (
                    <div
                      className={styles.agentMessageItem}
                      style={{ opacity: 0.6 }}
                    >
                      <div className={styles.agentMessageContent}>
                        (暂无消息)
                      </div>
                    </div>
                  ) : (
                    card.entries.map((item) => {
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
                              {item.type === '提问' && item.target && (
                                <span className={styles.agentMessageTarget}>
                                  → @{item.target}
                                </span>
                              )}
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
        ))}
      </div>
    </div>
  );
};

export default Agent;
