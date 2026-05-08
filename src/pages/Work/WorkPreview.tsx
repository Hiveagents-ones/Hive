import React, { useState, useRef, useEffect, useMemo } from "react";
import { DoubleRightOutlined, UserOutlined } from "@ant-design/icons";
import { Avatar as AvataAnt } from "antd";
import type {
  WorkPreviewProps,
  TabItemProps,
  WorkerPopupProps,
} from "@/type/work";
import styles from "./Work.module.css";
import { projectApi, observabilityApi } from "@/api";
import { normalizeAvatarUrl } from "@/lib/utils";
import { useAppContext } from "@/contexts/AppContext";
import type { TeamMember, AgentEvent } from "@/api";
import type { ToolEvent } from "@/api/execution";
import Loading from "@/components/Loading/Loading";
import { useProjectObservability } from "@/hooks/useProjectObservability";
import AgentWorkTree from "./components/AgentWorkTree";

// 用 React.memo 包裹，props 引用不变时跳过重渲染，防止父组件频繁刷新导致图表闪烁
const MemoizedAgentWorkTree = React.memo(AgentWorkTree);

// 来源: WorkDetail.tsx:346-369
const getTabStyleByStatus = (status: string) => {
  switch (status) {
    case "Error":
      return { bgColor: "#fdeae7", dotColor: "#ff4d4f" };
    case "Await":
      return { bgColor: "#f4e5ce", dotColor: "#c2c541" };
    case "Complete":
      return { bgColor: "#e0efc0", dotColor: "#6fbb75" };
    default:
      return { bgColor: "#ceebf4", dotColor: "#6cc7f5" };
  }
};

// 来源: WorkDetail.tsx:376-387
function convertToTabData(members: TeamMember[]): TabItemProps[] {
  return members.map((member) => ({
    id: member.id,
    label: member.agent.name,
    avatar: normalizeAvatarUrl(member.agent.avatar) || undefined,
    status: member.status,
    workerName: member.agent.name,
    workerPosition: member.role || member.agent.duty,
    workerDescription: `${member.agent.duty} - 每分钟成本: ¥${member.agent.costPerMin}`,
    workerDepartment: member.agent.agentNo,
  }));
}

// 来源: WorkDetail.tsx:291-343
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
      <div className={styles.popupArrow} />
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
        <div className={styles.dividerLine} />
      </div>
    </div>
  );
};

const WorkPreview: React.FC<WorkPreviewProps> = ({
  onClosePage,
  projectId,
  agentId,
  sseAgentEvents = [],
  sseToolEvents = [],
  sseTaskBoardEvents = [],
  sseCollaborationEvents = [],
}) => {
  const appRef = useRef<HTMLDivElement>(null);
  const { handleApiError } = useAppContext();
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeKey, setActiveKey] = useState<string>("");
  const [hoveredTab, setHoveredTab] = useState<string | null>(null);
  const [popupPosition, setPopupPosition] = useState({ x: 0, y: 0 });
  const tabRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // 获取项目可观测性数据
  const observabilityData = useProjectObservability(
    projectId ?? 0,
    !!projectId,
  );

  // 合并历史事件和SSE实时事件
  const historicalAgentEvents = useMemo(() => {
    if (
      !observabilityData.timelineEvents ||
      !observabilityData.timelineEvents.length
    )
      return [];
    return observabilityApi.timelineToAgentEvents(
      observabilityData.timelineEvents,
    );
  }, [observabilityData.timelineEvents]);

  const historicalToolEvents = useMemo(() => {
    if (
      !observabilityData.timelineEvents ||
      !observabilityData.timelineEvents.length
    )
      return [];
    return observabilityApi.timelineToToolEvents(
      observabilityData.timelineEvents,
    );
  }, [observabilityData.timelineEvents]);

  const historicalTaskBoardEvents = useMemo(() => {
    if (
      !observabilityData.timelineEvents ||
      !observabilityData.timelineEvents.length
    )
      return [];
    return observabilityApi.timelineToTaskBoardEvents(
      observabilityData.timelineEvents,
    );
  }, [observabilityData.timelineEvents]);

  // 历史协作事件
  const historicalCollabEvents = useMemo(() => {
    if (!observabilityData.timelineEvents?.length) return [];
    return observabilityApi.timelineToCollaborationEvents(
      observabilityData.timelineEvents,
    );
  }, [observabilityData.timelineEvents]);

  // 稳定事件数组引用：SSE 事件是追加式的，仅在长度变化时才产生新引用，
  // 避免父组件重渲染传入新数组引用导致 AgentWorkTree 图表反复重绘
  const prevLenRef = useRef({
    agent: 0,
    tool: 0,
    taskBoard: 0,
    collab: 0,
    hist: 0,
  });
  const stableRef = useRef({
    agent: [] as typeof sseAgentEvents,
    tool: [] as typeof sseToolEvents,
    taskBoard: [] as typeof sseTaskBoardEvents,
    collab: [] as typeof sseCollaborationEvents,
  });

  const stableSseAgentEvents = useMemo(() => {
    const events = Array.isArray(sseAgentEvents) ? sseAgentEvents : [];
    if (events.length !== prevLenRef.current.agent) {
      prevLenRef.current.agent = events.length;
      stableRef.current.agent = events;
    }
    return stableRef.current.agent;
  }, [sseAgentEvents]);

  const stableSseToolEvents = useMemo(() => {
    const events = Array.isArray(sseToolEvents) ? sseToolEvents : [];
    if (events.length !== prevLenRef.current.tool) {
      prevLenRef.current.tool = events.length;
      stableRef.current.tool = events;
    }
    return stableRef.current.tool;
  }, [sseToolEvents]);

  const stableSseTaskBoardEvents = useMemo(() => {
    const events = Array.isArray(sseTaskBoardEvents) ? sseTaskBoardEvents : [];
    if (events.length !== prevLenRef.current.taskBoard) {
      prevLenRef.current.taskBoard = events.length;
      stableRef.current.taskBoard = events;
    }
    return stableRef.current.taskBoard;
  }, [sseTaskBoardEvents]);

  const stableSseCollabEvents = useMemo(() => {
    const events = Array.isArray(sseCollaborationEvents)
      ? sseCollaborationEvents
      : [];
    if (events.length !== prevLenRef.current.collab) {
      prevLenRef.current.collab = events.length;
      stableRef.current.collab = events;
    }
    return stableRef.current.collab;
  }, [sseCollaborationEvents]);

  // 合并所有事件（历史 + 实时），使用稳定引用
  const allAgentEvents = useMemo(() => {
    return [...historicalAgentEvents, ...stableSseAgentEvents];
  }, [historicalAgentEvents, stableSseAgentEvents]);

  const allToolEvents = useMemo(() => {
    return [...historicalToolEvents, ...stableSseToolEvents];
  }, [historicalToolEvents, stableSseToolEvents]);

  const allTaskBoardEvents = useMemo(() => {
    return [...historicalTaskBoardEvents, ...stableSseTaskBoardEvents];
  }, [historicalTaskBoardEvents, stableSseTaskBoardEvents]);

  const allCollabEvents = useMemo(() => {
    return [...historicalCollabEvents, ...stableSseCollabEvents];
  }, [historicalCollabEvents, stableSseCollabEvents]);

  // 加载团队成员数据
  useEffect(() => {
    async function fetchData() {
      if (!projectId) return;
      try {
        setLoading(true);
        const teamMembers = await projectApi.getProjectTeam(projectId);
        setMembers(teamMembers);
      } catch (err) {
        handleApiError(err, "获取团队成员失败");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [projectId, agentId]);

  // 稳定 teamMembers prop，仅在 members 变化时重建
  const stableTeamMembers = useMemo(
    () =>
      members.map((m) => ({
        name: m.agent.name,
        avatar: normalizeAvatarUrl(m.agent.avatar) || undefined,
        agentNo: m.agent.agentNo,
      })),
    [members],
  );

  // 将 members 转为 tabData
  const tabData = useMemo(() => convertToTabData(members), [members]);

  // 加载完成后设置 activeKey
  useEffect(() => {
    if (tabData.length > 0) {
      if (agentId) {
        setActiveKey(agentId.toString());
      } else {
        setActiveKey(tabData[0].id.toString());
      }
    }
  }, [tabData, agentId]);

  // 构建 tab items（含 workerInfo）
  const tabItems = tabData.map((item) => {
    const style = getTabStyleByStatus(item.status);
    const isActive = activeKey === item.id.toString();
    return {
      key: item.id.toString(),
      label: item.label,
      status: item.status,
      avatar: item.avatar,
      style,
      isActive,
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

  const handlePageClose = () => {
    if (onClosePage) {
      onClosePage();
    }
  };

  return loading ? (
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
        <div className={styles.customTabsContainer}>
          {/* Tab 标签栏 */}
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
                  backgroundColor: item.isActive ? "#fff" : item.style.bgColor,
                }}
                onClick={() => setActiveKey(item.key)}
                onMouseEnter={(e) => handleMouseEnter(item.key, e)}
                onMouseLeave={handleMouseLeave}
              >
                <div className={styles.tabLabelContent}>
                  <div className={styles.tabAvatar}>
                    {item.avatar ? (
                      <AvataAnt
                        src={normalizeAvatarUrl(item.avatar)}
                        size={34}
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

          {/* Tab 内容区域 — 只渲染当前激活的 AgentWorkTree，避免多图表同时更新导致闪烁 */}
          <div className={styles.tabsContent}>
            {(() => {
              const activeItem = tabItems.find((item) => item.isActive);
              if (!activeItem) return null;
              const member = members.find(
                (m) => m.id.toString() === activeItem.key,
              );
              return (
                <div key={activeItem.key} className={styles.tabPane}>
                  <MemoizedAgentWorkTree
                    projectId={projectId}
                    agentName={member?.agent.name || ""}
                    agentNo={member?.agent.agentNo}
                    agentEvents={allAgentEvents as AgentEvent[]}
                    toolEvents={allToolEvents as ToolEvent[]}
                    taskBoardEvents={allTaskBoardEvents}
                    collaborationEvents={allCollabEvents}
                    teamMembers={stableTeamMembers}
                  />
                </div>
              );
            })()}
          </div>
        </div>
      </div>

      {/* Tab hover 弹窗 */}
      <WorkerPopup
        visible={!!hoveredTab}
        position={popupPosition}
        workerInfo={
          tabItems.find((item) => item.key === hoveredTab)?.workerInfo
        }
        onMouseEnter={() => setHoveredTab(hoveredTab)}
        onMouseLeave={() => setHoveredTab(null)}
      />
    </div>
  );
};

export default WorkPreview;
