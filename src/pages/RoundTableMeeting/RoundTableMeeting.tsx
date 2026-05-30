import { Input, Button } from "antd";
import {
  PaperClipOutlined,
  SendOutlined,
  ClockCircleOutlined,
  CheckOutlined,
} from "@ant-design/icons";
import roundTableBodySidebarIcon from "@/assets/roundTable_bodySidebar_icon.png";
import roundTableEndMeetingBtnIcon from "@/assets/roundTable_end_meeting_btn_icon.png";
import Manager from "./components/Manager/Manager";
import Agent from "./components/Agent/Agent";
import styles from "./RoundTableMeeting.module.css";
import { RoundTableLayout } from "./components/RoundTableLayout/RoundTableLayout";
import { useRoundTableLayout } from "./components/RoundTableLayout/context";

const ROUND_STAGES: Array<{
  index: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
}> = [
  { index: 1, title: "Round 1 · 开放讨论", subtitle: "各抒己见" },
  { index: 2, title: "Round 2 · Manager 综合", subtitle: "归纳共识 / 识别分歧" },
  { index: 3, title: "Round 3 · 冲突解决", subtitle: "投票收敛 + 决策固化" },
  { index: 4, title: "Round 4 · 各自规划", subtitle: "拆分待办" },
  { index: 5, title: "Round 5 · 环检测", subtitle: "DFS 清除循环依赖" },
];

export const MeetingBody = () => {
  const {
    data,
    projectId,
    decisionsList,
    stageStatuses,
    filteredTimelineCollabs,
    isViewingLatestRound,
    setPurchaseModalVisible,
  } = useRoundTableLayout();

  // Transient SSE thinkings only belong to the live (latest) round; suppress
  // them when the user is reviewing a historical round.
  const scopedLiveThinkings = isViewingLatestRound ? data.liveThinkings : [];

  return (
    <div className={styles.body}>
      <div className={styles.bodyContent}>
        {decisionsList.items.length > 0 && (
          <div className={styles.decisionBanner}>
            📌 已固化 {decisionsList.items.length} 条决策
          </div>
        )}
        <div className={styles.managerContainer}>
          <Manager
            projectId={projectId}
            timelineCollabs={filteredTimelineCollabs}
          />
        </div>
        <div className={styles.agentConatiner}>
          <Agent
            projectId={projectId}
            teamMembers={data.teamMembers}
            timelineCollabs={filteredTimelineCollabs}
            liveThinkings={scopedLiveThinkings}
          />
        </div>
      </div>
      <div className={styles.bodySidebar}>
        <div className={styles.bodySidebarHeader}>
          <div className={styles.bodySidebarHeaderDetail}>
            <div className={styles.bodySidebarHeaderTitle}>会议议程</div>
            <div className={styles.bodySidebarHeaderSubtitle}>
              共 5 阶段 ·{" "}
              {(() => {
                const activeIdx = stageStatuses.findIndex(
                  (s) => s === "active",
                );
                if (activeIdx >= 0) return `R${activeIdx + 1} 进行中`;
                if (stageStatuses.every((s) => s === "done"))
                  return "已完成";
                return "准备中";
              })()}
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
            const status = stageStatuses[idx];
            return (
              <div
                key={stage.index}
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
                    {status === "done" ? <CheckOutlined /> : stage.index}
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
                  <div className={styles.meetingTimeText}>
                    {stage.subtitle}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className={styles.speechTiming}>
          <div className={styles.speechTimingTitle}>当前发言时序</div>
          <div className={styles.speechTimingList}>
            {(() => {
              type SpeechEntry = { id: string; role: string; content: string; time: string };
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
              if (liveEntries.length === 0) {
                return <div className={styles.speechTimingItem} style={{ color: '#8a9a9a' }}>(暂无发言)</div>;
              }
              return liveEntries.map(item => (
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
          <img
            src={roundTableEndMeetingBtnIcon}
            className={styles.endMeetingButtonIcon}
          />
        </Button>
      </div>
    </div>
  );
};

const MeetingFooter = () => {
  return (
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
  );
};

const RoundTableMeeting = () => {
  return (
    <RoundTableLayout activeTab="meeting">
      <MeetingBody />
      <MeetingFooter />
    </RoundTableLayout>
  );
};

export default RoundTableMeeting;
