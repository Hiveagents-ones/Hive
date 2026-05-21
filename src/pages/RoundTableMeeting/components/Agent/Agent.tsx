import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import roundTableFrontEndIcon from "@/assets/roundTable_front_end_icon.png";
import roundTableQAIcon from "@/assets/roundTable_QA_icon.png";
import roundTableUiIcon from "@/assets/roundTable_ui_icon.png";
import roundTableBackendIcon from "@/assets/roundTable_backend_icon.png";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import styles from "./Agent.module.css";
import type {
  TeamMember,
  AgentThinking,
  AgentCollaboration,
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

function statusLabel(status: string): { label: string; speaking: boolean } {
  if (status === 'Working') return { label: '发言中', speaking: true };
  if (status === 'Complete') return { label: '已完成', speaking: false };
  if (status === 'Error') return { label: '出错', speaking: false };
  return { label: '聆听', speaking: false };
}

function classify(msgType: string, content: string): '想法' | '提问' | '产出' | '决策' {
  const t = msgType.toLowerCase();
  if (t.includes('question') || content.includes('?') || content.includes('?')) return '提问';
  if (t.includes('decision') || t.includes('decide')) return '决策';
  if (t.includes('output') || t.includes('result') || t.includes('artifact')) return '产出';
  return '想法';
}

type CardEntry = {
  type: '想法' | '提问' | '产出' | '决策';
  content: string;
  time: string;
  target?: string;
  id: string;
};

/**
 * Per-agent card with infinite-scrolling thinkings + collaborations.
 * Extracted into its own component so each agent owns an independent
 * usePaginatedList instance — react requires stable hook order, which
 * a loop inside the parent would violate.
 */
function AgentCard({
  member,
  projectId,
  liveCollabs,
  liveThinkings,
  cardIndex,
}: {
  member: TeamMember;
  projectId: number | null;
  liveCollabs: LiveCollab[];
  liveThinkings: LiveThinking[];
  cardIndex: number;
}) {
  const preset = rolePreset(member.role || member.agent?.name || '');
  const { label: statusLab, speaking } = statusLabel(member.status);
  const agentName = member.agent?.name || member.role || '未命名';
  const skills = member.persona || member.agent?.duty || member.role || '通用';
  const agentNoVal = member.agent?.agentNo || '';

  const thinkings = usePaginatedList<AgentThinking>({
    endpoint: '/agent-thinkings/',
    params: {
      project: projectId ?? undefined,
      agent: member.agent?.id ?? undefined,
      ordering: '-created_at',
    },
    enabled: projectId != null && member.agent?.id != null,
  });
  const collaborations = usePaginatedList<AgentCollaboration>({
    endpoint: '/agent-collaborations/',
    params: {
      project: projectId ?? undefined,
      agent: member.agent?.id ?? undefined,
      ordering: '-created_at',
    },
    enabled: projectId != null && member.agent?.id != null,
  });

  const thinkSentinelRef = useInfiniteScroll(
    thinkings.hasMore && !thinkings.loading,
    thinkings.loadMore,
  );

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

  // Merge paginated thinkings + collaborations + transient SSE liveThinkings.
  // No slice(0, 3) — the full list is scrollable.
  const entries: CardEntry[] = [];
  thinkings.items.forEach((t) =>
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
  collaborations.items.forEach((c) =>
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
              {entries.length === 0 && !thinkings.loading && !collaborations.loading ? (
                <div
                  className={styles.agentMessageItem}
                  style={{ opacity: 0.6 }}
                >
                  <div className={styles.agentMessageContent}>
                    (暂无消息)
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
              <div ref={thinkSentinelRef} style={{ height: 1 }} />
              {(thinkings.loading || collaborations.loading) && (
                <div style={{ opacity: 0.5, padding: 4, fontSize: 11 }}>
                  加载中…
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

const Agent = ({
  projectId,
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
            projectId={projectId}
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
