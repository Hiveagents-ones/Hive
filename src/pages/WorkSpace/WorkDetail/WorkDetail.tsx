import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Avatar, Button } from "antd";
import {
  UserOutlined,
  CaretUpOutlined,
  CaretDownOutlined,
  FileOutlined,
} from "@ant-design/icons";
import styles from "./WorkDetail.module.css";
import type { WorkSpaceData, WorkAgent } from "../useWorkSpaceData";
import { phaseLabel, isTerminalPhase } from "@/utils/phaseLabel";

const STAT_LABELS = [
  { key: "elapsed", label: "已耗时" },
  { key: "cumulativeCost", label: "累计费用" },
  { key: "estimatedDuration", label: "预计耗时" },
  { key: "estimatedCost", label: "预计费用" },
] as const;

const BOARD_ITEMS = [
  {
    key: "pending",
    label: "即将处理",
    icon: "📋",
    iconClass: styles.iconPending,
    cardClass: styles.cardPending,
    countClass: styles.countPending,
  },
  {
    key: "processing",
    label: "正在处理",
    icon: "⚡",
    iconClass: styles.iconProcessing,
    cardClass: styles.cardProcessing,
    countClass: styles.countProcessing,
  },
  {
    key: "done",
    label: "已经处理",
    icon: "✓",
    iconClass: styles.iconDone,
    cardClass: styles.cardDone,
    countClass: styles.countDone,
  },
] as const;

interface WorkDetailProps {
  data: WorkSpaceData;
  onOpenMailbox?: (agentNo?: string) => void;
}

const WorkDetail = ({ data, onOpenMailbox }: WorkDetailProps) => {
  const { stats, board, agents, hasRound, loading, currentPhase, roundStatus, roundId } = data;
  const navigate = useNavigate();
  const phaseText = phaseLabel(currentPhase);
  const showDeliveryButton = !!roundId && (
    isTerminalPhase(currentPhase) || roundStatus === "completed"
  );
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

  const selectedAgent: WorkAgent | null =
    selectedAgentIndex !== null && selectedAgentIndex < agents.length
      ? agents[selectedAgentIndex]
      : null;

  const getStatusClass = (type: string) => {
    if (type === "working") return styles.statusWorking;
    if (type === "waiting") return styles.statusWaiting;
    if (type === "error") return styles.statusDone;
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

  const workingCount = board.processing;
  const baseProgress = hasRound
    ? `${workingCount} 个 Agent 正在执行（${board.done} 已完成 / ${board.pending} 待处理）`
    : loading
      ? "正在加载..."
      : "尚未进入执行阶段";
  const currentInfo = hasRound && phaseText
    ? `${phaseText} · ${baseProgress}`
    : `当前进展：${baseProgress}`;

  return (
    <div className={styles.workDetailContainer}>
      <div className={`${styles.managerContainer} workspace-manager`}>
        {/* header  */}
        <div className={styles.managerHeader}>
          <Avatar size={51} icon={<UserOutlined />} />
          <div className={styles.managerInfo}>
            <div className={styles.managerName}>Manager</div>
            <div className={styles.managerPosition}>会议主持</div>
          </div>
          {showDeliveryButton && (
            <Button
              type="primary"
              size="small"
              style={{ marginLeft: "auto" }}
              onClick={() => navigate(`/delivery?executionRoundId=${roundId}`)}
            >
              前往交付
            </Button>
          )}
        </div>
        <div className={styles.currentInfo}>{currentInfo}</div>
        {/* statsGrid  */}
        <div className={styles.statsGrid}>
          {STAT_LABELS.map((item) => (
            <div key={item.label} className={styles.statModule}>
              <span className={styles.statValue}>{stats[item.key]}</span>
              <span className={styles.statLabel}>{item.label}</span>
            </div>
          ))}
        </div>
        {/* taskBoard  */}
        <div className={styles.taskBoard}>
          <div className={styles.boardTitle}>任务看板</div>
          <div className={styles.boardGrid}>
            {BOARD_ITEMS.map((item) => (
              <div
                key={item.label}
                className={`${styles.boardCard} ${item.cardClass}`}
              >
                <span className={`${styles.boardCount} ${item.countClass}`}>
                  {board[item.key]}
                </span>
                <span className={styles.boardCardLabel}>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
      {/* agent  detail  */}
      <div className={`${styles.agentDetail} workspace-agent`}>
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
                    key={agent.id}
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
                style={{
                  visibility:
                    showDetailContent && !isReturning ? "visible" : "hidden",
                }}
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
                        selectedAgent.status,
                      )}`}
                    >
                      {selectedAgent.statusLabel}
                    </span>
                  </div>
                  <Button
                    type="text"
                    className={styles.emailButton}
                    onClick={() => onOpenMailbox?.(selectedAgent.agentNo)}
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
                    {selectedAgent.subtasks.length === 0 ? (
                      <div style={{ color: "#8a9a9a", fontSize: 12 }}>
                        暂无子任务
                      </div>
                    ) : (
                      selectedAgent.subtasks.map((task, idx) => {
                        const statusText =
                          task.status === "done"
                            ? "已完成"
                            : task.status === "working"
                              ? "进行中"
                              : task.status === "error"
                                ? "出错"
                                : "未开始";
                        const statusColorClass =
                          task.status === "done"
                            ? styles.statusCompleted
                            : task.status === "working"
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
                              {task.progress > 0 && task.progress < 100
                                ? ` ${task.progress}%`
                                : ""}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Skills */}
                {selectedAgent.skills.length > 0 && (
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
                )}

                {/* Deliverables */}
                {selectedAgent.deliverables.length > 0 && (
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
                )}
              </div>
            </div>
          </>
        ) : (
          <>
            <div className={styles.agentTitle}>Agent 团队</div>
            <div className={styles.agentList}>
              {agents.length === 0 ? (
                <div style={{ padding: 24, color: "#8a9a9a" }}>
                  {loading ? "正在加载 agent…" : "暂无 agent"}
                </div>
              ) : (
                agents.map((agent, idx) => (
                  <div
                    key={agent.id}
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
                        className={`${styles.agentStatus} ${getStatusClass(
                          agent.status,
                        )}`}
                      >
                        {agent.statusLabel}
                      </span>
                    </div>
                    <span className={styles.agentMessage}>{agent.message}</span>
                  </div>
                ))
              )}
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
