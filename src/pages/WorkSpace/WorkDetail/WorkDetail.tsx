import { useState, useRef } from "react";
import { Avatar, Button } from "antd";
import {
  UserOutlined,
  CaretUpOutlined,
  CaretDownOutlined,
  FileOutlined,
} from "@ant-design/icons";
import styles from "./WorkDetail.module.css";

const stats = [
  { value: "4h", label: "已耗时" },
  { value: "$8", label: "累计费用" },
  { value: "6h", label: "预计耗时" },
  { value: "$18", label: "预计费用" },
];

const boardItems = [
  {
    label: "即将处理",
    count: 3,
    icon: "📋",
    iconClass: styles.iconPending,
    cardClass: styles.cardPending,
    countClass: styles.countPending,
  },
  {
    label: "正在处理",
    count: 2,
    icon: "⚡",
    iconClass: styles.iconProcessing,
    cardClass: styles.cardProcessing,
    countClass: styles.countProcessing,
  },
  {
    label: "已经处理",
    count: 8,
    icon: "✓",
    iconClass: styles.iconDone,
    cardClass: styles.cardDone,
    countClass: styles.countDone,
  },
];

interface Subtask {
  name: string;
  progress: number;
}

interface Agent {
  name: string;
  status: string;
  statusType: "working" | "waiting" | "done";
  message: string;
  currentWork: string;
  subtasks: Subtask[];
  skills: string[];
  deliverables: string[];
}

const agentTemplates = [
  {
    currentWork: "解析用户需求文档，提取关键功能点并生成初步任务列表",
    subtasks: [
      { name: "需求分析", progress: 80 },
      { name: "任务拆分", progress: 100 },
      { name: "优先级排序", progress: 0 },
    ],
    skills: ["需求分析", "任务规划", "文档处理"],
    deliverables: ["需求分析文档", "任务清单"],
  },
  {
    currentWork: "等待上游任务完成后开始代码实现",
    subtasks: [
      { name: "接口设计", progress: 0 },
      { name: "代码编写", progress: 0 },
    ],
    skills: ["前端开发", "React", "TypeScript"],
    deliverables: ["组件代码", "接口文档"],
  },
  {
    currentWork: "已完成代码审查，所有测试用例通过",
    subtasks: [
      { name: "代码审查", progress: 100 },
      { name: "单元测试", progress: 100 },
      { name: "集成测试", progress: 100 },
    ],
    skills: ["代码审查", "测试", "CI/CD"],
    deliverables: ["测试报告", "审查记录"],
  },
];

const agents: Agent[] = [
  {
    name: "Agent-Alpha",
    status: "工作中",
    statusType: "working",
    message: "正在解析需求文档并生成任务列表...",
    ...agentTemplates[0],
  },
  {
    name: "Agent-Beta",
    status: "等待中",
    statusType: "waiting",
    message: "等待上游任务完成",
    ...agentTemplates[1],
  },
  {
    name: "Agent-Gamma",
    status: "已完成",
    statusType: "done",
    message: "代码审查已通过，所有测试用例全部通过",
    ...agentTemplates[2],
  },
];

interface WorkDetailProps {
  onOpenMailbox?: () => void;
}

const WorkDetail = ({ onOpenMailbox }: WorkDetailProps) => {
  const [selectedAgentIndex, setSelectedAgentIndex] = useState<number | null>(
    null,
  );
  const [deliverableExpanded, setDeliverableExpanded] = useState(false);
  const [showDetailContent, setShowDetailContent] = useState(false);
  const [isReturning, setIsReturning] = useState(false);
  const [flyingAvatar, setFlyingAvatar] = useState<{
    startX: number;
    startY: number;
    endX: number;
    endY: number;
    direction: "in" | "out";
  } | null>(null);

  const detailAvatarRef = useRef<HTMLDivElement>(null);
  const sidebarRefs = useRef<(HTMLDivElement | null)[]>([]);
  const agentItemRefs = useRef<(HTMLDivElement | null)[]>([]);

  const selectedAgent =
    selectedAgentIndex !== null ? agents[selectedAgentIndex] : null;

  const getStatusClass = (type: string) => {
    if (type === "working") return styles.statusWorking;
    if (type === "waiting") return styles.statusWaiting;
    return styles.statusDone;
  };

  const handleBack = async () => {
    if (selectedAgentIndex === null) return;

    const detailEl = detailAvatarRef.current;
    const sidebarEl = sidebarRefs.current[selectedAgentIndex];

    if (!detailEl || !sidebarEl) {
      setSelectedAgentIndex(null);
      return;
    }

    sidebarEl.scrollIntoView({ behavior: "smooth", block: "nearest" });
    await new Promise((r) => setTimeout(r, 350));

    const startRect = detailEl.getBoundingClientRect();
    const endRect = sidebarEl.getBoundingClientRect();

    setIsReturning(true);
    await new Promise((r) => requestAnimationFrame(r));

    setFlyingAvatar({
      startX: startRect.left + startRect.width / 2,
      startY: startRect.top + startRect.height / 2,
      endX: endRect.left + endRect.width / 2,
      endY: endRect.top + endRect.height / 2,
      direction: "out",
    });

    await new Promise((r) => setTimeout(r, 400));

    setFlyingAvatar(null);
    setSelectedAgentIndex(null);
    setShowDetailContent(false);
    setIsReturning(false);
  };

  const handleAgentClick = async (idx: number) => {
    const itemEl = agentItemRefs.current[idx];
    if (!itemEl) {
      setSelectedAgentIndex(idx);
      setShowDetailContent(true);
      return;
    }

    const itemRect = itemEl.getBoundingClientRect();
    const startX = itemRect.left + 40;
    const startY = itemRect.top + itemRect.height / 2;

    setSelectedAgentIndex(idx);
    setShowDetailContent(false);

    await new Promise((r) => requestAnimationFrame(r));
    await new Promise((r) => setTimeout(r, 50));

    const detailEl = detailAvatarRef.current;
    if (!detailEl) {
      setShowDetailContent(true);
      return;
    }

    const endRect = detailEl.getBoundingClientRect();

    setFlyingAvatar({
      startX,
      startY,
      endX: endRect.left + endRect.width / 2,
      endY: endRect.top + endRect.height / 2,
      direction: "in",
    });

    await new Promise((r) => setTimeout(r, 400));

    setFlyingAvatar(null);
    setShowDetailContent(true);
  };

  return (
    <div className={styles.workDetailContainer}>
      <div className={styles.managerContainer}>
        {/* header  */}
        <div className={styles.managerHeader}>
          <Avatar size={51} icon={<UserOutlined />} />
          <div className={styles.managerInfo}>
            <div className={styles.managerName}>Manager</div>
            <div className={styles.managerPosition}>会议主持</div>
          </div>
        </div>
        <div className={styles.currentInfo}>
          当前进展：项目进展顺利，目前有 2 个 Agent 正在执行
        </div>
        {/* statsGrid  */}
        <div className={styles.statsGrid}>
          {stats.map((item) => (
            <div key={item.label} className={styles.statModule}>
              <span className={styles.statValue}>{item.value}</span>
              <span className={styles.statLabel}>{item.label}</span>
            </div>
          ))}
        </div>
        {/* taskBoard  */}
        <div className={styles.taskBoard}>
          <div className={styles.boardTitle}>任务看板</div>
          <div className={styles.boardGrid}>
            {boardItems.map((item) => (
              <div
                key={item.label}
                className={`${styles.boardCard} ${item.cardClass}`}
              >
                <span className={`${styles.boardCount} ${item.countClass}`}>
                  {item.count}
                </span>
                <span className={styles.boardCardLabel}>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* agent  detail  */}
      <div className={styles.agentDetail}>
        {selectedAgent ? (
          <>
            {/* Detail Header */}
            <div className={styles.detailHeaderRow}>
              <div className={styles.agentTitle}>Agent 详情</div>
              <Button
                type="text"
                className={styles.backButton}
                onClick={handleBack}
              >
                返回列表
              </Button>
            </div>

            {/* Detail Body */}
            <div className={styles.detailBody}>
              {/* Left Sidebar */}
              <div
                className={styles.avatarSidebar}
                style={{ visibility: isReturning ? "hidden" : "visible" }}
              >
                {agents.map((agent, idx) => (
                  <div
                    key={idx}
                    ref={(el) => {
                      sidebarRefs.current[idx] = el;
                    }}
                    className={`${styles.avatarSidebarItem} ${
                      idx === selectedAgentIndex
                        ? styles.avatarSidebarItemActive
                        : ""
                    }`}
                    onClick={() => {
                      setSelectedAgentIndex(idx);
                      setShowDetailContent(true);
                    }}
                  >
                    <Avatar size={48} icon={<UserOutlined />} />
                  </div>
                ))}
              </div>

              {/* Right Content */}
              <div
                className={styles.detailContent}
                style={{ visibility: showDetailContent && !isReturning ? "visible" : "hidden" }}
              >
                {/* Agent Info Header */}
                <div className={styles.agentInfoHeader}>
                  <div ref={detailAvatarRef}>
                    <Avatar size={48} icon={<UserOutlined />} />
                  </div>
                  <div className={styles.agentInfoMeta}>
                    <div className={styles.agentInfoName}>
                      {selectedAgent.name}
                    </div>
                    <span
                      className={`${styles.agentStatus} ${getStatusClass(
                        selectedAgent.statusType,
                      )}`}
                    >
                      {selectedAgent.status}
                    </span>
                  </div>
                  <Button
                    type="text"
                    className={styles.emailButton}
                    onClick={onOpenMailbox}
                  >
                    邮件
                  </Button>
                </div>

                {/* Current Work */}
                <div className={styles.detailModule}>
                  <div className={styles.moduleTitle}>当前工作</div>
                  <div className={styles.moduleText}>
                    {selectedAgent.currentWork}
                  </div>
                </div>

                {/* Subtask Progress */}
                <div className={styles.detailModule}>
                  <div className={styles.moduleTitle}>子任务进度</div>
                  <div className={styles.subtaskList}>
                    {selectedAgent.subtasks.map((task, idx) => {
                      const statusText =
                        task.progress === 100
                          ? "已完成"
                          : task.progress > 0
                            ? "进行中"
                            : "未开始";
                      const statusColorClass =
                        task.progress === 100
                          ? styles.statusCompleted
                          : task.progress > 0
                            ? styles.statusInProgress
                            : styles.statusNotStarted;
                      return (
                        <div key={idx} className={styles.subtaskItem}>
                          <div
                            className={`${styles.subtaskDot} ${statusColorClass}`}
                          />
                          <span
                            className={`${styles.subtaskName} ${statusColorClass}`}
                          >
                            {task.name}
                          </span>
                          <span
                            className={`${styles.subtaskStatus} ${statusColorClass}`}
                          >
                            {statusText}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Skills */}
                <div className={styles.detailModule}>
                  <div className={styles.moduleTitle}>Skills</div>
                  <div className={styles.skillList}>
                    {selectedAgent.skills.map((skill, idx) => (
                      <span key={idx} className={styles.skillTag}>
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Deliverables */}
                <div className={styles.detailModule}>
                  <div className={styles.moduleTitle}>交付物</div>
                  <div className={styles.deliverableModule}>
                    <div
                      className={styles.deliverableHeader}
                      onClick={() => setDeliverableExpanded((v) => !v)}
                    >
                      <span className={styles.deliverableHeaderTitle}>
                        查看交付物 ({selectedAgent.deliverables.length})
                      </span>
                      <span className={styles.deliverableHeaderIcon}>
                        {deliverableExpanded ? (
                          <CaretUpOutlined />
                        ) : (
                          <CaretDownOutlined />
                        )}
                      </span>
                    </div>
                    {deliverableExpanded && (
                      <div className={styles.deliverableList}>
                        {selectedAgent.deliverables.map((item, idx) => (
                          <div key={idx} className={styles.deliverableItem}>
                            <FileOutlined />
                            <span>{item}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className={styles.agentTitle}>Agent 团队</div>
            <div className={styles.agentList}>
              {agents.map((agent, idx) => (
                <div
                  key={idx}
                  ref={(el) => {
                    agentItemRefs.current[idx] = el;
                  }}
                  className={styles.agentItem}
                  onClick={() => handleAgentClick(idx)}
                >
                  <Avatar
                    size={48}
                    icon={<UserOutlined />}
                    className={styles.agentAvatar}
                  />
                  <div className={styles.agentInfo}>
                    <span className={styles.agentName}>{agent.name}</span>
                    <span
                      className={`${styles.agentStatus} ${
                        agent.statusType === "working"
                          ? styles.statusWorking
                          : agent.statusType === "waiting"
                            ? styles.statusWaiting
                            : styles.statusDone
                      }`}
                    >
                      {agent.status}
                    </span>
                  </div>
                  <span className={styles.agentMessage}>{agent.message}</span>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
      {flyingAvatar && (
        <div className={styles.flyingOverlay}>
          <div
            className={`${styles.flyingAvatar} ${
              flyingAvatar.direction === "in" ? styles.flyingAvatarEnter : ""
            }`}
            style={
              {
                "--start-x": `${flyingAvatar.startX}px`,
                "--start-y": `${flyingAvatar.startY}px`,
                "--end-x": `${flyingAvatar.endX}px`,
                "--end-y": `${flyingAvatar.endY}px`,
              } as React.CSSProperties
            }
          >
            <Avatar size={48} icon={<UserOutlined />} />
          </div>
        </div>
      )}
    </div>
  );
};

export default WorkDetail;
