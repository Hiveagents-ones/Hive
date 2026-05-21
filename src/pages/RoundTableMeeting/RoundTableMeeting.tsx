import { useState, useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Input, Button, Popover, Badge, Avatar as AvataAnt } from "antd";
import {
  BellOutlined,
  PaperClipOutlined,
  SendOutlined,
  ClockCircleOutlined,
  CheckOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { NotificationPanel } from "@/components/NotificationPanel";
import { CapabilityPurchaseModal } from "@/components/CapabilityPurchaseModal";
import { useNotifications } from "@/hooks/useNotifications";
import logoNight from "@/assets/logo-night.png";
import logoDay from "@/assets/logo-day.png";
import { useDarkModeValue } from "@/hooks/useDarkMode";
import roundTableBodySidebarIcon from "@/assets/roundTable_bodySidebar_icon.png";
import roundTableEndMeetingBtnIcon from "@/assets/roundTable_end_meeting_btn_icon.png";
import Manager from "./components/Manager/Manager";
import Agent from "./components/Agent/Agent";
import styles from "./RoundTableMeeting.module.css";
import {
  useRoundTableData,
  type AgentTaskItem,
  type AgentCollaboration,
  type ProjectDecision,
} from "./useRoundTableData";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";

// Static协作流程 4-stage taxonomy. Status (done/active/pending) is derived
// at render time from real ExecutionRound.status — these aren't separate
// ExecutionRound rows, they're the conceptual phases of round协作.
const ROUND_STAGES = [
  { id: "1", title: "Round 1 · 开放讨论", time: "各抒己见" },
  { id: "2", title: "Round 2 · 综合", time: "归纳共识" },
  { id: "3", title: "Round 3 · 冲突解决", time: "投票收敛" },
  { id: "4", title: "Round 4 · 各自规划", time: "拆分待办" },
];

/**
 * Derive each stage's status from the live ExecutionRound.status.
 * Best-effort mapping (backend has no per-stage state):
 *   - completed/cancelled/failed → all done
 *   - running/executing → stage 3 active, 1+2 done, 4 pending
 *   - pending/queued → stage 1 active
 */
function deriveStageStatus(roundStatus: string | undefined, idx: number): 'done' | 'active' | 'pending' {
  if (!roundStatus) return idx === 0 ? 'active' : 'pending';
  const s = roundStatus.toLowerCase();
  if (s === 'completed' || s === 'cancelled' || s === 'failed') return 'done';
  if (s === 'running' || s === 'executing') {
    return idx < 2 ? 'done' : idx === 2 ? 'active' : 'pending';
  }
  return idx === 0 ? 'active' : 'pending';
}

const RoundTableMeeting = () => {
  const [notifOpen, setNotifOpen] = useState<boolean>(false);
  const [purchaseModalVisible, setPurchaseModalVisible] =
    useState<boolean>(false);
  // roundId: prefer path param `/round/:roundId`, fall back to legacy
  // `?roundId=<id>` query for backward compat. When both are missing
  // the SSE subscription is skipped gracefully.
  const { roundId: routeRoundId } = useParams<{ roundId: string }>();
  const [searchParams] = useSearchParams();
  const roundId = routeRoundId || searchParams.get("roundId");
  const isDarkMode = useDarkModeValue();
  const data = useRoundTableData(roundId);

  // Paginated REST snapshots — each card scrolls independently. Page 1
  // (20 rows) loads automatically; useInfiniteScroll's sentinel pulls
  // the next page when it enters the viewport.
  const projectId = data.round?.project ?? null;
  const collaborationsList = usePaginatedList<AgentCollaboration>({
    endpoint: "/agent-collaborations/",
    params: { project: projectId ?? undefined, ordering: "-created_at" },
    enabled: projectId != null,
  });
  const taskItemsList = usePaginatedList<AgentTaskItem>({
    endpoint: "/agent-task-items/",
    params: { project: projectId ?? undefined, ordering: "order" },
    enabled: projectId != null,
  });
  const decisionsList = usePaginatedList<ProjectDecision>({
    endpoint: "/decisions/",
    params: { project: projectId ?? undefined },
    enabled: projectId != null,
  });

  const feedSentinelRef = useInfiniteScroll(
    collaborationsList.hasMore && !collaborationsList.loading,
    collaborationsList.loadMore,
  );

  // Group task items by integer agent FK for O(1) lookup per sidebar agent
  const tasksByAgent = taskItemsList.items.reduce<Record<number, AgentTaskItem[]>>(
    (acc, t) => {
      (acc[t.agent] ||= []).push(t);
      return acc;
    },
    {},
  );

  // Open purchase modal when hook signals a skill_proposal_ready SSE event.
  // The actual SSE subscription lives in useRoundTableData to avoid duplicate channel.
  useEffect(() => {
    if (data.skillProposalReadyAt) {
      setPurchaseModalVisible(true);
    }
  }, [data.skillProposalReadyAt]);
  const {
    notifications,
    unreadCount,
    loading: notifLoading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  return (
    <div className={styles.container}>
      {/* sidebar */}
      <div className={styles.sidebarContent}>
        <div className={styles.sidebarHeader}>
          <div className={styles.logoBody}>
            <img
              src={isDarkMode ? logoNight : logoDay}
              alt="logo"
              className={styles.logo}
            />
          </div>
          <div className={styles.logoText}>
            <div className={styles.logoTitle}>Ones</div>
            <div className={styles.logoSubtitle}>协作空间</div>
          </div>
        </div>
        <div className={styles.sidebarBody}>
          <div className={styles.sideTitle}>正在协作</div>
          <div className={styles.agentList}>
            {data.loading ? (
              <div className={styles.sidebarLoading}>加载中…</div>
            ) : data.error ? (
              <div className={styles.sidebarLoading}>{data.error}</div>
            ) : data.teamMembers.length === 0 ? (
              <div className={styles.sidebarLoading}>未分配 agent</div>
            ) : (
              data.teamMembers.map((m) => {
                const displayName = m.agent?.name || m.role || "未命名";
                const statusClass =
                  m.status === "Working"
                    ? styles.agentStatusWorking
                    : m.status === "Complete"
                      ? styles.agentStatusComplete
                      : m.status === "Error"
                        ? styles.agentStatusError
                        : styles.agentStatusAwait;
                const agentTasks = m.agent?.id != null ? (tasksByAgent[m.agent.id] ?? []) : [];
                return (
                  <div key={m.id} className={styles.agentItem}>
                    <div className={styles.agentItemRow}>
                      <div className={styles.agentBody}>
                        <AvataAnt
                          icon={
                            <UserOutlined
                              style={{
                                color:
                                  "var(--v-round-table-meeting-agent-name-text-color)",
                              }}
                            />
                          }
                          size={24}
                          shape="square"
                          style={{
                            background: "#a7d9b822",
                          }}
                        />
                        <div className={styles.agentName}>{displayName}</div>
                      </div>
                      <div className={`${styles.agentStatus} ${statusClass}`}></div>
                    </div>
                    {agentTasks.length > 0 && (
                      <ul className={styles.agentTaskList}>
                        {agentTasks.slice(0, 5).map((t) => (
                          <li key={t.id} className={t.isChecked ? styles.taskDone : ''}>
                            <span>{t.isChecked ? '✓' : '○'}</span>
                            <span>{t.content}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
      <div className={styles.main}>
        {/* header */}
        <div className={styles.header}>
          <div className={styles.headerLeft}>
            <div className={styles.headerTitleBody}>
              <div className={styles.headerTitleIcon}>
                <div className={styles.dot}></div>
              </div>
              <div className={styles.headerTitleText}>
                <div className={styles.headerTitle}>#智能协作</div>
                <div className={styles.headerSubtitle}>
                  第 {data.round?.roundNumber ?? '?'} 轮 · {data.round?.status ?? '准备中'}
                  {' · '}
                  {data.teamMembers.filter(m => m.status === 'Working').length}
                  /
                  {data.teamMembers.length} 位智能体在线
                </div>
              </div>
            </div>
            <div className={styles.headerTab}>
              <div className={styles.tabItem}>会话</div>
            </div>
          </div>
          <div className={styles.headerRight}>
            <div className={styles.typeSwitch}>
              <Button
                className={`${styles.typeButton} ${styles.typeButtonActive}`}
              >
                详细
              </Button>
              <Button className={styles.typeButton}>简报</Button>
            </div>
            <Popover
              content={
                <NotificationPanel
                  notifications={notifications}
                  unreadCount={unreadCount}
                  loading={notifLoading}
                  onMarkAsRead={markAsRead}
                  onMarkAllAsRead={markAllAsRead}
                  onDelete={deleteNotification}
                  onClose={() => setNotifOpen(false)}
                />
              }
              trigger="click"
              open={notifOpen}
              onOpenChange={setNotifOpen}
              placement="bottomRight"
              arrow={false}
            >
              <Badge count={unreadCount} size="small" offset={[-4, 4]}>
                <AvataAnt
                  size={43}
                  icon={<BellOutlined style={{ color: "#9DB1AE" }} />}
                  style={{ cursor: "pointer" }}
                />
              </Badge>
            </Popover>
          </div>
        </div>
        {/* body  */}
        <div className={styles.body}>
          <div className={styles.bodyContent}>
            {/* Decisions banner: shown when any project decision has been recorded */}
            {decisionsList.items.length > 0 && (
              <div className={styles.decisionBanner}>
                📌 已固化 {decisionsList.items.length} 条决策
              </div>
            )}
            {/* Message feed: paginated REST collaborations + SSE live overlay */}
            <div className={styles.feedContainer}>
              {collaborationsList.items.length === 0 && !collaborationsList.loading ? (
                <div className={styles.feedEmpty}>(暂无消息)</div>
              ) : (
                collaborationsList.items
                  .slice()
                  .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
                  .map((msg) => (
                    <div key={msg.id} className={styles.feedMsg}>
                      <div className={styles.feedMsgHeader}>
                        <span>Agent #{msg.agent}</span>
                        <span className={styles.feedMsgTime}>
                          {new Date(msg.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className={styles.feedMsgBody}>{msg.content}</div>
                    </div>
                  ))
              )}
              <div ref={feedSentinelRef} style={{ height: 1 }} />
              {collaborationsList.loading && (
                <div style={{ opacity: 0.5, padding: 4, fontSize: 11 }}>
                  加载中…
                </div>
              )}
              {data.liveThinkings.length > 0 && (
                <div className={styles.thinkingPanel}>
                  <span className={styles.thinkingLabel}>💭 最新思考:</span>
                  <span>
                    [{data.liveThinkings[data.liveThinkings.length - 1].agentName}]{' '}
                    {data.liveThinkings[data.liveThinkings.length - 1].content.slice(0, 120)}
                    {data.liveThinkings[data.liveThinkings.length - 1].content.length > 120 ? '...' : ''}
                  </span>
                </div>
              )}
              {data.liveCollabs.slice(-3).map((c, i) => (
                <div
                  key={`live-${i}-${c.ts}`}
                  className={styles.liveCollabPanel}
                >
                  <div className={styles.liveCollabHeader}>
                    <span>{c.senderRole || c.senderAgentId.slice(0, 18)}</span>
                    <span>{new Date(c.ts).toLocaleTimeString()}</span>
                  </div>
                  <div className={styles.liveCollabBody}>
                    {c.content.slice(0, 180)}
                    {c.content.length > 180 ? '…' : ''}
                  </div>
                </div>
              ))}
            </div>
            {/* Manager / Agent each own their paginated REST queries — they
                only need projectId + transient SSE state to stay in sync. */}
            <div className={styles.managerContainer}>
              <Manager
                projectId={projectId}
                liveCollabs={data.liveCollabs}
              />
            </div>
            <div className={styles.agentConatiner}>
              <Agent
                projectId={projectId}
                teamMembers={data.teamMembers}
                liveCollabs={data.liveCollabs}
                liveThinkings={data.liveThinkings}
              />
            </div>
          </div>
          <div className={styles.bodySidebar}>
            <div className={styles.bodySidebarHeader}>
              <div className={styles.bodySidebarHeaderDetail}>
                <div className={styles.bodySidebarHeaderTitle}>会议议程</div>
                <div className={styles.bodySidebarHeaderSubtitle}>
                  共 4 轮 · 第 3 轮进行中
                </div>
              </div>
              <img
                src={roundTableBodySidebarIcon}
                alt="icon"
                className={styles.bodySidebarHeaderIcon}
              />
            </div>
            <div className={styles.roundTabelList}>
              {ROUND_STAGES.map((stage, idx) => {
                const status = deriveStageStatus(data.round?.status, idx);
                return (
                <div
                  key={stage.id}
                  className={`${styles.roundTabelItem} ${
                    status === "done"
                      ? styles.roundTabelItemDone
                      : status === "active"
                        ? styles.roundTabelItemActive
                        : ""
                  }`}
                >
                  <div className={styles.roundTabelItemTop}>
                    <div
                      className={`${styles.roundTabelItemNum} ${
                        status === "done"
                          ? styles.roundTabelItemNumDone
                          : status === "active"
                            ? styles.roundTabelItemNumActive
                            : ""
                      }`}
                    >
                      {status === "done" ? <CheckOutlined /> : stage.id}
                    </div>
                    <div
                      className={`${styles.roundTabelItemTitle} ${
                        status === "done"
                          ? styles.roundTabelItemTitleDone
                          : status === "active"
                            ? styles.roundTabelItemTitleActive
                            : ""
                      }`}
                    >
                      {stage.title}
                    </div>
                    {status === "active" && (
                      <div className={styles.activeDot} />
                    )}
                  </div>
                  <div className={styles.meetingTime}>
                    <ClockCircleOutlined />
                    <div className={styles.meetingTimeText}>{stage.time}</div>
                  </div>
                </div>
                );
              })}
            </div>
            <div className={styles.speechTiming}>
              <div className={styles.speechTimingTitle}>当前发言时序</div>
              <div className={styles.speechTimingList}>
                {(() => {
                  // Merge REST collaborations (integer agent FK) with live
                  // SSE collabs (string id). Latest 4, newest-first.
                  type SpeechEntry = { id: string; role: string; content: string; time: string };
                  const restEntries: SpeechEntry[] = collaborationsList.items
                    .slice()
                    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
                    .slice(0, 4)
                    .map(c => ({
                      id: `rest-${c.id}`,
                      role: `Agent #${c.agent}`,
                      content: c.content,
                      time: new Date(c.createdAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
                    }));
                  const liveEntries: SpeechEntry[] = data.liveCollabs
                    .slice()
                    .reverse()
                    .slice(0, 4)
                    .map((c, i) => ({
                      id: `live-${i}-${c.ts}`,
                      role: c.senderRole || c.senderAgentId.slice(0, 14),
                      content: c.content,
                      time: new Date(c.ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
                    }));
                  const merged = [...liveEntries, ...restEntries].slice(0, 4);
                  if (merged.length === 0) {
                    return <div className={styles.speechTimingItem}>(暂无发言)</div>;
                  }
                  return merged.map(item => (
                    <div key={item.id} className={styles.speechTimingItem}>
                      <div className={styles.speechTimingTime}>{item.time}</div>
                      <div className={styles.speechTimingContent}>
                        <span className={styles.speechTimingDot}></span>
                        <span className={styles.speechTimingRole}>{item.role}</span>
                        <span className={styles.speechTimingText}>
                          {item.content.slice(0, 60)}
                          {item.content.length > 60 ? '…' : ''}
                        </span>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>
            <div className={styles.sidebarDivider}></div>
            <Button
              className={styles.endMeetingButton}
              onClick={() => setPurchaseModalVisible(true)}
            >
              散会并整理采购清单
              {/* <FileTextOutlined /> */}
              <img
                src={roundTableEndMeetingBtnIcon}
                className={styles.endMeetingButtonIcon}
              />
            </Button>
          </div>
        </div>
        {/* footer */}
        <div className={styles.footer}>
          <div className={styles.reminder}>
            <Button className={styles.reminderButton}>@全员</Button>
            <Button className={styles.reminderButton}>/决策</Button>
          </div>
          <Input
            className={styles.chatInput}
            placeholder="向会议室提问、@某个智能体、或用 /决策 固定一条共识…"
            suffix={
              <div className={styles.inputActions}>
                <PaperClipOutlined className={styles.attachIcon} />
                <Button className={styles.sendButton}>
                  <SendOutlined />
                </Button>
              </div>
            }
            disabled
          />
          <div className={styles.agentOnline}>
            <span className={styles.onlineDot}></span>
            <span>4 个智能体在线</span>
          </div>
        </div>
      </div>
      <CapabilityPurchaseModal
        visible={purchaseModalVisible}
        roundId={roundId || ""}
        onClose={() => setPurchaseModalVisible(false)}
        onConfirm={() => {
          setPurchaseModalVisible(false);
        }}
      />
    </div>
  );
};
export default RoundTableMeeting;
