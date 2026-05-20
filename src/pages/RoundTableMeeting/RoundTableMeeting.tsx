import { useState, useEffect } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Input, Button, Popover, Badge, Avatar as AvataAnt } from "antd";
import {
  getRealtimeClient,
  makeChannel,
  subscribeToChannel,
} from "@/api/realtime";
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
import { useRoundTableData, type AgentTaskItem } from "./useRoundTableData";

const roundTableList = [
  {
    id: "1",
    title: "Round 1 · 开放讨论",
    time: "09:30 - 10:00 · 各抒己见",
    status: "done",
  },
  {
    id: "2",
    title: "Round 2 · 综合",
    time: "10:00 - 10:15 · 归纳共识",
    status: "done",
  },
  {
    id: "3",
    title: "Round 3 · 冲突解决",
    time: "10:15 - 11:00 · 投票收敛",
    status: "active",
  },
  {
    id: "4",
    title: "Round 4 · 各自规划",
    time: "11:00 - 11:30 · 拆分待办",
    status: "pending",
  },
];

const speechTimingList = [
  {
    id: "1",
    name: "前端 已生成 useStreamingChat hook",
    time: "10:45",
  },
  {
    id: "2",
    name: "QA 回归通过",
    time: "10:44",
  },
  {
    id: "3",
    name: "设计 出 16px 角色图标",
    time: "10:43",
  },
  {
    id: "4",
    name: "后端 字段建议 role/content/phase",
    time: "10:42",
  },
];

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

  // Group task items by integer agent FK for O(1) lookup per sidebar agent
  const tasksByAgent = data.taskItems.reduce<Record<number, AgentTaskItem[]>>(
    (acc, t) => {
      (acc[t.agentId] ||= []).push(t);
      return acc;
    },
    {},
  );

  useEffect(() => {
    if (!roundId) return;
    let cleanup: (() => void) | undefined;
    (async () => {
      const client = await getRealtimeClient();
      const channel = makeChannel("execution", roundId);
      const sub = subscribeToChannel(
        client,
        channel,
        (data: Record<string, unknown>) => {
          if (data.event === "skill_proposal_ready") {
            setPurchaseModalVisible(true);
          }
        },
      );
      cleanup = () => sub.cleanup();
    })();
    return () => cleanup?.();
  }, [roundId]);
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
            {data.decisions.length > 0 && (
              <div className={styles.decisionBanner}>
                📌 已固化 {data.decisions.length} 条决策
              </div>
            )}
            {/* Message feed: REST collaborations snapshot + SSE live thinking overlay */}
            <div className={styles.feedContainer}>
              {data.collaborations.length === 0 ? (
                <div className={styles.feedEmpty}>(暂无消息)</div>
              ) : (
                data.collaborations
                  .slice()
                  .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
                  .map((msg) => (
                    <div key={msg.id} className={styles.feedMsg}>
                      <div className={styles.feedMsgHeader}>
                        <span>Agent #{msg.agentId}</span>
                        <span className={styles.feedMsgTime}>
                          {new Date(msg.createdAt).toLocaleTimeString()}
                        </span>
                      </div>
                      <div className={styles.feedMsgBody}>{msg.content}</div>
                    </div>
                  ))
              )}
              {data.liveThinkings.length > 0 && (
                <div className={styles.thinkingPanel}>
                  <span className={styles.thinkingLabel}>最新思考:</span>
                  <span>
                    [{data.liveThinkings[data.liveThinkings.length - 1].agentName}]{' '}
                    {data.liveThinkings[data.liveThinkings.length - 1].content.slice(0, 120)}
                    {data.liveThinkings[data.liveThinkings.length - 1].content.length > 120 ? '...' : ''}
                  </span>
                </div>
              )}
            </div>
            {/* Manager */}
            <div className={styles.managerContainer}>
              <Manager />
            </div>
            <div className={styles.agentConatiner}>
              <Agent />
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
              {roundTableList.map((round) => (
                <div
                  key={round.id}
                  className={`${styles.roundTabelItem} ${
                    round.status === "done"
                      ? styles.roundTabelItemDone
                      : round.status === "active"
                        ? styles.roundTabelItemActive
                        : ""
                  }`}
                >
                  <div className={styles.roundTabelItemTop}>
                    <div
                      className={`${styles.roundTabelItemNum} ${
                        round.status === "done"
                          ? styles.roundTabelItemNumDone
                          : round.status === "active"
                            ? styles.roundTabelItemNumActive
                            : ""
                      }`}
                    >
                      {round.status === "done" ? <CheckOutlined /> : round.id}
                    </div>
                    <div
                      className={`${styles.roundTabelItemTitle} ${
                        round.status === "done"
                          ? styles.roundTabelItemTitleDone
                          : round.status === "active"
                            ? styles.roundTabelItemTitleActive
                            : ""
                      }`}
                    >
                      {round.title}
                    </div>
                    {round.status === "active" && (
                      <div className={styles.activeDot} />
                    )}
                  </div>
                  <div className={styles.meetingTime}>
                    <ClockCircleOutlined />
                    <div className={styles.meetingTimeText}>{round.time}</div>
                  </div>
                </div>
              ))}
            </div>
            <div className={styles.speechTiming}>
              <div className={styles.speechTimingTitle}>当前发言时序</div>
              <div className={styles.speechTimingList}>
                {speechTimingList.map((item) => {
                  const [role, ...contentParts] = item.name.split(" ");
                  const content = contentParts.join(" ");
                  return (
                    <div key={item.id} className={styles.speechTimingItem}>
                      <div className={styles.speechTimingTime}>{item.time}</div>
                      <div className={styles.speechTimingContent}>
                        <span className={styles.speechTimingDot}></span>
                        <span className={styles.speechTimingRole}>{role}</span>
                        <span className={styles.speechTimingText}>
                          {content}
                        </span>
                      </div>
                    </div>
                  );
                })}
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
