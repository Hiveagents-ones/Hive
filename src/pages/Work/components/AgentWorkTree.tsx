import { useEffect, useRef, useCallback, useState, useMemo } from "react";
import { Graph } from "@antv/x6";
import { register } from "@antv/x6-react-shape";
import "@antv/x6-react-shape";
import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import styles from "./AgentWorkTree.module.css";
import type {
  AgentWorkTreeProps,
  AgentNodeData,
  ThinkNodeData,
  ToolNodeData,
  CollaborationNodeData,
  TaskBoardNodeData,
  WorkRound,
} from "@/type/work";
import {
  formatAgentMessage,
  getEventTypeLabel,
  getTaskStatusColor,
  createAgentMatcher,
  isInternalAgent,
  groupEventsIntoRounds,
} from "../utils/_agentEventUtils";

// ========== 节点组件定义 ==========

/**
 * Base component that measures actual DOM size of X6 React shape nodes,
 * and re-measures whenever the data-driven content changes length.
 */
const BaseNodeComponent = ({ node, children }: any) => {
  const nodeRef = useRef<HTMLDivElement>(null);
  const prevContentLenRef = useRef(0);
  const { id } = node || {};

  // Derive a rough content-length indicator from node data so we can
  // detect meaningful size changes and re-measure.
  const contentLength = useMemo(() => {
    const data = node?.getData?.() || node?.data || {};
    const items = data.items || data.tasks || data.collaborators || [];
    const artifacts = data.artifacts || [];
    return items.length + artifacts.length + (data.title?.length || 0);
  }, [node]);

  useEffect(() => {
    if (!nodeRef.current || !id) return;

    // Skip if content length hasn't changed (except on first render)
    if (
      prevContentLenRef.current !== 0 &&
      prevContentLenRef.current === contentLength
    ) {
      return;
    }
    prevContentLenRef.current = contentLength;

    const measureAndUpdate = () => {
      if (!nodeRef.current) return;

      const height = nodeRef.current.offsetHeight;
      const width = nodeRef.current.offsetWidth;

      if (height > 0 && width > 0) {
        if (node && node.setSize) {
          node.setSize({ width, height });
        }

        const event = new CustomEvent("nodeSizeReady", {
          detail: { id, height, width, timestamp: Date.now() },
        });
        window.dispatchEvent(event);
      }
    };

    requestAnimationFrame(measureAndUpdate);

    // Retry in case content isn't rendered yet
    let attempts = 0;
    const retryMeasure = () => {
      requestAnimationFrame(() => {
        if (!nodeRef.current) return;
        if (nodeRef.current.offsetHeight === 0 && attempts < 10) {
          attempts++;
          setTimeout(retryMeasure, 50);
        } else {
          measureAndUpdate();
        }
      });
    };
    setTimeout(retryMeasure, 100);
  }, [id, node, contentLength]);

  return (
    <div
      ref={nodeRef}
      style={{
        boxSizing: "border-box",
        position: "relative",
        width: "100%",
        minHeight: "min-content",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {children}
    </div>
  );
};

// ----- AgentNode (绿) -----
const AgentNode = ({ node }: any) => {
  const data: AgentNodeData = node?.getData?.() || node?.data || {};
  const { title = "Agent", status, isSide } = data;

  const dotColor =
    status === "working"
      ? "#1890ff"
      : status === "completed"
        ? "#52c41a"
        : status === "error"
          ? "#ff4d4f"
          : "#d9d9d9";

  return (
    <BaseNodeComponent node={node}>
      <div
        className={`${styles.titleNodeContainer} ${isSide ? styles.sideNode : ""}`}
        style={{ height: "100%" }}
      >
        <div className={styles.nodeTitle}>
          <span
            className={styles.agentStatusDot}
            style={{ backgroundColor: dotColor }}
          />
          {title}
        </div>
      </div>
    </BaseNodeComponent>
  );
};

// ----- ThinkNode (黄) -----
const ThinkNode = ({ node }: any) => {
  const data: ThinkNodeData = node?.getData?.() || node?.data || {};
  const { items = [], isSide } = data;

  return (
    <BaseNodeComponent node={node}>
      <div
        className={`${styles.thinkHistoryContainer} ${isSide ? styles.sideNode : ""}`}
        style={{ height: "100%" }}
      >
        <div className={styles.thinkHistoryTitle}>思考历史</div>
        <div className={`${styles.nodeList} ${styles.thinkHistoryBorder}`}>
          {items.length > 0 ? (
            items.map((item, idx) => (
              <div className={styles.nodeItem} key={idx}>
                <div className={styles.nodeItemDot} />
                <div className={styles.nodeItemContent}>
                  <strong>[{getEventTypeLabel(item.eventType)}]</strong>{" "}
                  {formatAgentMessage(item.message, item.eventType)}
                  {item.timestamp && (
                    <span className={styles.nodeItemTimestamp}>
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </span>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className={styles.nodeItem}>
              <div className={styles.nodeItemDot} />
              <div className={styles.nodeItemContent}>等待任务开始...</div>
            </div>
          )}
        </div>
      </div>
    </BaseNodeComponent>
  );
};

// ----- ToolNode (蓝) -----
const ToolNode = ({ node }: any) => {
  const data: ToolNodeData = node?.getData?.() || node?.data || {};
  const { items = [], artifacts = [], isSide } = data;

  return (
    <BaseNodeComponent node={node}>
      <div
        className={`${styles.operationHistoryContainer} ${isSide ? styles.sideNode : ""}`}
        style={{ height: "100%" }}
      >
        <div className={styles.operationHistoryTitle}>操作历史</div>
        <div
          className={`${styles.nodeList} ${styles.operationHistoryBorder}`}
        >
          {items.length > 0 ? (
            items.map((item, idx) => (
              <div className={styles.nodeItem} key={idx}>
                <div className={styles.nodeItemDot} />
                <div className={styles.nodeItemContent}>
                  <strong>[{item.toolName}]</strong>{" "}
                  {item.subtype === "tool_result" ? "返回结果" : "调用"}
                  {!item.success && (
                    <span className={styles.toolStatusFail}>失败</span>
                  )}
                  {item.timestamp && (
                    <span className={styles.nodeItemTimestamp}>
                      {new Date(item.timestamp).toLocaleTimeString()}
                    </span>
                  )}
                </div>
              </div>
            ))
          ) : (
            <div className={styles.nodeItem}>
              <div className={styles.nodeItemDot} />
              <div className={styles.nodeItemContent}>暂无操作记录</div>
            </div>
          )}
        </div>

        {/* 内嵌产出文件 */}
        {artifacts.length > 0 && (
          <div className={styles.artifactSection}>
            <div className={styles.artifactTitle}>产出文件</div>
            {artifacts.map((a, idx) => (
              <div className={styles.artifactItem} key={idx}>
                <span>{a.fileName}</span>
                <span className={styles.artifactLang}>{a.language}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </BaseNodeComponent>
  );
};

// ----- CollaborationNode (紫) -----
const msgTypeLabel: Record<string, string> = {
  artifact_share: "产物共享",
  assist_request: "请求协助",
  assist_response: "协助响应",
  question: "提问",
  answer: "回答",
  task_start: "开始任务",
  task_complete: "任务完成",
  task_blocked: "任务阻塞",
  task_progress: "进度更新",
};

const CollaborationNode = ({ node }: any) => {
  const data: CollaborationNodeData = node?.getData?.() || node?.data || {};
  const { collaborators = [], messages = [], isSide } = data;

  return (
    <BaseNodeComponent node={node}>
      <div
        className={`${styles.collaborationHistoryContainer} ${isSide ? styles.sideNode : ""}`}
        style={{ height: "100%" }}
      >
        <div className={styles.collaborationHistoryHeader}>
          <div className={styles.collaborationHistoryTitle}>协作历史</div>
          <div className={styles.collaborationHistoryAvatarList}>
            {collaborators.length > 0
              ? collaborators.map((c, idx) => (
                  <Avatar
                    key={idx}
                    size={25}
                    src={c.avatar || undefined}
                    icon={!c.avatar ? <UserOutlined /> : undefined}
                  />
                ))
              : [0, 1, 2].map((i) => (
                  <Avatar key={i} size={25} icon={<UserOutlined />} />
                ))}
          </div>
        </div>
        <div
          className={`${styles.nodeList} ${styles.collaborationHistoryBorder}`}
        >
          {collaborators.length > 0 ? (
            collaborators.map((c, idx) => (
              <div className={styles.nodeItem} key={idx}>
                <div className={styles.nodeItemDot} />
                <div className={styles.nodeItemContent}>{c.agentName}</div>
              </div>
            ))
          ) : (
            <div className={styles.nodeItem}>
              <div className={styles.nodeItemDot} />
              <div className={styles.nodeItemContent}>暂无协作记录</div>
            </div>
          )}
        </div>

        {/* 协作消息列表 */}
        {messages.length > 0 && (
          <div className={styles.collaborationMessages}>
            {messages.slice(-5).map((msg, idx) => (
              <div key={idx} className={styles.collaborationMessageItem}>
                <span className={styles.collaborationMsgType}>
                  {msgTypeLabel[msg.msgType] || msg.msgType}
                </span>
                <span className={styles.collaborationMsgContent}>
                  {msg.content.length > 60
                    ? msg.content.slice(0, 60) + "..."
                    : msg.content}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </BaseNodeComponent>
  );
};

// ----- TaskBoardNode (橙) -----
const TaskBoardNode = ({ node }: any) => {
  const data: TaskBoardNodeData = node?.getData?.() || node?.data || {};
  const { tasks = [], taskCount = 0, completedCount = 0 } = data;

  return (
    <BaseNodeComponent node={node}>
      <div className={styles.taskBoardContainer} style={{ height: "100%" }}>
        <div className={styles.taskBoardTitle}>任务板</div>
        <div className={styles.taskBoardProgress}>
          {completedCount}/{taskCount} 已完成
        </div>
        <div className={`${styles.nodeList} ${styles.taskBoardBorder}`}>
          {tasks.length > 0 ? (
            tasks.map((task, idx) => (
              <div className={styles.taskBoardItem} key={idx}>
                <div
                  className={styles.taskBoardStatusDot}
                  style={{
                    backgroundColor: getTaskStatusColor(task.status),
                  }}
                />
                <div className={styles.taskBoardItemText}>
                  {task.description}
                </div>
              </div>
            ))
          ) : (
            <div className={styles.taskBoardItem}>
              <div className={styles.taskBoardItemText}>暂无任务</div>
            </div>
          )}
        </div>
      </div>
    </BaseNodeComponent>
  );
};

// ========== 侧边 Agent 数据类型 ==========
interface SideAgentData {
  name: string;
  avatar?: string;
  rounds: WorkRound[];
  collaborationData: CollaborationNodeData;
}

// ========== 主要组件 ==========
const AgentWorkTree: React.FC<AgentWorkTreeProps> = ({
  agentName = "",
  agentNo,
  agentEvents = [],
  toolEvents = [],
  taskBoardEvents = [],
  artifacts = [],
  teamMembers = [],
  collaborationEvents = [],
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Graph | null>(null);
  const [isSideNodesVisible, setIsSideNodesVisible] = useState(false);
  const [nodeSizes, setNodeSizes] = useState<
    Record<string, { width: number; height: number }>
  >({});
  const [graphReady, setGraphReady] = useState(false);
  const renderLockRef = useRef(false);
  const mountRef = useRef(true);
  const nodeSizeCacheRef = useRef<
    Record<string, { width: number; height: number }>
  >({});

  // 防抖引用
  const resizeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sizeUpdateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const sideNodesTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const dataUpdateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // ==================== 数据处理 ====================

  const matcher = useMemo(
    () => createAgentMatcher(agentName, agentNo),
    [agentName, agentNo],
  );

  // AgentNode 状态
  const agentStatus = useMemo(() => {
    const events = Array.isArray(agentEvents) ? agentEvents : [];
    const exactMatched = events.filter((e) => matcher(e.agentName));
    const relevant =
      exactMatched.length > 0
        ? exactMatched
        : events.filter((e) => !isInternalAgent(e.agentName));

    // 取最新的 started/completed/error 事件
    for (let i = relevant.length - 1; i >= 0; i--) {
      const et = relevant[i].eventType;
      if (et === "agent_started") return "working" as const;
      if (et === "agent_completed") return "completed" as const;
      if (et === "agent_error") return "error" as const;
    }
    return "idle" as const;
  }, [agentEvents, matcher]);

  // Think→Act 轮次数据 — 来源: _agentEventUtils.ts:groupEventsIntoRounds
  const rounds = useMemo(() => {
    const events = Array.isArray(agentEvents) ? agentEvents : [];
    const exactAgentEvts = events.filter((e) => matcher(e.agentName));
    const relevantAgentEvts =
      exactAgentEvts.length > 0
        ? exactAgentEvts
        : events.filter((e) => !isInternalAgent(e.agentName));

    const tools = Array.isArray(toolEvents) ? toolEvents : [];
    const exactToolEvts = tools.filter((e) => matcher(e.agentName));
    const relevantToolEvts =
      exactToolEvts.length > 0
        ? exactToolEvts
        : tools.filter((e) => !isInternalAgent(e.agentName));

    const artfs = Array.isArray(artifacts) ? artifacts : [];
    const relevantArtifacts = artfs.filter((a) => matcher(a.generatedBy));

    return groupEventsIntoRounds(
      relevantAgentEvts,
      relevantToolEvts,
      relevantArtifacts,
    );
  }, [agentEvents, toolEvents, artifacts, matcher]);

  // CollaborationNode 数据 — 只展示有实际事件的协作者
  const collaborationData = useMemo<CollaborationNodeData>(() => {
    const allEvts = [
      ...(Array.isArray(agentEvents) ? agentEvents : []),
      ...(Array.isArray(toolEvents) ? toolEvents : []),
    ];

    const others = teamMembers.filter(
      (m) => m.name !== agentName && m.agentNo !== agentNo,
    );

    // 只保留在事件中出现过的协作者
    const activeOthers = others.filter((m) => {
      const mMatcher = createAgentMatcher(m.name, m.agentNo);
      return allEvts.some((e) => mMatcher(e.agentName));
    });

    // 过滤当前 Agent 相关的协作消息
    const agentMatcher = createAgentMatcher(agentName, agentNo);
    const relevantMessages = (collaborationEvents || []).filter(
      (e) =>
        agentMatcher(e.senderAgentId) ||
        agentMatcher(e.targetAgentId || "") ||
        !e.targetAgentId, // 广播消息
    );

    return {
      collaborators: activeOthers.map((m) => ({
        agentName: m.name,
        avatar: m.avatar,
      })),
      messages: relevantMessages,
    };
  }, [teamMembers, agentName, agentNo, agentEvents, toolEvents, collaborationEvents]);

  // TaskBoardNode 数据
  const taskBoardData = useMemo<TaskBoardNodeData>(() => {
    const events = Array.isArray(taskBoardEvents) ? taskBoardEvents : [];
    const exactMatched = events.find((e) => matcher(e.agentName));
    const relevant =
      exactMatched || events.find((e) => !isInternalAgent(e.agentName));

    if (relevant) {
      return {
        tasks: relevant.tasks.map((t) => ({
          taskId: t.taskId,
          description: t.description,
          status: t.status,
        })),
        agentStatus: relevant.agentStatus,
        taskCount: relevant.taskCount,
        completedCount: relevant.completedCount,
        inProgressCount: relevant.inProgressCount,
      };
    }
    return {
      tasks: [],
      taskCount: 0,
      completedCount: 0,
      inProgressCount: 0,
    };
  }, [taskBoardEvents, matcher]);

  // 侧边 Agent 数据 — 只展示有实际事件的侧边 Agent
  const sideAgentsData = useMemo<SideAgentData[]>(() => {
    // 未指定主 Agent 时不显示侧边 Agent
    if (!agentName && !agentNo) return [];

    const allEvts = [
      ...(Array.isArray(agentEvents) ? agentEvents : []),
      ...(Array.isArray(toolEvents) ? toolEvents : []),
    ];

    return teamMembers
      .filter((m) => m.name !== agentName && m.agentNo !== agentNo)
      .filter((m) => {
        // 只保留在事件中出现过的 Agent
        const mMatcher = createAgentMatcher(m.name, m.agentNo);
        return allEvts.some((e) => mMatcher(e.agentName));
      })
      .map((member) => {
        const sideMatcher = createAgentMatcher(member.name, member.agentNo);
        const agentEvts = (agentEvents || []).filter((e) =>
          sideMatcher(e.agentName),
        );
        const toolEvts = (toolEvents || []).filter((e) =>
          sideMatcher(e.agentName),
        );

        return {
          name: member.name,
          avatar: member.avatar,
          rounds: groupEventsIntoRounds(agentEvts, toolEvts),
          collaborationData: {
            collaborators: teamMembers
              .filter(
                (t) => t.name !== member.name && t.agentNo !== member.agentNo,
              )
              .map((t) => ({ agentName: t.name, avatar: t.avatar })),
            isSide: true,
          },
        };
      });
  }, [teamMembers, agentName, agentNo, agentEvents, toolEvents]);

  // ==================== 图形配置 ====================

  const DEFAULT_NODE_SIZES = useMemo(
    () => ({
      AgentNode: { width: 180, height: 44 },
      ThinkNode: { width: 300, height: 155 },
      ToolNode: { width: 300, height: 109 },
      CollaborationNode: { width: 300, height: 120 },
      TaskBoardNode: { width: 280, height: 200 },
    }),
    [],
  );

  const VERTICAL_SPACING = 60;
  const HORIZONTAL_SPACING = 80;

  // 节点注册
  const registerNodes = useCallback(() => {
    try {
      if ((window as any).__X6_NODES_REGISTERED_V2__) return;

      Object.entries({
        "agent-node": {
          component: AgentNode,
          ...DEFAULT_NODE_SIZES.AgentNode,
        },
        "think-node": {
          component: ThinkNode,
          ...DEFAULT_NODE_SIZES.ThinkNode,
        },
        "tool-node": {
          component: ToolNode,
          ...DEFAULT_NODE_SIZES.ToolNode,
        },
        "collaboration-node": {
          component: CollaborationNode,
          ...DEFAULT_NODE_SIZES.CollaborationNode,
        },
        "task-board-node": {
          component: TaskBoardNode,
          ...DEFAULT_NODE_SIZES.TaskBoardNode,
        },
      }).forEach(([shape, config]: any) => {
        register({
          shape,
          width: config.width,
          height: config.height,
          component: config.component,
          ports: {
            groups: {
              top: { position: "top" },
              bottom: { position: "bottom" },
              left: { position: "left" },
              right: { position: "right" },
            },
            items: [
              { group: "top", id: "top" },
              { group: "bottom", id: "bottom" },
              { group: "left", id: "left" },
              { group: "right", id: "right" },
            ],
          },
        });
      });

      (window as any).__X6_NODES_REGISTERED_V2__ = true;
    } catch (error) {
      console.error("节点注册失败:", error);
    }
  }, [DEFAULT_NODE_SIZES]);

  // 监听节点尺寸变化
  useEffect(() => {
    const handleNodeSizeReady = (event: CustomEvent) => {
      const { id, height, width } = event.detail;
      nodeSizeCacheRef.current[id] = { width, height };

      if (sizeUpdateTimeoutRef.current) {
        clearTimeout(sizeUpdateTimeoutRef.current);
      }

      sizeUpdateTimeoutRef.current = setTimeout(() => {
        setNodeSizes((prev) => {
          const changed = Object.keys(nodeSizeCacheRef.current).some(
            (key) =>
              !prev[key] ||
              prev[key].height !== nodeSizeCacheRef.current[key].height,
          );
          if (changed) {
            return { ...prev, ...nodeSizeCacheRef.current };
          }
          return prev;
        });
      }, 150);
    };

    window.addEventListener(
      "nodeSizeReady",
      handleNodeSizeReady as EventListener,
    );

    return () => {
      window.removeEventListener(
        "nodeSizeReady",
        handleNodeSizeReady as EventListener,
      );
      if (sizeUpdateTimeoutRef.current) {
        clearTimeout(sizeUpdateTimeoutRef.current);
      }
    };
  }, []);

  // 端口配置
  const getPortsConfig = useCallback(() => {
    const portStyle = {
      r: 4,
      magnet: true,
      stroke: "#31d0c6",
      strokeWidth: 2,
      fill: "#fff",
      style: { visibility: "hidden" },
    };
    return {
      groups: {
        top: { position: "top", attrs: { circle: portStyle } },
        bottom: { position: "bottom", attrs: { circle: portStyle } },
        left: { position: "left", attrs: { circle: portStyle } },
        right: { position: "right", attrs: { circle: portStyle } },
      },
      items: [
        { group: "top", id: "top" },
        { group: "bottom", id: "bottom" },
        { group: "left", id: "left" },
        { group: "right", id: "right" },
      ],
    };
  }, []);

  // 获取节点尺寸
  const getNodeSize = useCallback(
    (nodeId: string, nodeType: keyof typeof DEFAULT_NODE_SIZES) => {
      return nodeSizes[nodeId] && nodeSizes[nodeId].height > 0
        ? nodeSizes[nodeId]
        : DEFAULT_NODE_SIZES[nodeType];
    },
    [nodeSizes, DEFAULT_NODE_SIZES],
  );

  // 计算节点位置 — 动态 N 轮次
  const calculateNodePositions = useCallback(
    (showSideNodes: boolean) => {
      const canvasWidth = containerRef.current?.clientWidth || 1200;
      const centerX = canvasWidth / 2;

      const positions: Record<string, { x: number; y: number }> = {};
      const sizes: Record<string, { width: number; height: number }> = {};

      let currentY = 40;

      // 主树 AgentNode
      const agentSize = getNodeSize("main-agent", "AgentNode");
      sizes["main-agent"] = agentSize;
      positions["main-agent"] = {
        x: centerX - agentSize.width / 2,
        y: currentY,
      };
      currentY += agentSize.height + VERTICAL_SPACING;

      // N 轮 Think→Tool
      rounds.forEach((round, i) => {
        if (round.thinkItems.length > 0) {
          const thinkId = `main-think-${i}`;
          const thinkSize = getNodeSize(thinkId, "ThinkNode");
          sizes[thinkId] = thinkSize;
          positions[thinkId] = {
            x: centerX - thinkSize.width / 2,
            y: currentY,
          };
          currentY += thinkSize.height + VERTICAL_SPACING;
        }
        if (round.toolItems.length > 0) {
          const toolId = `main-tool-${i}`;
          const toolSize = getNodeSize(toolId, "ToolNode");
          sizes[toolId] = toolSize;
          positions[toolId] = {
            x: centerX - toolSize.width / 2,
            y: currentY,
          };
          currentY += toolSize.height + VERTICAL_SPACING;
        }
      });

      // 主树 CollaborationNode — 仅在有协作者时显示
      if (collaborationData.collaborators.length > 0) {
        const collabSize = getNodeSize("main-collab", "CollaborationNode");
        sizes["main-collab"] = collabSize;
        positions["main-collab"] = {
          x: centerX - collabSize.width / 2,
          y: currentY,
        };
      }

      // TaskBoardNode — AgentNode 右侧独立分支
      const tbSize = getNodeSize("main-taskboard", "TaskBoardNode");
      sizes["main-taskboard"] = tbSize;
      positions["main-taskboard"] = {
        x: positions["main-agent"].x + agentSize.width + HORIZONTAL_SPACING,
        y: positions["main-agent"].y,
      };

      // 侧边 Agent 节点 — 仅在有协作节点时显示
      if (showSideNodes && sideAgentsData.length > 0 && positions["main-collab"]) {
        const collabX = positions["main-collab"].x;
        const collabY = positions["main-collab"].y;

        sideAgentsData.forEach((sideAgent, idx) => {
          if (idx > 1) return; // 最多 2 个侧边 Agent
          const prefix = idx === 0 ? "side-left" : "side-right";
          const direction = idx === 0 ? -1 : 1;
          const offsetX =
            direction === -1
              ? collabX - 300 - HORIZONTAL_SPACING
              : collabX + (sizes["main-collab"]?.width ?? 300) + HORIZONTAL_SPACING;

          // 侧边 CollaborationNode — Y 对齐主节点
          const sCollabSize = getNodeSize(
            `${prefix}-collab`,
            "CollaborationNode",
          );
          sizes[`${prefix}-collab`] = sCollabSize;
          positions[`${prefix}-collab`] = { x: offsetX, y: collabY };

          // 侧边轮次节点从 CollaborationNode 上方依次向上排列
          let sideY = collabY;
          const sideRounds = [...sideAgent.rounds].reverse();
          for (const round of sideRounds) {
            if (round.toolItems.length > 0) {
              const toolId = `${prefix}-tool-${round.roundIndex}`;
              const sToolSize = getNodeSize(toolId, "ToolNode");
              sizes[toolId] = sToolSize;
              sideY -= sToolSize.height + VERTICAL_SPACING;
              positions[toolId] = { x: offsetX, y: sideY };
            }
            if (round.thinkItems.length > 0) {
              const thinkId = `${prefix}-think-${round.roundIndex}`;
              const sThinkSize = getNodeSize(thinkId, "ThinkNode");
              sizes[thinkId] = sThinkSize;
              sideY -= sThinkSize.height + VERTICAL_SPACING;
              positions[thinkId] = { x: offsetX, y: sideY };
            }
          }

          // 侧边 AgentNode
          const sAgentSize = getNodeSize(`${prefix}-agent`, "AgentNode");
          sizes[`${prefix}-agent`] = sAgentSize;
          sideY -= sAgentSize.height + VERTICAL_SPACING;
          positions[`${prefix}-agent`] = {
            x: offsetX + 150 - sAgentSize.width / 2,
            y: sideY,
          };
        });
      }

      return { positions, sizes };
    },
    [getNodeSize, VERTICAL_SPACING, HORIZONTAL_SPACING, rounds, sideAgentsData, collaborationData],
  );

  // 创建实线边（带箭头）
  const createSolidEdge = useCallback(
    (
      source: string,
      target: string,
      sourcePort: string,
      targetPort: string,
      id: string,
    ) => ({
      id,
      shape: "edge",
      source: { cell: source, port: sourcePort },
      target: { cell: target, port: targetPort },
      connector: { name: "rounded", args: { radius: 10 } },
      attrs: {
        line: {
          stroke: "#939698",
          strokeWidth: 2,
          targetMarker: { name: "block", width: 12, height: 8, fill: "#939698" },
        },
      },
    }),
    [],
  );

  // 创建虚线边
  const createDashedEdge = useCallback(
    (
      source: string,
      target: string,
      sourcePort: string,
      targetPort: string,
      id: string,
    ) => ({
      id,
      shape: "edge",
      source: { cell: source, port: sourcePort },
      target: { cell: target, port: targetPort },
      connector: { name: "smooth" },
      attrs: {
        line: {
          stroke: "#939698",
          strokeWidth: 2,
          strokeDasharray: "5, 5",
        },
      },
    }),
    [],
  );

  // ==================== 渲染图形 ====================

  const renderGraph = useCallback(
    (showSideNodes: boolean, isInitialRender: boolean = false) => {
      if (renderLockRef.current || !mountRef.current || !containerRef.current) {
        return;
      }

      renderLockRef.current = true;

      try {
        if (isInitialRender) {
          registerNodes();

          if (graphRef.current) {
            try {
              graphRef.current.dispose();
            } catch (error) {
              console.warn("清理旧图形时出错:", error);
            }
          }

          const graph = new Graph({
            container: containerRef.current,
            interacting: { nodeMovable: false },
            mousewheel: { enabled: true },
            autoResize: true,
            embedding: false,
            scaling: { min: 0.7, max: 3 },
          });

          graphRef.current = graph;

          // 点击协作节点展开/收起侧边 Agent
          graph.on("node:click", ({ node }) => {
            if (node.id === "main-collab") {
              if (sideNodesTimeoutRef.current) {
                clearTimeout(sideNodesTimeoutRef.current);
              }
              sideNodesTimeoutRef.current = setTimeout(() => {
                setIsSideNodesVisible((prev) => !prev);
              }, 300);
            }
          });
        }

        const graph = graphRef.current;
        if (!graph) {
          renderLockRef.current = false;
          return;
        }

        const { positions, sizes } = calculateNodePositions(showSideNodes);

        // ---- 构建节点 ----
        const nodes: any[] = [
          {
            id: "main-agent",
            shape: "agent-node",
            ...positions["main-agent"],
            ...sizes["main-agent"],
            ports: getPortsConfig(),
            data: {
              title: agentName || "Agent",
              status: agentStatus,
            } satisfies AgentNodeData,
          },
        ];

        // ---- 构建边 ----
        const edges: any[] = [];

        // 主树动态 N 轮 Think→Tool 节点
        let prevNodeId = "main-agent";
        rounds.forEach((round, i) => {
          if (round.thinkItems.length > 0) {
            const thinkId = `main-think-${i}`;
            nodes.push({
              id: thinkId,
              shape: "think-node",
              ...positions[thinkId],
              ...sizes[thinkId],
              ports: getPortsConfig(),
              data: { items: round.thinkItems } satisfies ThinkNodeData,
            });
            edges.push(
              createSolidEdge(
                prevNodeId,
                thinkId,
                "bottom",
                "top",
                `edge-${prevNodeId}-${thinkId}`,
              ),
            );
            prevNodeId = thinkId;
          }
          if (round.toolItems.length > 0) {
            const toolId = `main-tool-${i}`;
            nodes.push({
              id: toolId,
              shape: "tool-node",
              ...positions[toolId],
              ...sizes[toolId],
              ports: getPortsConfig(),
              data: {
                items: round.toolItems,
                artifacts: round.artifacts,
              } satisfies ToolNodeData,
            });
            edges.push(
              createSolidEdge(
                prevNodeId,
                toolId,
                "bottom",
                "top",
                `edge-${prevNodeId}-${toolId}`,
              ),
            );
            prevNodeId = toolId;
          }
        });

        // CollaborationNode — 仅在有协作者时显示
        if (collaborationData.collaborators.length > 0 && positions["main-collab"]) {
          nodes.push({
            id: "main-collab",
            shape: "collaboration-node",
            ...positions["main-collab"],
            ...sizes["main-collab"],
            ports: getPortsConfig(),
            data: collaborationData satisfies CollaborationNodeData,
          });
          edges.push(
            createSolidEdge(
              prevNodeId,
              "main-collab",
              "bottom",
              "top",
              `edge-${prevNodeId}-collab`,
            ),
          );
          prevNodeId = "main-collab";
        }

        // TaskBoardNode + 虚线
        nodes.push({
          id: "main-taskboard",
          shape: "task-board-node",
          ...positions["main-taskboard"],
          ...sizes["main-taskboard"],
          ports: getPortsConfig(),
          data: taskBoardData satisfies TaskBoardNodeData,
        });
        edges.push(
          createDashedEdge(
            "main-agent",
            "main-taskboard",
            "right",
            "left",
            "edge-agent-taskboard",
          ),
        );

        // ---- 侧边 Agent 节点 + 边（仅在有协作节点时） ----
        if (showSideNodes && sideAgentsData.length > 0 && positions["main-collab"]) {
          sideAgentsData.forEach((sideAgent, idx) => {
            if (idx > 1) return; // 最多 2 个侧边 Agent
            const prefix = idx === 0 ? "side-left" : "side-right";

            nodes.push({
              id: `${prefix}-agent`,
              shape: "agent-node",
              ...positions[`${prefix}-agent`],
              ...sizes[`${prefix}-agent`],
              ports: getPortsConfig(),
              data: {
                title: sideAgent.name,
                isSide: true,
              } satisfies AgentNodeData,
            });

            // 侧边动态 N 轮 Think→Tool 节点
            let sidePrevId = `${prefix}-agent`;
            sideAgent.rounds.forEach((round) => {
              if (round.thinkItems.length > 0) {
                const thinkId = `${prefix}-think-${round.roundIndex}`;
                nodes.push({
                  id: thinkId,
                  shape: "think-node",
                  ...positions[thinkId],
                  ...sizes[thinkId],
                  ports: getPortsConfig(),
                  data: {
                    items: round.thinkItems,
                    isSide: true,
                  } satisfies ThinkNodeData,
                });
                edges.push(
                  createSolidEdge(
                    sidePrevId,
                    thinkId,
                    "bottom",
                    "top",
                    `edge-${sidePrevId}-${thinkId}`,
                  ),
                );
                sidePrevId = thinkId;
              }
              if (round.toolItems.length > 0) {
                const toolId = `${prefix}-tool-${round.roundIndex}`;
                nodes.push({
                  id: toolId,
                  shape: "tool-node",
                  ...positions[toolId],
                  ...sizes[toolId],
                  ports: getPortsConfig(),
                  data: {
                    items: round.toolItems,
                    artifacts: round.artifacts,
                    isSide: true,
                  } satisfies ToolNodeData,
                });
                edges.push(
                  createSolidEdge(
                    sidePrevId,
                    toolId,
                    "bottom",
                    "top",
                    `edge-${sidePrevId}-${toolId}`,
                  ),
                );
                sidePrevId = toolId;
              }
            });

            // 侧边 CollaborationNode
            nodes.push({
              id: `${prefix}-collab`,
              shape: "collaboration-node",
              ...positions[`${prefix}-collab`],
              ...sizes[`${prefix}-collab`],
              ports: getPortsConfig(),
              data: sideAgent.collaborationData satisfies CollaborationNodeData,
            });
            edges.push(
              createSolidEdge(
                sidePrevId,
                `${prefix}-collab`,
                "bottom",
                "top",
                `edge-${sidePrevId}-${prefix}-collab`,
              ),
            );

            // 侧边 CollaborationNode ↔ 主 CollaborationNode 虚线
            if (idx === 0) {
              edges.push(
                createDashedEdge(
                  `${prefix}-collab`,
                  "main-collab",
                  "right",
                  "left",
                  `edge-${prefix}-collab-main`,
                ),
              );
            } else {
              edges.push(
                createDashedEdge(
                  "main-collab",
                  `${prefix}-collab`,
                  "right",
                  "left",
                  `edge-main-collab-${prefix}`,
                ),
              );
            }
          });
        }

        // 批量渲染
        graph.startBatch("render");
        graph.fromJSON({ nodes, edges });
        graph.stopBatch("render");

        setGraphReady(true);

        setTimeout(() => {
          try {
            graph.zoomToFit({ padding: 30, maxScale: 1.5 });
            graph.centerContent();
          } catch (error) {
            console.error("调整视图时出错:", error);
          }
        }, 300);
      } catch (error) {
        console.error("渲染图形时出错:", error);
      } finally {
        setTimeout(() => {
          renderLockRef.current = false;
        }, 200);
      }
    },
    [
      registerNodes,
      calculateNodePositions,
      getPortsConfig,
      createSolidEdge,
      createDashedEdge,
      agentName,
      agentStatus,
      rounds,
      collaborationData,
      taskBoardData,
      sideAgentsData,
    ],
  );

  // ==================== 生命周期 ====================

  // 初始渲染
  useEffect(() => {
    mountRef.current = true;

    const timer = setTimeout(() => {
      if (mountRef.current && containerRef.current) {
        renderGraph(isSideNodesVisible, true);
      }
    }, 300);

    return () => {
      clearTimeout(timer);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // SSE 增量更新 — 200ms 防抖重建整图（轮次数量可能变化）
  useEffect(() => {
    if (!graphReady || !mountRef.current || !graphRef.current) return;

    if (dataUpdateTimeoutRef.current) {
      clearTimeout(dataUpdateTimeoutRef.current);
    }

    dataUpdateTimeoutRef.current = setTimeout(() => {
      renderGraph(isSideNodesVisible, false);
    }, 200);

    return () => {
      if (dataUpdateTimeoutRef.current) {
        clearTimeout(dataUpdateTimeoutRef.current);
      }
    };
  }, [graphReady, rounds, collaborationData, taskBoardData, agentName, agentStatus, isSideNodesVisible, renderGraph]);

  // 展开/收起侧边节点 — 重建图形
  useEffect(() => {
    if (!graphReady || !mountRef.current || !graphRef.current) return;

    if (resizeTimeoutRef.current) {
      clearTimeout(resizeTimeoutRef.current);
    }

    resizeTimeoutRef.current = setTimeout(() => {
      if (mountRef.current && graphRef.current) {
        renderGraph(isSideNodesVisible, false);
      }
    }, 300);

    return () => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
    };
  }, [isSideNodesVisible, nodeSizes, graphReady, renderGraph]);

  // 响应窗口大小变化
  useEffect(() => {
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;

    const handleResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (mountRef.current && graphRef.current && graphReady) {
          renderGraph(isSideNodesVisible, false);
        }
      }, 400);
    };

    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      if (resizeTimer) clearTimeout(resizeTimer);
    };
  }, [isSideNodesVisible, graphReady, renderGraph]);

  // 清理
  useEffect(() => {
    return () => {
      mountRef.current = false;

      [resizeTimeoutRef, sizeUpdateTimeoutRef, sideNodesTimeoutRef, dataUpdateTimeoutRef].forEach(
        (ref) => {
          if (ref.current) clearTimeout(ref.current);
        },
      );

      if (graphRef.current) {
        try {
          graphRef.current.dispose();
          graphRef.current = null;
        } catch (error) {
          console.warn("卸载时清理图形出错:", error);
        }
      }
    };
  }, []);

  return <div ref={containerRef} className={styles.agentWorkTreeContainer} />;
};

export default AgentWorkTree;
