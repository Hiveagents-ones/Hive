import {
  useEffect,
  useRef,
  useCallback,
  useState,
  useMemo,
  type ReactNode,
} from "react";
import { Graph, Node, type NodeMetadata, type EdgeMetadata } from "@antv/x6";
import { register } from "@antv/x6-react-shape";
import "@antv/x6-react-shape";
import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import styles from "./AgentWorkTree.module.css";
import type {
  AgentWorkTreeProps,
  AgentNodeData,
  ThinkNodeData,
  ToolNodeData,
  PaginationNodeData,
  CollaborationNodeData,
  TaskBoardNodeData,
  WorkRound,
} from "@/type/work";
import {
  formatAgentMessage,
  getEventTypeLabel,
  getTaskStatusColor,
  createAgentMatcher,
  groupEventsIntoRounds,
} from "../utils/_agentEventUtils";
import { useAgentTimeline, ROUNDS_PER_PAGE } from "@/hooks/useAgentTimeline";

// ========== 节点组件定义 ==========

/**
 * Base component that measures actual DOM size of X6 React shape nodes,
 * and re-measures whenever the data-driven content changes length.
 */
const BaseNodeComponent = ({
  node,
  children,
}: {
  node: Node;
  children: ReactNode;
}) => {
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
const AgentNode = ({ node }: { node: Node }) => {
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
const ThinkNode = ({ node }: { node: Node }) => {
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
            items.map((item, idx) => {
              const msg = formatAgentMessage(item.message, item.eventType);
              const hasMarkdown =
                msg &&
                (msg.includes("|") ||
                  msg.includes("#") ||
                  msg.includes("**") ||
                  msg.includes("- ") ||
                  msg.includes("```"));
              return (
                <div className={styles.nodeItem} key={idx}>
                  <div className={styles.nodeItemDot} />
                  <div className={styles.nodeItemContent}>
                    <strong>[{getEventTypeLabel(item.eventType)}]</strong>
                    {item.timestamp && (
                      <span className={styles.nodeItemTimestamp}>
                        {new Date(item.timestamp).toLocaleTimeString()}
                      </span>
                    )}
                    {hasMarkdown ? (
                      <div className={styles.thinkMarkdown}>
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>
                          {msg}
                        </ReactMarkdown>
                      </div>
                    ) : (
                      <span> {msg}</span>
                    )}
                  </div>
                </div>
              );
            })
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

// ----- ToolNode (蓝) — 支持折叠/展开 -----
const ToolNode = ({ node }: { node: Node }) => {
  const data: ToolNodeData = node?.getData?.() || node?.data || {};
  const {
    items = [],
    artifacts = [],
    isSide,
    collapsed = false,
    itemCount,
  } = data;

  if (collapsed) {
    return (
      <BaseNodeComponent node={node}>
        <div
          className={`${styles.operationHistoryContainer} ${styles.collapsedTool} ${isSide ? styles.sideNode : ""}`}
        >
          <div className={styles.operationHistoryTitle}>
            操作历史{" "}
            <span className={styles.toolCount}>
              ({itemCount || items.length} 条)
            </span>
          </div>
          <div className={styles.collapsedHint}>点击展开查看详情</div>
        </div>
      </BaseNodeComponent>
    );
  }

  return (
    <BaseNodeComponent node={node}>
      <div
        className={`${styles.operationHistoryContainer} ${isSide ? styles.sideNode : ""}`}
        style={{ height: "100%" }}
      >
        <div className={styles.operationHistoryTitle}>操作历史</div>
        <div className={`${styles.nodeList} ${styles.operationHistoryBorder}`}>
          {items.length > 0 ? (
            items.map((item, idx) => (
              <div className={styles.nodeItem} key={idx}>
                <div className={styles.nodeItemDot} />
                <div className={styles.nodeItemContent}>
                  <strong>[{item.toolName}]</strong>{" "}
                  {item.description ||
                    (item.subtype === "tool_result" ? "返回结果" : "调用")}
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

const CollaborationNode = ({ node }: { node: Node }) => {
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
const TaskBoardNode = ({ node }: { node: Node }) => {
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

// ----- PaginationNode (灰) -----
const PaginationNode = ({ node }: { node: Node }) => {
  const data: PaginationNodeData = node?.getData?.() || node?.data || {};
  const { position, currentPage, totalPages, totalRounds, isLoading } = data;

  return (
    <BaseNodeComponent node={node}>
      <div className={styles.paginationContainer}>
        {isLoading ? (
          <span className={styles.paginationText}>加载中...</span>
        ) : position === "top" ? (
          <>
            <button className={styles.paginationBtn} data-action="prev">
              ▲ 展示上 {ROUNDS_PER_PAGE} 条
            </button>
            <button className={styles.paginationBtn} data-action="first">
              ⏫ 回到首条
            </button>
            <span className={styles.paginationInfo}>
              第 {currentPage + 1}/{totalPages} 页 · 共 {totalRounds} 轮
            </span>
          </>
        ) : (
          <>
            <button className={styles.paginationBtn} data-action="next">
              ▼ 展示下 {ROUNDS_PER_PAGE} 条
            </button>
            <button className={styles.paginationBtn} data-action="latest">
              ⏬ 跳到最新
            </button>
            <span className={styles.paginationInfo}>
              第 {currentPage + 1}/{totalPages} 页 · 共 {totalRounds} 轮
            </span>
          </>
        )}
      </div>
    </BaseNodeComponent>
  );
};

// ========== 侧边 Agent 数据类型 ==========
interface SideAgentData {
  name: string;
  avatar?: string;
  rounds: WorkRound[];
}

// ========== 主要组件 ==========
const AgentWorkTree: React.FC<AgentWorkTreeProps> = ({
  projectId,
  agentName = "",
  agentNo,
  agentEvents = [],
  toolEvents = [],
  taskBoardEvents = [],
  artifacts: _artifacts = [],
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

  // ToolNode 折叠状态：展开的节点 ID 集合
  const [expandedToolRounds, setExpandedToolRounds] = useState<Set<string>>(
    new Set(),
  );

  //   const [isGraphReady, setIsGraphReady] = useState(false);
  // const centerAttemptRef = useRef(0);

  // ==================== 数据处理 ====================

  // 来源: hooks/useAgentTimeline.ts — 按 Agent 分页加载 timeline 事件
  const {
    pageRounds,
    totalRounds,
    currentPage,
    totalPages,
    isLoading: isPaginationLoading,
    goNextPage,
    goPrevPage,
    goFirst,
    goLatest,
  } = useAgentTimeline(projectId, agentName, agentNo, agentEvents, toolEvents);

  // 分页方法引用（供 node:click 事件访问）
  const paginationRef = useRef({ goNextPage, goPrevPage, goFirst, goLatest });
  useEffect(() => {
    paginationRef.current = { goNextPage, goPrevPage, goFirst, goLatest };
  }, [goNextPage, goPrevPage, goFirst, goLatest]);

  const matcher = useMemo(
    () => createAgentMatcher(agentName, agentNo),
    [agentName, agentNo],
  );

  // AgentNode 状态
  const agentStatus = useMemo(() => {
    const events = Array.isArray(agentEvents) ? agentEvents : [];
    const matched = events.filter((e) => matcher(e.agentName));

    // 取最新的 started/completed/error 事件
    for (let i = matched.length - 1; i >= 0; i--) {
      const et = matched[i].eventType;
      if (et === "agent_started") return "working" as const;
      if (et === "agent_completed") return "completed" as const;
      if (et === "agent_error") return "error" as const;
    }
    return "idle" as const;
  }, [agentEvents, matcher]);

  // 协作者列表（在事件中出现过的其他 Agent）
  const collabCollaborators = useMemo(() => {
    const allEvts = [
      ...(Array.isArray(agentEvents) ? agentEvents : []),
      ...(Array.isArray(toolEvents) ? toolEvents : []),
    ];
    return teamMembers
      .filter((m) => m.name !== agentName && m.agentNo !== agentNo)
      .filter((m) => {
        const mMatcher = createAgentMatcher(m.name, m.agentNo);
        return allEvts.some((e) => mMatcher(e.agentName));
      })
      .map((m) => ({ agentName: m.name, avatar: m.avatar }));
  }, [teamMembers, agentName, agentNo, agentEvents, toolEvents]);

  // 将协作事件按时间戳分配到各轮次之后（使用当前页的 pageRounds）
  // key -1 = 所有轮次之前, key i = 第 i 轮之后
  const collabByRound = useMemo<Record<number, CollaborationNodeData>>(() => {
    const agentMatcher = createAgentMatcher(agentName, agentNo);
    const relevantMessages = (collaborationEvents || [])
      .filter(
        (e) =>
          agentMatcher(e.senderAgentId) ||
          agentMatcher(e.targetAgentId || "") ||
          !e.targetAgentId,
      )
      .sort((a, b) => (a.timestamp || "").localeCompare(b.timestamp || ""));

    if (relevantMessages.length === 0) return {};

    const result: Record<number, CollaborationNodeData> = {};
    let msgIdx = 0;

    // 分配到轮次之前 (key = -1)
    if (pageRounds.length > 0) {
      const firstRoundStart = (() => {
        const r = pageRounds[0];
        const t = r.thinkItems[0]?.timestamp || r.toolItems[0]?.timestamp || "";
        return t;
      })();
      const before: typeof relevantMessages = [];
      while (
        msgIdx < relevantMessages.length &&
        firstRoundStart &&
        (relevantMessages[msgIdx].timestamp || "") < firstRoundStart
      ) {
        before.push(relevantMessages[msgIdx]);
        msgIdx++;
      }
      if (before.length > 0) {
        result[-1] = { collaborators: collabCollaborators, messages: before };
      }
    }

    // 分配到每轮之后
    for (let i = 0; i < pageRounds.length; i++) {
      const nextStart =
        i + 1 < pageRounds.length
          ? pageRounds[i + 1].thinkItems[0]?.timestamp ||
            pageRounds[i + 1].toolItems[0]?.timestamp ||
            ""
          : "\uffff";
      const after: typeof relevantMessages = [];
      while (
        msgIdx < relevantMessages.length &&
        (relevantMessages[msgIdx].timestamp || "") <= nextStart
      ) {
        after.push(relevantMessages[msgIdx]);
        msgIdx++;
      }
      if (after.length > 0) {
        result[i] = { collaborators: collabCollaborators, messages: after };
      }
    }

    // 没有轮次时，全部放到 key -1
    if (pageRounds.length === 0 && relevantMessages.length > 0) {
      result[-1] = {
        collaborators: collabCollaborators,
        messages: relevantMessages,
      };
    }

    return result;
  }, [
    collaborationEvents,
    pageRounds,
    agentName,
    agentNo,
    collabCollaborators,
  ]);

  // TaskBoardNode 数据
  const taskBoardData = useMemo<TaskBoardNodeData>(() => {
    const events = Array.isArray(taskBoardEvents) ? taskBoardEvents : [];
    const relevant = events.find((e) => matcher(e.agentName));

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
        };
      });
  }, [teamMembers, agentName, agentNo, agentEvents, toolEvents]);

  // ==================== 图形配置 ====================

  const DEFAULT_NODE_SIZES = useMemo(
    () => ({
      AgentNode: { width: 180, height: 44 },
      ThinkNode: { width: 300, height: 300 },
      ToolNode: { width: 300, height: 109 },
      CollapsedToolNode: { width: 300, height: 60 },
      PaginationNode: { width: 300, height: 80 },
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
      if (
        (window as unknown as Record<string, boolean>)
          .__X6_NODES_REGISTERED_V3__
      )
        return;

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
        "pagination-node": {
          component: PaginationNode,
          ...DEFAULT_NODE_SIZES.PaginationNode,
        },
        "collaboration-node": {
          component: CollaborationNode,
          ...DEFAULT_NODE_SIZES.CollaborationNode,
        },
        "task-board-node": {
          component: TaskBoardNode,
          ...DEFAULT_NODE_SIZES.TaskBoardNode,
        },
      }).forEach(([shape, config]) => {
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

      (
        window as unknown as Record<string, boolean>
      ).__X6_NODES_REGISTERED_V3__ = true;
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

  // 计算节点位置 — 动态 N 轮次（使用 pageRounds）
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

      // Top PaginationNode（当 totalPages > 1 时）
      if (totalPages > 1) {
        const pagTopId = "main-pagination-top";
        const pagTopSize = getNodeSize(pagTopId, "PaginationNode");
        sizes[pagTopId] = pagTopSize;
        positions[pagTopId] = {
          x: centerX - pagTopSize.width / 2,
          y: currentY,
        };
        currentY += pagTopSize.height + VERTICAL_SPACING;
      }

      // 轮次前的协作事件
      if (collabByRound[-1]) {
        const collabId = "main-collab-pre";
        const collabSize = getNodeSize(collabId, "CollaborationNode");
        sizes[collabId] = collabSize;
        positions[collabId] = {
          x: centerX - collabSize.width / 2,
          y: currentY,
        };
        currentY += collabSize.height + VERTICAL_SPACING;
      }

      // N 轮 Think→Tool，每轮之后可能有 CollaborationNode
      pageRounds.forEach((round, i) => {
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
          // 折叠态使用较小尺寸
          const isCollapsed = !expandedToolRounds.has(toolId);
          const toolSize = getNodeSize(
            toolId,
            isCollapsed ? "CollapsedToolNode" : "ToolNode",
          );
          sizes[toolId] = toolSize;
          positions[toolId] = {
            x: centerX - toolSize.width / 2,
            y: currentY,
          };
          currentY += toolSize.height + VERTICAL_SPACING;
        }
        // 该轮之后的协作事件
        if (collabByRound[i]) {
          const collabId = `main-collab-${i}`;
          const collabSize = getNodeSize(collabId, "CollaborationNode");
          sizes[collabId] = collabSize;
          positions[collabId] = {
            x: centerX - collabSize.width / 2,
            y: currentY,
          };
          currentY += collabSize.height + VERTICAL_SPACING;
        }
      });

      // Bottom PaginationNode（当 totalPages > 1 时）
      if (totalPages > 1) {
        const pagBotId = "main-pagination-bottom";
        const pagBotSize = getNodeSize(pagBotId, "PaginationNode");
        sizes[pagBotId] = pagBotSize;
        positions[pagBotId] = {
          x: centerX - pagBotSize.width / 2,
          y: currentY,
        };
        currentY += pagBotSize.height + VERTICAL_SPACING;
      }

      // TaskBoardNode — AgentNode 右侧独立分支
      const tbSize = getNodeSize("main-taskboard", "TaskBoardNode");
      sizes["main-taskboard"] = tbSize;
      positions["main-taskboard"] = {
        x: positions["main-agent"].x + agentSize.width + HORIZONTAL_SPACING,
        y: positions["main-agent"].y,
      };

      // 侧边 Agent 节点 — 从第一个 CollaborationNode 向下展开
      const firstCollabId = collabByRound[-1]
        ? "main-collab-pre"
        : Object.keys(collabByRound).length > 0
          ? `main-collab-${Math.min(
              ...Object.keys(collabByRound)
                .map(Number)
                .filter((k) => k >= 0),
            )}`
          : null;
      if (
        showSideNodes &&
        sideAgentsData.length > 0 &&
        firstCollabId &&
        positions[firstCollabId]
      ) {
        const collabX = positions[firstCollabId].x;
        const collabY = positions[firstCollabId].y;

        sideAgentsData.forEach((sideAgent, idx) => {
          if (idx > 1) return; // 最多 2 个侧边 Agent
          const prefix = idx === 0 ? "side-left" : "side-right";
          const offsetX =
            idx === 0
              ? collabX - 300 - HORIZONTAL_SPACING
              : collabX +
                (sizes[firstCollabId]?.width ?? 300) +
                HORIZONTAL_SPACING;

          // 侧边 AgentNode
          let sideY = collabY;
          const sAgentSize = getNodeSize(`${prefix}-agent`, "AgentNode");
          sizes[`${prefix}-agent`] = sAgentSize;
          positions[`${prefix}-agent`] = {
            x: offsetX + 150 - sAgentSize.width / 2,
            y: sideY,
          };
          sideY += sAgentSize.height + VERTICAL_SPACING;

          // 侧边轮次节点从 AgentNode 下方依次向下排列
          for (const round of sideAgent.rounds) {
            if (round.thinkItems.length > 0) {
              const thinkId = `${prefix}-think-${round.roundIndex}`;
              const sThinkSize = getNodeSize(thinkId, "ThinkNode");
              sizes[thinkId] = sThinkSize;
              positions[thinkId] = { x: offsetX, y: sideY };
              sideY += sThinkSize.height + VERTICAL_SPACING;
            }
            if (round.toolItems.length > 0) {
              const toolId = `${prefix}-tool-${round.roundIndex}`;
              const sToolSize = getNodeSize(toolId, "ToolNode");
              sizes[toolId] = sToolSize;
              positions[toolId] = { x: offsetX, y: sideY };
              sideY += sToolSize.height + VERTICAL_SPACING;
            }
          }
        });
      }

      return { positions, sizes };
    },
    [
      getNodeSize,
      VERTICAL_SPACING,
      HORIZONTAL_SPACING,
      pageRounds,
      totalPages,
      expandedToolRounds,
      sideAgentsData,
      collabByRound,
    ],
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
          targetMarker: {
            name: "block",
            width: 12,
            height: 8,
            fill: "#939698",
          },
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
      // 开始渲染时隐藏图形
      if (containerRef.current) {
        containerRef.current.style.opacity = "0";
      }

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
            mousewheel: { enabled: true, modifiers: ["ctrl", "meta"] },
            autoResize: true,
            embedding: false,
            scaling: { min: 0.7, max: 3 },
          });

          graphRef.current = graph;

          // 节点点击事件
          graph.on("node:click", ({ node, e }) => {
            const nodeId = node.id;

            // 分页按钮点击
            if (
              nodeId === "main-pagination-top" ||
              nodeId === "main-pagination-bottom"
            ) {
              const target = (e.target as HTMLElement).closest?.(
                "[data-action]",
              );
              const action = target?.getAttribute("data-action");
              if (action === "prev") paginationRef.current.goPrevPage();
              if (action === "next") paginationRef.current.goNextPage();
              if (action === "first") paginationRef.current.goFirst();
              if (action === "latest") paginationRef.current.goLatest();
              return;
            }

            // ToolNode 折叠/展开
            if (nodeId.startsWith("main-tool-")) {
              setExpandedToolRounds((prev) => {
                const next = new Set(prev);
                if (next.has(nodeId)) next.delete(nodeId);
                else next.add(nodeId);
                return next;
              });
              return;
            }

            // 协作节点展开/收起侧边 Agent
            if (nodeId.startsWith("main-collab")) {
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

        // 清空画布
        graph.clearCells();

        const { positions, sizes } = calculateNodePositions(showSideNodes);

        // ---- 构建节点 ----
        const nodes: NodeMetadata[] = [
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
        const edges: EdgeMetadata[] = [];

        // 主树动态 N 轮 Think→Tool→(Collab) 节点
        let prevNodeId = "main-agent";

        // Top PaginationNode
        if (totalPages > 1 && positions["main-pagination-top"]) {
          const pagTopId = "main-pagination-top";
          nodes.push({
            id: pagTopId,
            shape: "pagination-node",
            ...positions[pagTopId],
            ...sizes[pagTopId],
            ports: getPortsConfig(),
            data: {
              position: "top",
              currentPage,
              totalPages,
              totalRounds,
              isLoading: isPaginationLoading,
            } satisfies PaginationNodeData,
          });
          edges.push(
            createSolidEdge(
              prevNodeId,
              pagTopId,
              "bottom",
              "top",
              `edge-${prevNodeId}-${pagTopId}`,
            ),
          );
          prevNodeId = pagTopId;
        }

        // 轮次前的协作事件
        if (collabByRound[-1] && positions["main-collab-pre"]) {
          const collabId = "main-collab-pre";
          nodes.push({
            id: collabId,
            shape: "collaboration-node",
            ...positions[collabId],
            ...sizes[collabId],
            ports: getPortsConfig(),
            data: collabByRound[-1] satisfies CollaborationNodeData,
          });
          edges.push(
            createSolidEdge(
              prevNodeId,
              collabId,
              "bottom",
              "top",
              `edge-${prevNodeId}-${collabId}`,
            ),
          );
          prevNodeId = collabId;
        }

        pageRounds.forEach((round, i) => {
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
            const isCollapsed = !expandedToolRounds.has(toolId);
            nodes.push({
              id: toolId,
              shape: "tool-node",
              ...positions[toolId],
              ...sizes[toolId],
              ports: getPortsConfig(),
              data: {
                items: round.toolItems,
                artifacts: round.artifacts,
                collapsed: isCollapsed,
                itemCount: round.toolItems.length,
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
          // 该轮之后的协作事件
          if (collabByRound[i] && positions[`main-collab-${i}`]) {
            const collabId = `main-collab-${i}`;
            nodes.push({
              id: collabId,
              shape: "collaboration-node",
              ...positions[collabId],
              ...sizes[collabId],
              ports: getPortsConfig(),
              data: collabByRound[i] satisfies CollaborationNodeData,
            });
            edges.push(
              createSolidEdge(
                prevNodeId,
                collabId,
                "bottom",
                "top",
                `edge-${prevNodeId}-${collabId}`,
              ),
            );
            prevNodeId = collabId;
          }
        });

        // Bottom PaginationNode
        if (totalPages > 1 && positions["main-pagination-bottom"]) {
          const pagBotId = "main-pagination-bottom";
          nodes.push({
            id: pagBotId,
            shape: "pagination-node",
            ...positions[pagBotId],
            ...sizes[pagBotId],
            ports: getPortsConfig(),
            data: {
              position: "bottom",
              currentPage,
              totalPages,
              totalRounds,
              isLoading: isPaginationLoading,
            } satisfies PaginationNodeData,
          });
          edges.push(
            createSolidEdge(
              prevNodeId,
              pagBotId,
              "bottom",
              "top",
              `edge-${prevNodeId}-${pagBotId}`,
            ),
          );
          prevNodeId = pagBotId;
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
        const firstCollabNodeId = collabByRound[-1]
          ? "main-collab-pre"
          : Object.keys(collabByRound).length > 0
            ? `main-collab-${Math.min(
                ...Object.keys(collabByRound)
                  .map(Number)
                  .filter((k) => k >= 0),
              )}`
            : null;
        if (
          showSideNodes &&
          sideAgentsData.length > 0 &&
          firstCollabNodeId &&
          positions[firstCollabNodeId]
        ) {
          sideAgentsData.forEach((sideAgent, idx) => {
            if (idx > 1) return; // 最多 2 个侧边 Agent
            const prefix = idx === 0 ? "side-left" : "side-right";

            // 侧边 AgentNode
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

            // 虚线连接到主树的第一个 CollaborationNode
            edges.push(
              createDashedEdge(
                firstCollabNodeId,
                `${prefix}-agent`,
                idx === 0 ? "left" : "right",
                idx === 0 ? "right" : "left",
                `edge-collab-${prefix}-agent`,
              ),
            );

            // 侧边动态 N 轮 Think→Tool 节点（向下排列）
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
          });
        }

        // 批量渲染
        graph.startBatch("render");
        graph.fromJSON({ nodes, edges });
        graph.stopBatch("render");

        setGraphReady(true);

        // 多次尝试确保居中
        let attemptCount = 0;
        const maxAttempts = 10;

        const tryCenter = () => {
          if (!graphRef.current || !mountRef.current) return;

          setTimeout(
            () => {
              if (!graphRef.current || !mountRef.current) return;

              try {
                const nodes = graphRef.current.getNodes();
                if (nodes.length === 0) return;

                // 检查节点位置
                const firstNode = nodes[0];
                const pos = firstNode.getPosition();
                const container = containerRef.current;

                if (container) {
                  // const containerRect = container.getBoundingClientRect();

                  // 如果节点还在左上角（位置接近0），重新居中
                  if (pos.x < 50 && pos.y < 50 && attemptCount < maxAttempts) {
                    graphRef.current.centerContent();
                    graphRef.current.zoomToFit({
                      padding: 30,
                      maxScale: 1.2,
                    });
                    attemptCount++;
                    tryCenter(); // 继续尝试
                  } else {
                    // 已经居中，显示图形
                    if (containerRef.current) {
                      containerRef.current.style.opacity = "1";
                      containerRef.current.style.transition =
                        "opacity 0.5s ease";
                    }

                    // 最后一次居中
                    graphRef.current.centerContent();
                    graphRef.current.zoomToFit({
                      padding: 30,
                      maxScale: 1.2,
                    });
                  }
                }
              } catch (error) {
                console.error("居中检查失败:", error);
                // 出错时也显示图形
                if (containerRef.current) {
                  containerRef.current.style.opacity = "1";
                }
              }
            },
            100 * (attemptCount + 1),
          ); // 递增延迟
        };

        // 开始尝试居中
        setTimeout(() => tryCenter(), 300);
      } catch (error) {
        console.error("渲染图形时出错:", error);
        // 出错时也要显示容器
        if (containerRef.current) {
          containerRef.current.style.opacity = "1";
        }
      } finally {
        // setTimeout(() => {
        //   renderLockRef.current = false;
        // }, 200);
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
      pageRounds,
      currentPage,
      totalPages,
      totalRounds,
      isPaginationLoading,
      expandedToolRounds,
      collabByRound,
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
  }, [
    graphReady,
    pageRounds,
    currentPage,
    expandedToolRounds,
    collabByRound,
    taskBoardData,
    agentName,
    agentStatus,
    isSideNodesVisible,
    renderGraph,
  ]);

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

      [
        resizeTimeoutRef,
        sizeUpdateTimeoutRef,
        sideNodesTimeoutRef,
        dataUpdateTimeoutRef,
      ].forEach((ref) => {
        if (ref.current) clearTimeout(ref.current);
      });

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
