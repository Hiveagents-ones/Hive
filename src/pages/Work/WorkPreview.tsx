import { useState, useRef, useEffect, useMemo } from "react";
import {
  Loading3QuartersOutlined,
  UserOutlined,
  DoubleRightOutlined,
} from "@ant-design/icons";
import { Avatar as AvataAnt } from "antd";
import { DndContext } from "@dnd-kit/core";
import type {
  WorkPreviewProps,
  WorkerPopupProps,
  TabItemProps,
  PreviewContainerProps,
} from "@/type/work";
import styles from "./Work.module.css";
import { projectApi, observabilityApi } from "@/api";
import { normalizeAvatarUrl } from "@/lib/utils";
import type { TeamMember } from "@/api";
import Loading from "@/components/Loading/Loading";
import { useProjectObservability } from "@/hooks/useProjectObservability";

/**
 * 格式化 Agent 事件消息，将原始的 Python Requirement 对象字符串转换为用户友好的文本
 * 例如：Requirement(..., notes='定制蛋糕') -> "定制蛋糕"
 */
function formatAgentMessage(
  message: string | undefined,
  eventType?: string
): string {
  if (!message) return "";

  // 检测是否是 Python Requirement 对象格式
  if (message.startsWith("Requirement(")) {
    // 尝试提取 notes 字段内容
    const notesMatch = message.match(/notes='([^']*(?:\\'[^']*)*)'/);
    if (notesMatch) {
      // 还原转义的换行符和引号
      let notes = notesMatch[1].replace(/\\n/g, "\n").replace(/\\'/g, "'");

      // 如果内容太长，截取需求标题部分（第一行）
      const firstLine = notes.split("\n")[0].trim();
      if (firstLine) {
        return firstLine;
      }
    }
    // 如果无法提取 notes，返回简短的事件描述
    return eventType === "agent_started" ? "开始处理任务" : "任务处理中";
  }

  // 非 Requirement 格式，直接返回原消息
  return message;
}

/**
 * 获取事件类型的中文描述
 */
function getEventTypeLabel(eventType?: string): string {
  switch (eventType) {
    case "agent_started":
      return "开始执行";
    case "agent_completed":
      return "执行完成";
    case "agent_error":
      return "执行出错";
    case "thinking":
      return "思考中";
    case "tool_call_start":
      return "调用工具";
    case "tool_call_end":
      return "工具返回";
    default:
      return eventType || "处理中";
  }
}

// interface PreviewContainerProps {
//   sseProgress?: { phase?: string; currentAgent?: string; currentTask?: string; progressPercent?: number } | null;
//   sseAgentEvents?: { agentName: string; eventType?: string; message?: string; timestamp?: string }[];
//   agentName?: string;
// }

/**
 * 获取任务状态对应的颜色
 */
function getTaskStatusColor(status: string): string {
  switch (status) {
    case "completed":
      return "#52c41a";
    case "in_progress":
      return "#1890ff";
    case "failed":
      return "#ff4d4f";
    case "blocked":
      return "#faad14";
    case "pending":
    default:
      return "#d9d9d9";
  }
}

const PreviewContainer: React.FC<PreviewContainerProps> = ({
  sseProgress: _sseProgress,
  sseAgentEvents,
  sseToolEvents,
  sseTaskBoardEvents,
  agentName,
  agentNo,
}) => {
  // 内部 agent 名称黑名单（不显示在普通 tab 中）
  const isInternalAgent = (name: string) =>
    name === "acceptance_agent" || name === "scaffold" || name === "框架搭建";

  // Match events by display name OR agent ID (agentNo)
  const matchesAgent = (eventAgentName: string) => {
    if (!agentName && !agentNo) return true;
    return eventAgentName === agentName || eventAgentName === agentNo;
  };

  // 确保 sseAgentEvents 是数组
  const events = Array.isArray(sseAgentEvents) ? sseAgentEvents : [];
  // 先尝试精确匹配当前 Agent 的事件
  const exactMatched = events.filter((e) => matchesAgent(e.agentName));
  // 如果精确匹配无结果，回退到显示所有非内部 agent 事件
  const currentAgentEvents =
    exactMatched.length > 0
      ? exactMatched
      : events.filter((e) => !isInternalAgent(e.agentName));

  // 过滤当前 Agent 的工具调用事件
  const toolEvents = Array.isArray(sseToolEvents) ? sseToolEvents : [];
  const exactToolMatched = toolEvents.filter((e) =>
    matchesAgent(e.agentName)
  );
  const currentToolEvents =
    exactToolMatched.length > 0
      ? exactToolMatched
      : toolEvents.filter((e) => !isInternalAgent(e.agentName));

  // 从 TaskBoardEvent 中提取当前 Agent 的任务
  const taskBoardEvents = Array.isArray(sseTaskBoardEvents)
    ? sseTaskBoardEvents
    : [];
  const exactTaskBoard = taskBoardEvents.find((e) =>
    matchesAgent(e.agentName)
  );
  // 如果精确匹配无结果，回退到第一个非内部 agent 的任务板
  const currentTaskBoard =
    exactTaskBoard ||
    taskBoardEvents.find((e) => !isInternalAgent(e.agentName));
  const currentTasks = currentTaskBoard?.tasks || [];

  return (
    <div className={styles.previewContainer}>
      <div className={styles.previewDetailBody}>
        <div className={styles.previewChat}>
          <div className={styles.chatItemBody}>
            <div className={styles.chatItemTitle}>思考过程:</div>
            <div className={styles.thinkBody}>
              <div className={styles.thinkItem}>
                <div className={styles.thinkIcon}>
                  <Loading3QuartersOutlined />
                </div>
                <div className={styles.thinkText}>
                  <div className={styles.thinkDesc}>
                    {currentAgentEvents.length > 0 ? (
                      currentAgentEvents.map((event, idx) => (
                        <div key={idx} style={{ marginBottom: "8px" }}>
                          <strong>
                            [{getEventTypeLabel(event.eventType)}]
                          </strong>{" "}
                          {formatAgentMessage(event.message, event.eventType) ||
                            event.agentName}
                          {event.timestamp && (
                            <span
                              style={{
                                color: "#999",
                                fontSize: "12px",
                                marginLeft: "8px",
                              }}
                            >
                              {new Date(event.timestamp).toLocaleTimeString()}
                            </span>
                          )}
                        </div>
                      ))
                    ) : (
                      <>等待任务开始...</>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
          <div className={styles.chatItemBody}>
            <div className={styles.chatItemTitle}>操作历史:</div>
            <div className={styles.thinkBody}>
              {currentToolEvents.length > 0 ? (
                currentToolEvents.map((event, idx) => {
                  const prompt =
                    (event.toolInput?.prompt as string) ||
                    (event.toolInput?.message as string) ||
                    "";
                  const output = event.toolOutput || "";
                  const hasDetail = !!(prompt || output);
                  return (
                    <div key={idx} style={{ marginBottom: "12px" }}>
                      <div>
                        <strong>[{event.toolName}]</strong>{" "}
                        {event.subtype === "tool_result" ? "返回结果" : "调用"}
                        {event.timestamp && (
                          <span
                            style={{
                              color: "#999",
                              fontSize: "12px",
                              marginLeft: "8px",
                            }}
                          >
                            {new Date(event.timestamp).toLocaleTimeString()}
                          </span>
                        )}
                        {!event.success && (
                          <span style={{ color: "#ff4d4f", marginLeft: "4px" }}>
                            失败
                          </span>
                        )}
                      </div>
                      {hasDetail && (
                        <div
                          style={{
                            marginTop: "4px",
                            padding: "6px 8px",
                            background: "rgba(0,0,0,0.03)",
                            borderRadius: "4px",
                            fontSize: "12px",
                            lineHeight: "1.5",
                            color: "#555",
                            whiteSpace: "pre-wrap",
                            wordBreak: "break-word",
                            maxHeight: "120px",
                            overflow: "auto",
                          }}
                        >
                          {event.subtype === "tool_result" && output
                            ? output.length > 500
                              ? output.slice(0, 500) + "..."
                              : output
                            : prompt
                            ? prompt.length > 500
                              ? prompt.slice(0, 500) + "..."
                              : prompt
                            : ""}
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <>暂无操作记录</>
              )}
            </div>
          </div>
          <div className={styles.chatItemBody}>
            <div className={styles.chatItemTitle}>任务板:</div>
            <div className={styles.taskList}>
              {currentTasks.length > 0 ? (
                currentTasks.map((task, idx) => (
                  <div className={styles.taskItem} key={idx}>
                    <div className={styles.taskUserInfo}>
                      <AvataAnt
                        style={{
                          backgroundColor: getTaskStatusColor(task.status),
                        }}
                        icon={<UserOutlined />}
                        size="small"
                      />
                      <div className={styles.userName}>
                        {task.status === "completed"
                          ? "已完成"
                          : task.status === "in_progress"
                          ? "进行中"
                          : task.status === "failed"
                          ? "失败"
                          : task.status === "blocked"
                          ? "阻塞"
                          : "待处理"}
                      </div>
                    </div>
                    <div className={styles.taskDetail}>
                      <div className={styles.taskDeyalItem}>
                        {task.description}
                      </div>
                    </div>
                  </div>
                ))
              ) : (
                <div className={styles.taskItem}>
                  <div className={styles.taskDetail}>
                    <div className={styles.taskDeyalItem}>暂无任务</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
        <div className={styles.currentBody}>
          <div>研发中...</div>
        </div>
      </div>
    </div>
  );
};
const WorkerPopup: React.FC<WorkerPopupProps> = ({
  visible,
  position,
  workerInfo,
  onMouseEnter,
  onMouseLeave,
}) => {
  if (!visible || !workerInfo) return null;

  return (
    <div
      className={styles.workerPopup}
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {/* 小三角 */}
      <div className={styles.popupArrow} />

      {/* 弹出框内容 */}
      <div className={styles.popupContent}>
        <div className={styles.workerHeader}>
          <div className={styles.workerAvatar}>
            {workerInfo.avatar ? (
              <AvataAnt src={normalizeAvatarUrl(workerInfo.avatar)} size={48} />
            ) : (
              <AvataAnt
                style={{ backgroundColor: "#87d068" }}
                icon={<UserOutlined />}
                size={48}
              />
            )}
          </div>
          <div className={styles.workerInfo}>
            <div className={styles.workerName}>
              {workerInfo.name}
              <span className={styles.workerPosition}>
                ({workerInfo.position})
              </span>
            </div>
          </div>
        </div>
        <div className={styles.workerDescription}>
          <div className={styles.descriptionText}>{workerInfo.description}</div>
        </div>
        {/* 添加分割线 */}
        <div className={styles.dividerLine} />
      </div>
    </div>
  );
};
// 根据status获取样式配置
const getTabStyleByStatus = (status: string) => {
  switch (status) {
    case "Error":
      return {
        bgColor: "#fdeae7",
        dotColor: "#ff4d4f",
      };
    case "Await":
      return {
        bgColor: "#f4e5ce",
        dotColor: "#c2c541",
      };
    case "Complete":
      return {
        bgColor: "#e0efc0",
        dotColor: "#6fbb75",
      };
    default:
      return {
        bgColor: "#ceebf4",
        dotColor: "#6cc7f5",
      };
  }
};

const onChange = (key: string) => {
  console.log(key);
};

// 将 TeamMember 转换为 TabItemProps
function convertToTabData(members: TeamMember[]): TabItemProps[] {
  return members.map((member) => ({
    id: member.id,
    agentNo: member.agent.agentNo,
    label: member.agent.name,
    avatar: normalizeAvatarUrl(member.agent.avatar) || undefined,
    status: member.status,
    workerName: member.agent.name,
    workerPosition: member.role || member.agent.duty,
    workerDescription: `${member.agent.duty} - 每分钟成本: $${member.agent.costPerMin}`,
    workerDepartment: member.agent.agentNo,
  }));
}

const WorkPreview: React.FC<WorkPreviewProps> = ({
  onClosePage,
  projectId,
  agentId,
  sseAgentEvents = [],
  sseToolEvents = [],
  sseTaskBoardEvents = [],
  sseProgress,
  sseExecutionData: _sseExecutionData,
  executionRoundId: _executionRoundId,
}) => {
  const appRef = useRef<HTMLDivElement>(null);
  const [activeKey, setActiveKey] = useState("1");
  // 添加悬停状态
  const [hoveredTab, setHoveredTab] = useState<string | null>(null);
  // 添加弹出框位置状态
  const [popupPosition, setPopupPosition] = useState({ x: 0, y: 0 });
  const tabRefs = useRef<Record<string, HTMLDivElement | null>>({});
  // API 数据状态
  const [tabData, setTabData] = useState<TabItemProps[]>([]);
  const [loading, setLoading] = useState(true);
  // SSE Agent 状态映射（用于未来扩展）
  const [_agentStatusMap, setAgentStatusMap] = useState<
    Record<string, { status: string; message?: string }>
  >({});

  // 获取项目可观测性数据
  const observabilityData = useProjectObservability(
    projectId ?? 0,
    !!projectId
  );

  // 合并历史事件和SSE实时事件
  const historicalAgentEvents = useMemo(() => {
    if (
      !observabilityData.timelineEvents ||
      !observabilityData.timelineEvents.length
    )
      return [];
    return observabilityApi.timelineToAgentEvents(
      observabilityData.timelineEvents
    );
  }, [observabilityData.timelineEvents]);

  // 合并历史 Tool 事件
  const historicalToolEvents = useMemo(() => {
    if (
      !observabilityData.timelineEvents ||
      !observabilityData.timelineEvents.length
    )
      return [];
    return observabilityApi.timelineToToolEvents(
      observabilityData.timelineEvents
    );
  }, [observabilityData.timelineEvents]);

  // 合并历史 TaskBoard 事件
  const historicalTaskBoardEvents = useMemo(() => {
    if (
      !observabilityData.timelineEvents ||
      !observabilityData.timelineEvents.length
    )
      return [];
    return observabilityApi.timelineToTaskBoardEvents(
      observabilityData.timelineEvents
    );
  }, [observabilityData.timelineEvents]);

  // 合并所有Agent事件（历史 + 实时）
  const allAgentEvents = useMemo(() => {
    const sseEvents = Array.isArray(sseAgentEvents) ? sseAgentEvents : [];
    return [...historicalAgentEvents, ...sseEvents];
  }, [historicalAgentEvents, sseAgentEvents]);

  // 合并所有Tool事件（历史 + 实时）
  const allToolEvents = useMemo(() => {
    const sseEvents = Array.isArray(sseToolEvents) ? sseToolEvents : [];
    return [...historicalToolEvents, ...sseEvents];
  }, [historicalToolEvents, sseToolEvents]);

  // 合并所有TaskBoard事件（历史 + 实时）
  const allTaskBoardEvents = useMemo(() => {
    const sseEvents = Array.isArray(sseTaskBoardEvents) ? sseTaskBoardEvents : [];
    return [...historicalTaskBoardEvents, ...sseEvents];
  }, [historicalTaskBoardEvents, sseTaskBoardEvents]);

  // 监听 SSE Agent 事件，更新状态
  useEffect(() => {
    if (sseAgentEvents && sseAgentEvents.length > 0) {
      const statusMap: Record<string, { status: string; message?: string }> =
        {};
      sseAgentEvents.forEach((event) => {
        // 根据事件类型映射状态
        let status = "Running";
        if (event.eventType === "agent_started") {
          status = "Running";
        } else if (event.eventType === "agent_completed") {
          status = "Complete";
        } else if (event.eventType === "agent_error") {
          status = "Error";
        }
        statusMap[event.agentName] = {
          status,
          message: event.message,
        };
      });
      setAgentStatusMap(statusMap);

      // 同时更新 tabData 中的状态
      setTabData((prev) =>
        prev.map((tab) => {
          const sseStatus = statusMap[tab.label];
          if (sseStatus) {
            return { ...tab, status: sseStatus.status };
          }
          return tab;
        })
      );
    }
  }, [sseAgentEvents]);

  // 加载团队成员数据
  useEffect(() => {
    async function fetchData() {
      if (!projectId) {
        return;
      }
      try {
        setLoading(true);
        const teamMembers = await projectApi.getProjectTeam(projectId);
        const convertedData = convertToTabData(teamMembers);
        // console.log("convertedData:", convertedData);
        if (convertedData.length > 0) {
          if (agentId) {
            setActiveKey(agentId.toString());
            // console.log("agentId:", agentId);
          } else {
            setActiveKey(convertedData[0].id.toString());
          }
        }
        setTabData(convertedData);
        // if (convertedData.length > 0) {
        //   setActiveKey(convertedData[0].id.toString());
        // }
      } catch (err) {
        console.error("Failed to fetch team members:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [agentId]);

  const handleChange = (key: string) => {
    setActiveKey(key);
    onChange(key);
  };

  // 鼠标悬停事件处理
  const handleMouseEnter = (key: string, _event: React.MouseEvent) => {
    setHoveredTab(key);
    const tabElement = tabRefs.current[key];
    if (tabElement) {
      const rect = tabElement.getBoundingClientRect();
      setPopupPosition({
        x: rect.left + rect.width / 2,
        y: rect.bottom,
      });
    }
  };

  const handleMouseLeave = () => {
    setHoveredTab(null);
  };

  // 获取tab数据时添加worker信息
  const tabItems = tabData.map((item) => {
    const style = getTabStyleByStatus(item.status);
    const isActive = activeKey === item.id.toString();

    return {
      key: item.id.toString(),
      label: item.label,
      agentNo: item.agentNo,
      children: (
        <PreviewContainer
          sseProgress={sseProgress}
          sseAgentEvents={allAgentEvents}
          sseToolEvents={allToolEvents}
          sseTaskBoardEvents={allTaskBoardEvents}
          agentName={item.label}
          agentNo={item.agentNo}
        />
      ),
      status: item.status,
      avatar: item.avatar,
      style,
      isActive,
      // 添加worker详细信息
      workerInfo: {
        name: item.workerName || `Worker ${item.id}`,
        position: item.workerPosition || "Frontend Developer",
        description:
          item.workerDescription || "This is a worker description...",
        department: item.workerDepartment || "Engineering",
        avatar: item.avatar,
      },
    };
  });

  const handlePageClose = () => {
    if (onClosePage) {
      onClosePage();
    }
  };

  return (
    <DndContext>
      {loading ? (
        <Loading />
      ) : (
        <div className={styles.workPreviewContainer} ref={appRef}>
          {/* sidebar */}
          <div className={styles.leftBody}>
            <div className={styles.previewSidebar} onClick={handlePageClose}>
              <DoubleRightOutlined />
            </div>
          </div>
          <div className={styles.previewWrapper}>
            <div className={styles.previewBody}>
              <div className={styles.customTabsContainer}>
                {/* 自定义标签栏 */}
                <div className={styles.customTabsHeader}>
                  {tabItems.map((item) => (
                    <div
                      key={item.key}
                      ref={(el) => {
                        tabRefs.current[item.key] = el;
                      }}
                      className={`${styles.customTab} ${
                        item.isActive ? styles.customTabActive : ""
                      }`}
                      style={{
                        backgroundColor: item.isActive
                          ? "#fff"
                          : item.style.bgColor,
                      }}
                      onClick={() => handleChange(item.key)}
                      onMouseEnter={(e) => handleMouseEnter(item.key, e)}
                      onMouseLeave={handleMouseLeave}
                    >
                      <div className={styles.tabLabelContent}>
                        <div
                          className={styles.tabAvatar}
                          // style={{
                          //   backgroundImage: `url(${item.avatar})`,
                          // }}
                        >
                          {item.avatar ? (
                            <AvataAnt
                              src={normalizeAvatarUrl(item.avatar)}
                              size={48}
                            />
                          ) : (
                            <AvataAnt
                              style={{ backgroundColor: "#87d068" }}
                              icon={<UserOutlined />}
                              size={34}
                            />
                          )}
                        </div>
                        <div
                          className={styles.tabDot}
                          style={{ backgroundColor: item.style.dotColor }}
                        />
                        <span
                          className={styles.tabText}
                          style={{
                            color: item.isActive ? "#268687" : "#80b2b3",
                            fontWeight: item.isActive ? 600 : "normal",
                          }}
                        >
                          {item.label}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* 内容区域 */}
                <div className={styles.tabsContent}>
                  {tabItems.map((item) => (
                    <div
                      key={item.key}
                      className={styles.tabPane}
                      style={{
                        display: item.isActive ? "block" : "none",
                      }}
                    >
                      <PreviewContainer
                        sseProgress={sseProgress}
                        sseAgentEvents={allAgentEvents}
                        sseToolEvents={allToolEvents}
                        sseTaskBoardEvents={allTaskBoardEvents}
                        agentName={item.label}
                        agentNo={item.agentNo}
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab弹出框 */}
      <WorkerPopup
        visible={!!hoveredTab}
        position={popupPosition}
        workerInfo={
          tabItems.find((item) => item.key === hoveredTab)?.workerInfo
        }
        onMouseEnter={() => setHoveredTab(hoveredTab)}
        onMouseLeave={() => setHoveredTab(null)}
      />
    </DndContext>
  );
};

export default WorkPreview;
