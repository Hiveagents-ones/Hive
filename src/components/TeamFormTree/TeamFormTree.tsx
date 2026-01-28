import React, { useCallback, useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Layout,
  Typography,
  Card,
  Avatar,
  Button,
  message as antMessage,
} from "antd";
import { CloseOutlined } from "@ant-design/icons";
import {
  ReactFlow,
  Controls,
  useNodesState,
  useEdgesState,
  addEdge,
  ReactFlowProvider,
  Handle,
  Position,
  useReactFlow,
  MarkerType,
  ConnectionLineType,
} from "@xyflow/react";
import type {
  Edge,
  NodeTypes,
  NodeProps,
  Node,
  ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "antd/dist/reset.css";
import "./TeamFormTree.css";
import SineEdge from "./SineEdge";
import getNodeStyle from "./getNodeStyle";
import { UserOutlined } from "@ant-design/icons";
import { ShineBorder } from "@/components/ShineBorder/ShineBorder";
import { SunLoading } from "@/components/SunLoading";
import {
  TextNode,
  // BusinessNode,
  generateInitialNodes,
  generateInitialEdges,
  generateRoleNodeGroup,
  type StreamingLayoutConfig,
} from "./FlowData";
import type { CustomFlowNode, Requirement } from "./FlowData";
import { projectApi, executionApi, agentApi } from "@/api";
import type {
  RoleSuggestion,
  TeamBuildingSSEEvent,
  MetasoAgentSpec,
  LibraryAgent,
} from "@/api";
import treeIcon from "../../assets/treeIcon.png";
import "@xyflow/react/dist/base.css";
import "@xyflow/react/dist/style.css";
import BottomToolbar, {
  ModelSwitch,
} from "./components/BottomToolbar/BottomToolbar";
import type {
  ToolType,
  ToolModelType,
  BottomToolbarRef,
} from "./components/BottomToolbar/BottomToolbar";
import logoImg from "@/assets/logo.svg";
const { Title, Text } = Typography;
// 定义节点数据类型
// 节点数据类型
interface CustomNodeData {
  label: string;
  deliveryStandard?: string[];
  [key: string]: unknown;
  __domRect?: DOMRect;
}
// 给泛型 T 加上 extends Record<string, unknown> 约束
export interface NodeWithDomRect<
  T extends Record<string, unknown> = any,
> extends Node<T> {
  __domRect?: DOMRect;
}

export interface TeamFormTreeProps {}

export interface CustomNodeProps extends NodeProps {
  isEditMode?: boolean;
  onBrowseModeClick?: (e?: React.MouseEvent) => void;
}

// 右侧气泡组件
const DeliveryTooltip: React.FC<{
  activeNode: NodeWithDomRect<CustomNodeData> & { __domRect?: DOMRect };
  onClose: () => void;
}> = ({ activeNode, onClose }) => {
  const [tooltipPosition, setTooltipPosition] = useState({ top: 0, left: 0 });

  useEffect(() => {
    if (activeNode?.__domRect) {
      const rect = activeNode.__domRect;
      // 计算气泡位置：节点右侧20px，垂直居中（适配不同高度的节点）
      setTooltipPosition({
        // 垂直居中：节点顶部 + 节点高度/2 - 气泡高度/2
        top: rect.top + rect.height / 2 - 80, // 80是气泡框高度的一半（可根据实际调整）
        left: rect.right + 20, // 节点右侧20px
      });
    }
  }, [activeNode]);

  // 点击气泡框外部关闭（可选增强）
  // useEffect(() => {
  //   const handleClickOutside = (e: MouseEvent) => {
  //     const tooltip = document.getElementById("delivery-tooltip");
  //     if (tooltip && !tooltip.contains(e.target as Node<CustomNodeData>)) {
  //       onClose();
  //     }
  //   };
  //   document.addEventListener("mousedown", handleClickOutside);
  //   return () => document.removeEventListener("mousedown", handleClickOutside);
  // }, [onClose]);

  return createPortal(
    <div
      id="delivery-tooltip"
      style={{
        position: "fixed", // 使用fixed定位，基于视口
        top: `${tooltipPosition.top}px`,
        left: `${tooltipPosition.left}px`,
        width: "29.8rem",
        height: "10.3rem",
        padding: "16px 20px",
        backgroundColor: "#fff",
        borderRadius: 8,
        boxShadow: "0 2px 12px rgba(0,0,0,0.1)",
        zIndex: 9999, // 确保在最上层
        pointerEvents: "auto", // 允许交互
      }}
    >
      <div style={{ marginBottom: 12, fontWeight: 500, color: "#0f766e" }}>
        交付标准：
      </div>
      <ul style={{ paddingLeft: 20, margin: 0, color: "#0f766e" }}>
        {activeNode.data ? (
          <>
            {" "}
            <li style={{ marginBottom: 8 }}>{activeNode.data.label}</li>
            <li style={{ marginBottom: 8 }}>{activeNode.data.label}</li>
          </>
        ) : (
          <li>暂无交付标准</li>
        )}
      </ul>
      <Button
        size="small"
        type="text"
        onClick={onClose}
        style={{
          position: "absolute",
          color: "#0f766e",
          top: 4,
          right: 10,
          padding: 0,
        }}
      >
        ×
      </Button>
    </div>,
    document.body, // 挂载到body，避免被React Flow容器裁剪
  );
};

export function TeamForm({}: TeamFormTreeProps) {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    messages = [],
    requirements = [],
    conversationId,
  } = (location.state || {}) as {
    messages?: any[];
    requirements?: Requirement[];
    conversationId?: number | null;
  };

  // API 状态
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingPhase, setLoadingPhase] = useState<string>("初始化...");
  const [error, setError] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [roleSuggestions, setRoleSuggestions] = useState<RoleSuggestion[]>([]);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const flowRef = useRef<HTMLDivElement>(null);
  // 流式加载状态
  const [totalRoles, setTotalRoles] = useState<number>(0);
  const [matchedRoles, setMatchedRoles] = useState<number>(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const layoutConfigRef = useRef<StreamingLayoutConfig | null>(null);
  const totalRolesRef = useRef<number>(0); // 用 ref 保存最新值，避免闭包问题

  // ReactFlow 实例（用于自动 fitView）
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const reactFlowInstance = useRef<ReactFlowInstance<any, any> | null>(null);
  const fitViewTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // 拖拽状态
  const [draggingNode, setDraggingNode] = useState<CustomFlowNode | null>(null);
  const dragTargetRef = useRef<string>(null);
  const [targetNode, setTargetNode] = useState<CustomFlowNode | null>(null);

  // React Flow 状态管理（初始化为空，API 成功后填充）
  const [nodes, setNodeList, onNodesChange] = useNodesState<CustomFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const onConnect = useCallback(
    (params: any) => setEdges((eds) => addEdge(params, eds)),
    [setEdges],
  );

  const [isSunLoding, setIsSunLoding] = useState<boolean>(true);

  // 存储初始节点和边的状态（用于重置）
  const [initialNodes, setInitialNodes] = useState<CustomFlowNode[]>([]);
  const [initialEdges, setInitialEdges] = useState<Edge[]>([]);

  const [zoomPercentage, setZoomPercentage] = useState<number>(50); // 当前缩放百分比
  //操作说明显示状态
  const [showInstruction, setShowInstruction] = useState<boolean>(false);

  // 高亮相关节点的悬浮状态
  const [highlightedNodeId, setHighlightedNodeId] = useState<string | null>(
    null,
  );
  const [activeNode, setActiveNode] =
    useState<NodeWithDomRect<CustomNodeData> | null>(null);
  const hoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const unhoverTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isEditMode, setIsEditMode] = useState<boolean>(true);

  const [isMaskVisible, setIsMaskVisible] = useState<boolean>(false);
  const [modelSwitchPosition, setModelSwitchPosition] = useState<{
    top: number;
    left: number;
    width: number;
    height: number;
  } | null>(null);
  const bottomToolbarRef = useRef<BottomToolbarRef>(null);
  const floatingModelSwitchRef = useRef<HTMLDivElement>(null);
  const [showFloatingModelSwitch, setShowFloatingModelSwitch] =
    useState<boolean>(false);
  //点击计数
  const [browseClickCount, setBrowseClickCount] = useState<number>(0);
  const clickTimerRef = useRef<NodeJS.Timeout | null>(null);

  // 监听节点点击事件
  useEffect(() => {
    const handleNodeClick = (e: CustomEvent) => {
      // 在浏览模式下，使用计数逻辑
      if (!isEditMode) {
        handleBrowseModeClick();
        return;
      }
      const { id, rect } = e.detail;
      const node = nodes.find((n) => n.id === id);
      if (!node) {
        return;
      }
      const safeNodeData: CustomNodeData = {
        label: (node.data as Record<string, unknown>).label as string,
        ...node.data,
      };
      setActiveNode({
        ...node,
        __domRect: rect,
        data: safeNodeData,
      } as NodeWithDomRect<CustomNodeData>);
    };
    window.addEventListener("node-click", handleNodeClick as EventListener);
    return () =>
      window.removeEventListener(
        "node-click",
        handleNodeClick as EventListener,
      );
  }, [nodes]); // 依赖 nodes 确保拿到最新数据

  // 处理 SSE 事件
  const handleSSEEvent = useCallback(
    (event: TeamBuildingSSEEvent) => {
      const config = layoutConfigRef.current;
      if (!config || !requirements) return;

      switch (event.type) {
        case "planning_start":
          setLoadingPhase("AI 正在分析需求并规划团队结构...");
          break;

        case "role_start":
          setLoadingPhase(`正在生成第 ${event.data.index + 1} 个岗位...`);
          break;

        case "role_end":
          if (event.data.role) {
            setLoadingPhase(`岗位 "${event.data.role.role}" 规划完成`);
          }
          break;

        case "matching_start":
          totalRolesRef.current = event.data.totalRoles; // 同步更新 ref
          setTotalRoles(event.data.totalRoles);
          setLoadingPhase(
            `开始匹配 Agent（共 ${event.data.totalRoles} 个岗位）...`,
          );
          break;

        case "agent_matched": {
          const {
            index,
            role,
            metasoAgent,
            libraryAgent,
            defaultIsMetaso,
            parentRequirementIndices,
          } = event.data;
          // 转换 snake_case 到 camelCase
          const metasoSpec: MetasoAgentSpec = {
            agentId: metasoAgent.agent_id,
            name: metasoAgent.name,
            description: metasoAgent.description,
            skills: metasoAgent.skills,
            domains: metasoAgent.domains,
            tags: metasoAgent.tags,
            parentDomain: metasoAgent.parent_domain,
            systemPrompt: metasoAgent.system_prompt,
            estimatedScore: metasoAgent.estimated_score,
            assignedRequirements: metasoAgent.assigned_requirements,
            priority: metasoAgent.priority,
            searchQuery: metasoAgent.search_query,
          };

          const libAgent: LibraryAgent | null = libraryAgent
            ? {
                agentId: libraryAgent.agent_id,
                name: libraryAgent.name,
                avatar: libraryAgent.avatar,
                duty: libraryAgent.duty,
                detail: libraryAgent.detail,
                costPerMin: libraryAgent.cost_per_min,
                score: libraryAgent.score,
              }
            : null;

          // 生成角色节点组（使用 ref 获取最新的 totalRoles）
          const { nodes: roleNodes, edges: roleEdges } = generateRoleNodeGroup(
            config,
            index,
            totalRolesRef.current,
            role,
            metasoSpec,
            libAgent,
            defaultIsMetaso,
            requirements,
            parentRequirementIndices,
            {
              isEditMode,
              onBrowseModeClick: handleBrowseModeClick,
            }
          );
          // 增量添加节点和边
          setNodeList((prev) => {
            // 过滤掉可能已存在的同 ID 节点（替换占位节点）
            const existingIds = new Set(roleNodes.map((n) => n.id));
            const filtered = prev.filter((n) => !existingIds.has(n.id));
            const newNodes = [...filtered, ...roleNodes];

            // 更新初始状态（包含所有已加载的节点）
            setInitialNodes(newNodes);
            return newNodes;
          });

          setEdges((prev) => {
            const existingIds = new Set(roleEdges.map((e) => e.id));
            const filtered = prev.filter((e) => !existingIds.has(e.id));
            const newEdges = [...filtered, ...roleEdges];

            // 更新初始状态
            setInitialEdges(newEdges);
            return newEdges;
          });

          setMatchedRoles((prev) => prev + 1);
          setLoadingPhase(`已匹配 ${index + 1}/${totalRoles}：${role}`);
          break;
        }

        case "done": {
          // 流式加载完成
          const suggestions: RoleSuggestion[] = event.data.suggestions.map(
            (s) => ({
              role: s.role,
              metasoAgent: {
                agentId: s.metaso_agent.agent_id,
                name: s.metaso_agent.name,
                description: s.metaso_agent.description,
                skills: s.metaso_agent.skills,
                domains: s.metaso_agent.domains,
                tags: s.metaso_agent.tags,
                parentDomain: s.metaso_agent.parent_domain,
                systemPrompt: s.metaso_agent.system_prompt,
                estimatedScore: s.metaso_agent.estimated_score,
                assignedRequirements: s.metaso_agent.assigned_requirements,
                priority: s.metaso_agent.priority,
                searchQuery: s.metaso_agent.search_query,
              },
              libraryAgent: s.library_agent
                ? {
                    agentId: s.library_agent.agent_id,
                    name: s.library_agent.name,
                    avatar: s.library_agent.avatar,
                    duty: s.library_agent.duty,
                    detail: s.library_agent.detail,
                    costPerMin: s.library_agent.cost_per_min,
                    score: s.library_agent.score,
                  }
                : null,
              defaultIsMetaso: s.default_is_metaso,
              defaultAgentId: s.default_agent_id,
            }),
          );

          setRoleSuggestions(suggestions);
          setLoading(false);
          setLoadingPhase("团队组建完成！");

          // 专属智能体 loading 效果
          setTimeout(() => {
            setIsSunLoding(false);
          }, 2000);
          break;
        }

        case "error":
          setError(event.data.error);
          setLoading(false);
          break;
      }
    },
    [requirements, totalRoles, setNodeList, setEdges],
  );

  // 加载 API 数据（流式版本）
  const fetchData = useCallback(async () => {
    if (!requirements || requirements.length === 0) {
      setError("未获取到需求数据，请返回首页重新输入需求");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setLoadingPhase("正在创建项目...");

      // 1. 创建项目
      const project = await projectApi.createProject({
        name: `项目 ${Date.now()}`,
        description: requirements.map((r) => r.content).join("\n"),
        phase: "team_building",
      });
      setProjectId(project.id);

      // 2. 初始化布局配置
      const config: StreamingLayoutConfig = {
        flowId: "flow1",
        baseX: 600,
        baseY: 100,
        roleSpacing: 450,
        reqSpacing: 200,
      };
      layoutConfigRef.current = config;

      // 3. 生成初始节点（根节点 + 需求节点）
      const initialNodes = generateInitialNodes(config, requirements);

      const initialEdges = generateInitialEdges(config, requirements);

      // 保存初始状态
      setInitialNodes(initialNodes);
      setInitialEdges(initialEdges);

      setNodeList(initialNodes);
      setEdges(initialEdges);

      setLoadingPhase("正在连接 AI 服务...");

      // 4. 启动 SSE 流式加载
      // 只传递"需求"类型的项，与 generateInitialNodes 中的过滤保持一致
      // 确保后端返回的 parentRequirementIndices 与前端节点 ID 索引对齐
      const reqItems = requirements.filter(
        (r) => (r.type || "需求") === "需求",
      );
      const controller = projectApi.suggestAgentsStream(
        project.id,
        {
          requirements: reqItems.map((req) => ({
            id: String(req.id),
            content: req.content,
          })),
        },
        handleSSEEvent,
        (error) => {
          setError(error.message || "流式加载失败，请重试");
          setLoading(false);
        },
      );

      abortControllerRef.current = controller;
    } catch (err: any) {
      setError(err?.message || "加载失败，请重试");
      setLoading(false);
    }
  }, [requirements, setNodeList, setEdges, handleSSEEvent]);

  // 启动项目执行
  const handleStartProject = useCallback(async () => {
    if (isStarting || !projectId) return;

    setIsStarting(true);
    try {
      // 1. 先创建 TeamMember（基于 roleSuggestions）
      console.log("正在创建团队成员...", roleSuggestions.length, "个角色");
      for (const suggestion of roleSuggestions) {
        let agentId: number;

        if (suggestion.defaultIsMetaso) {
          // 创建 Metaso Agent
          console.log("创建 Metaso Agent:", suggestion.metasoAgent.name);
          const newAgent = await agentApi.createMetasoAgent({
            spec: suggestion.metasoAgent,
            projectId: projectId,
          });
          agentId = newAgent.id;
        } else if (suggestion.libraryAgent) {
          // 使用库中的 Agent
          agentId = suggestion.libraryAgent.agentId;
        } else {
          // 没有可用的 agent，跳过
          console.warn("跳过无可用 agent 的角色:", suggestion.role);
          continue;
        }

        // 创建 TeamMember
        await projectApi.addTeamMember(projectId, {
          agentId: agentId,
          role: suggestion.role,
        });
        console.log("已添加团队成员:", suggestion.role);
      }

      // 2. 更新项目阶段为工作阶段
      await projectApi.updateProject(projectId, {
        phase: "working",
        mainConversation: conversationId || undefined,
      });

      // 3. 构建需求文本
      const requirementText = requirements.map((r) => r.content).join("\n");

      // 4. 启动执行任务
      const executionResult = await executionApi.startExecution(projectId, {
        requirement: requirementText,
        maxRounds: 3,
        parallel: true,
        prMode: true,
        skipValidation: false,
        editMode: false,
      });

      console.log("执行已启动:", executionResult);

      // 兼容后端蛇形命名和前端驼峰命名
      const roundId =
        executionResult.executionRoundId ||
        (executionResult as unknown as { execution_round_id: string })
          .execution_round_id;

      // 导航到监控页面
      navigate(`/monitoring?projectId=${projectId}`, {
        state: {
          messages,
          requirements,
          projectId,
          executionRoundId: roundId,
        },
      });
    } catch (error) {
      console.error("Failed to start project execution:", error);
      antMessage.error("启动项目执行失败，请重试");
    } finally {
      setIsStarting(false);
    }
  }, [
    navigate,
    messages,
    requirements,
    conversationId,
    projectId,
    isStarting,
    roleSuggestions,
  ]);

  // 组件卸载时取消 SSE 连接
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  // ReactFlow 初始化回调
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const onInit = useCallback((instance: ReactFlowInstance<any, any>) => {
    reactFlowInstance.current = instance;
  }, []);

  // 节点数量变化时自动 fitView（防抖 300ms）
  useEffect(() => {
    // 清除之前的定时器
    if (fitViewTimeoutRef.current) {
      clearTimeout(fitViewTimeoutRef.current);
    }

    // 仅当有节点且 ReactFlow 实例存在时才触发
    if (nodes.length > 0 && reactFlowInstance.current) {
      fitViewTimeoutRef.current = setTimeout(() => {
        reactFlowInstance.current?.fitView({
          padding: 0.1,
          duration: 300,
        });
      }, 300);
    }

    // 清理函数
    return () => {
      if (fitViewTimeoutRef.current) {
        clearTimeout(fitViewTimeoutRef.current);
      }
    };
  }, [nodes.length]);
  // 自定义父节点（智能体卡片）
  const ParentAgentNode: React.FC<NodeProps> = ({ id, data }: any) => {
    const { setNodes, setEdges: setEdgesFlow, getNodes } = useReactFlow();

    const handleMore = useCallback(async () => {
      // 在浏览模式下，使用计数逻辑
      if (!isEditMode) {
        handleBrowseModeClick();
        return;
      }
      if (data.isExpanded) return;

      // 先获取父节点信息（提前获取，避免后续setNodes后getNodes拿到旧数据）
      const parentNode = getNodes().find((n) => n.id === id);
      if (!parentNode) return;
      const { x: parentX, y: parentY } = parentNode.position;
      // 子节点水平偏移量（可自定义，根据节点宽度调整，原500）
      const childXOffset = 500;
      // 3个子节点x坐标：[父X-偏移, 父X(居中核心), 父X+偏移]
      const childXPositions = [
        parentX - childXOffset,
        parentX,
        parentX + childXOffset,
      ];
      // 子节点垂直偏移量（抽成常量，方便统一修改）
      const childYOffset = 280;

      // 合并：重置父节点状态 + 清理其他子节点/边 一次完成，减少重渲染
        setNodes((prev) => {
        //  重置所有父节点的expanded状态为false（除当前节点）
        //  移除所有非当前节点的子节点（id包含-child- 且 parentId !== 当前id）
        return prev
          .map((node: any) => {
            // 重置其他父节点的展开状态
            if (
              (node.id !== id && node.level === 5) ||
              (node.id !== id && node.level === 5.1) ||
              (node.id !== id && node.level === 6)
            ) {
              // level=5是父节点
              return {
                ...node,
                data: {
                  ...node.data,
                  isExpanded: false,
                },
                className:
                  (
                    node.className?.replace("custom-card-border", "") +
                    " custom-card-node"
                  ).trim() || "custom-card-node",
              };
            }
            return node;
          })
          .filter((node) => {
            // 保留：非子节点 / 当前节点的子节点
            if (!node.id.includes("-child-")) return true; // 非子节点保留
            // 子节点需满足parentId === 当前id才保留，否则过滤（收起）
            return node.data?.parentId === id;
          });
      });

      // 移除其他父节点子节点的关联边
      setEdgesFlow((prev) => {
        return prev.filter((edge) => {
          // 保留：非子节点关联边 / 当前节点的子节点关联边
          if (!edge.id.includes(`edge-${id}-`)) {
            // 检查边的target是否是其他节点的子节点
            const isOtherChildEdge =
              edge.target.includes("-child-") &&
              !edge.target.includes(`-${id}-child-`);
            return !isOtherChildEdge;
          }
          return true;
        });
      });

      //标记当前节点为展开
      setNodes((prev) =>
        prev.map((node) =>
          node.id === id
            ? {
                ...node,
                data: { ...node.data, isExpanded: true },
                className: "custom-card-border", // 仅当前节点改样式
              }
            : node,
        ),
      );

      const role = data._role as string;
      const suggestion = data._roleSuggestion as RoleSuggestion | undefined;

      // 无projectId/role 兜底逻辑
      if (!projectId || !role) {
        const fallbackChildren = [0, 1, 2].map((i) => ({
          id: `${id}-child-${i}`,
          type: "card",
          data: {
            avatar: "",
            title: `候选 Agent ${i + 1}`,
            price: "",
            buttonText: "了解更多",
            parentNode: "1",
            hasChild: false,
            isExpanded: false,
            parentId: id,
          },
          level: 6,
          // 居中核心：使用预计算的坐标
          position: { x: childXPositions[i], y: parentY + childYOffset },
          originalPosition: {
            x: childXPositions[i],
            y: parentY + childYOffset,
          },
          isVisible: false,
          className: "custom-card-one",
        }));
        const fallbackEdges: Edge[] = fallbackChildren.map((child) => ({
          id: `edge-${id}-${child.id}`,
          source: id,
          target: child.id,
          type: "custom",
          style: {
            stroke: "var(--color-bg-flow-conn)",
            strokeWidth: 2,
            strokeDasharray: "5 5",
          },
        }));
        setNodes((prev) => [...prev, ...fallbackChildren]);
        setEdgesFlow((prev) => [...prev, ...fallbackEdges]);
        return;
      }

      try {
        // 接口请求获取候选节点
        const response = await projectApi.rankAgents(projectId, {
          role,
          skills: suggestion?.metasoAgent.skills,
          domains: suggestion?.metasoAgent.domains,
          metasoSpec: suggestion?.metasoAgent,
          limit: 3,
        });
        const candidates = response.candidates;

        const childNodes = candidates.map((candidate, i) => ({
          id: `${id}-child-${i}`,
          type: "card",
          data: {
            avatar:
              candidate.avatar ||
              "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
            title: candidate.name,
            price: candidate.costPerMin
              ? `¥${candidate.costPerMin}/分钟`
              : candidate.totalScore
                ? `评分: ${candidate.totalScore.toFixed(1)}`
                : "",
            buttonText: "了解更多",
            parentNode: "1",
            content: candidate.detail ? (
              <div>{candidate.detail}</div>
            ) : candidate.duty && candidate.duty !== candidate.name ? (
              <div>{candidate.duty}</div>
            ) : undefined,
            hasChild: false,
            isExpanded: false,
            desc: candidate.detail || candidate.duty,
            parentId: id,
          },
          level: 6,
          // 居中核心：使用预计算的坐标
          position: { x: childXPositions[i], y: parentY + childYOffset },
          originalPosition: {
            x: childXPositions[i],
            y: parentY + childYOffset,
          },
          isVisible: false,
          className: "custom-card-one",
        }));
        const childEdges: Edge[] = childNodes.map((child) => ({
          id: `edge-${id}-${child.id}`,
          source: id,
          target: child.id,
          type: "custom",
          style: {
            stroke: "var(--color-bg-flow-conn)",
            strokeWidth: 2,
            strokeDasharray: "5 5",
          },
        }));
        setNodes((prev) => [...prev, ...childNodes]);
        setEdgesFlow((prev) => [...prev, ...childEdges]);
      } catch {
        // 接口失败兜底逻辑（和无projectId逻辑一致，保证居中）
        const fallbackChildren = [0, 1, 2].map((i) => ({
          id: `${id}-child-${i}`,
          type: "card",
          data: {
            avatar: "",
            title: `候选 Agent ${i + 1}`,
            price: "",
            buttonText: "了解更多",
            parentNode: "1",
            hasChild: false,
            isExpanded: false,
            parentId: id,
          },
          level: 6,
          // 居中核心：使用预计算的坐标
          position: { x: childXPositions[i], y: parentY + childYOffset },
          originalPosition: {
            x: childXPositions[i],
            y: parentY + childYOffset,
          },
          isVisible: false,
          className: "custom-card-one",
        }));
        const fallbackEdges: Edge[] = fallbackChildren.map((child) => ({
          id: `edge-${id}-${child.id}`,
          source: id,
          target: child.id,
          type: "custom",
          style: {
            stroke: "var(--color-bg-flow-conn)",
            strokeWidth: 2,
            strokeDasharray: "5 5",
          },
        }));
        setNodes((prev) => [...prev, ...fallbackChildren]);
        setEdgesFlow((prev) => [...prev, ...fallbackEdges]);
      }
    }, [
      id,
      data.isExpanded,
      data._role,
      data._roleSuggestion,
      setNodes,
      setEdgesFlow,
      getNodes,
      projectId,
    ]);
   
    return (
      <div className="left-card">
        {data.isMetaso && (
          <ShineBorder
            borderWidth={3}
            shineColor={["#bee21f", "#76c99b"]}
            style={{ borderRadius: "25px" }}
          />
        )}
        <Card
          style={{
            backgroundColor: data.isMetaso
              ? "transparent"
              : "var( --color-bg-flow-three)",
            border: "none",
            borderRadius: "8px",
            left: "50%",
            transform: "translateX(-50%)",
            position: "relative",
          }}
        >
          <Handle
            type="source"
            position={Position.Bottom}
            style={{ visibility: "hidden" }}
          />
          <Handle
            type="target"
            position={Position.Top}
            style={{ visibility: "hidden" }}
          />
          <div className="business-node-content" style={{ textAlign: "left" }}>
            <div
              style={{
                display: "flex",
                justifyContent: data.isMetaso ? "center" : "flex-start",
              }}
            >
              <div
                style={{
                  width: 42,
                  height: 42,
                  borderRadius: "50%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {data.avatar ? (
                  <img src={data.avatar} alt={data.title} />
                ) : (
                  <Avatar
                    style={{ backgroundColor: "#87d068" }}
                    icon={<UserOutlined />}
                  />
                )}
              </div>
              <div>
                <Title
                  level={5}
                  style={{
                    marginLeft: "15px",
                    color: "#C7FFFE",
                    fontSize: "16px",
                  }}
                >
                  {data.title}
                </Title>
              </div>
              <div>
                {data.isMetaso ? (
                  <div style={{ marginLeft: "-90px", color: "#C7FFFE" }}>
                    <br />{" "}
                    <img
                      src={treeIcon}
                      alt="Logo"
                      className="tree-icon-image"
                    />
                    <span className="tree-span">
                      {data.subtitle || "Powered By META SOTA"}
                    </span>{" "}
                    <img
                      src={treeIcon}
                      alt="Logo"
                      className="tree-icon-image"
                    />
                  </div>
                ) : (
                  <Text style={{ color: "#94a3b8", marginLeft: "30px" }}>
                    {data.price}
                  </Text>
                )}
              </div>
            </div>
            <div style={{ display: "flex" }}>
              <span className="gradient-line"> </span>

              {data.isMetaso && isSunLoding ? (
                <div>
                  <div style={{ color: "#C7FFFE" }}>
                    为了确保高质量的交付水平，我们将此部分交由专属 Agent「
                    {data.title}」完成。
                    <br />
                    制作密塔Agent需要时间，请耐心等候。
                  </div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "center",
                      alignItems: "center",
                      height: "2.5rem",
                      width: "2.5rem",
                      margin: "20px auto 0px ",
                    }}
                  >
                    <SunLoading />
                  </div>
                </div>
              ) : (
                <div>
                  {data.description ? (
                    <Text style={{ color: "#C7FFFE", marginTop: "10px" }}>
                      <div style={{ marginTop: "10px" }}>
                        {data.description}
                      </div>
                    </Text>
                  ) : data.content ? (
                    <Text style={{ color: "#C7FFFE", marginTop: "10px" }}>
                      <div style={{ marginTop: "10px" }}>{data.content}</div>
                    </Text>
                  ) : (
                    <div className="container-str">
                      {(data._roleSuggestion?.metasoAgent?.skills || [])
                        .slice(0, 5)
                        .map((skill: string, idx: number) => (
                          <Button
                            key={idx}
                            className={`btn-str ${
                              data.isMetaso
                                ? "exclussive-btn-str"
                                : "custom-btn-str"
                            }`}
                          >
                            {skill}
                          </Button>
                        ))}
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    <Button className="marquee-btn" onClick={handelKnowMore}>
                      {data.buttonText}
                    </Button>
                  </div>
                  {data.hasChild && (
                    <div className="marquee-link" onClick={handleMore}>
                      想换一个Agent？点这里
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </Card>
      </div>
    );
  };

  // 自定义节点组件
  const BusinessNode: React.FC<CustomNodeProps> = ({
    data,
    id,
    isEditMode = true,
    onBrowseModeClick,
  }: any) => {
    const nodeRef = useRef<HTMLDivElement>(null);
    const reactFlowInstance = useReactFlow();

    const handleClick = useCallback(
      (e: React.MouseEvent) => {
        // 在浏览模式下，使用计数逻辑
        if (!isEditMode && onBrowseModeClick) {
          onBrowseModeClick(e);
          return;
        }

        // 编辑模式下的原有逻辑
        e.stopPropagation();
        if (nodeRef.current) {
          const rect = nodeRef.current.getBoundingClientRect();
          reactFlowInstance.setNodes((nodes) =>
            nodes.map((n) => (n.id === id ? { ...n, __domRect: rect } : n)),
          );
          window.dispatchEvent(
            new CustomEvent("node-click", {
              detail: { id, rect },
            }),
          );
        }
      },
      [id, reactFlowInstance, isEditMode, onBrowseModeClick]
    );

    return (
      <div
        className="business-node-container"
        ref={nodeRef}
        onClick={handleClick}
      >
        {/* 输出锚点（右侧，用于发起连线） */}
        <Handle type="source" position={Position.Bottom} className="handle" />
        {/* 输入锚点（左侧，用于接收连线） */}
        <Handle type="target" position={Position.Top} className="handle" />
        <div className="business-node-content">
          <span>{data.label}</span>
        </div>
      </div>
    );
  };

  // 注册自定义节点
  const BusinessNodeWrapper: React.FC<NodeProps> = (props) => {
    // const { data, id } = props;

    return (
      <BusinessNode
        {...props}
        isEditMode={isEditMode}
        onBrowseModeClick={handleBrowseModeClick}
      />
    );
  };

  const TextNodeWrapper: React.FC<NodeProps> = (props) => {
    // const { data, id } = props;

    return (
      <TextNode
        {...props}
        isEditMode={isEditMode}
        onBrowseModeClick={handleBrowseModeClick}
      />
    );
  };

  const nodeTypes: NodeTypes = {
    text: TextNodeWrapper,
    card: ParentAgentNode,
    business: BusinessNodeWrapper,
  };

  const edgeTypes = {
    custom: SineEdge,
  };

  // 计算与悬浮节点相关的节点和边的 ID
  const computeRelatedIds = useCallback(
    (hoveredNodeId: string): { nodeIds: Set<string>; edgeIds: Set<string> } => {
      const relatedNodeIds = new Set<string>();
      const relatedEdgeIds = new Set<string>();

      // 找到悬浮的节点
      const hoveredNode = nodes.find((n) => n.id === hoveredNodeId);
      if (!hoveredNode)
        return { nodeIds: relatedNodeIds, edgeIds: relatedEdgeIds };

      const level = hoveredNode.level;

      // root 节点始终相关
      const rootId = `${hoveredNode.flowId}-root`;
      relatedNodeIds.add(rootId);

      // level 2: 需求节点
      if (level === 2) {
        relatedNodeIds.add(hoveredNodeId);

        // 找到从该需求节点出发的边（连接到角色节点）
        edges.forEach((edge) => {
          if (edge.source === hoveredNodeId) {
            relatedEdgeIds.add(edge.id);
            relatedNodeIds.add(edge.target); // 角色节点

            // 找到该角色的下游节点（技能、卡片）
            const roleIndex = edge.target.match(/-role-(\d+)$/)?.[1];
            if (roleIndex !== undefined) {
              const skillsId = `${hoveredNode.flowId}-skills-${roleIndex}`;
              const cardId = `${hoveredNode.flowId}-card-${roleIndex}`;
              relatedNodeIds.add(skillsId);
              relatedNodeIds.add(cardId);

              // 角色到技能、技能到卡片的边
              edges.forEach((e) => {
                if (
                  (e.source === edge.target && e.target === skillsId) ||
                  (e.source === skillsId && e.target === cardId)
                ) {
                  relatedEdgeIds.add(e.id);
                }
              });
            }
          }
          // root 到该需求的边
          if (edge.source === rootId && edge.target === hoveredNodeId) {
            relatedEdgeIds.add(edge.id);
          }
        });
      }

      // level 3: 角色节点
      if (level === 3) {
        relatedNodeIds.add(hoveredNodeId);

        // 找到角色的索引
        const roleIndex = hoveredNodeId.match(/-role-(\d+)$/)?.[1];
        if (roleIndex !== undefined) {
          const skillsId = `${hoveredNode.flowId}-skills-${roleIndex}`;
          const cardId = `${hoveredNode.flowId}-card-${roleIndex}`;
          relatedNodeIds.add(skillsId);
          relatedNodeIds.add(cardId);

          // 找到连接到该角色的需求节点
          edges.forEach((edge) => {
            // 需求 -> 角色
            if (
              edge.target === hoveredNodeId &&
              edge.source.includes("-req-")
            ) {
              relatedEdgeIds.add(edge.id);
              relatedNodeIds.add(edge.source); // 需求节点

              // root 到该需求的边
              edges.forEach((e) => {
                if (e.source === rootId && e.target === edge.source) {
                  relatedEdgeIds.add(e.id);
                }
              });
            }
            // 角色 -> 技能
            if (edge.source === hoveredNodeId && edge.target === skillsId) {
              relatedEdgeIds.add(edge.id);
            }
            // 技能 -> 卡片
            if (edge.source === skillsId && edge.target === cardId) {
              relatedEdgeIds.add(edge.id);
            }
          });
        }
      }

      return { nodeIds: relatedNodeIds, edgeIds: relatedEdgeIds };
    },
    [nodes, edges],
  );

  // 鼠标悬浮进入节点
  const onNodeMouseEnter = useCallback(
    (_event: React.MouseEvent, node: CustomFlowNode) => {
      // 只处理 level 2（需求）和 level 3（角色）
      if (node.level !== 2 && node.level !== 3) return;

      // 清除失去悬浮的定时器
      if (unhoverTimerRef.current) {
        clearTimeout(unhoverTimerRef.current);
        unhoverTimerRef.current = null;
      }

      // 如果已经高亮的是同一个节点，不需要重新设置定时器
      if (highlightedNodeId === node.id) return;

      // 设置 0.5 秒延迟
      if (hoverTimerRef.current) {
        clearTimeout(hoverTimerRef.current);
      }
      hoverTimerRef.current = setTimeout(() => {
        setHighlightedNodeId(node.id);
      }, 500);
    },
    [highlightedNodeId],
  );

  // 鼠标离开节点
  const onNodeMouseLeave = useCallback(() => {
    // 清除悬浮定时器
    if (hoverTimerRef.current) {
      clearTimeout(hoverTimerRef.current);
      hoverTimerRef.current = null;
    }

    // 设置 0.5 秒延迟恢复
    if (unhoverTimerRef.current) {
      clearTimeout(unhoverTimerRef.current);
    }
    unhoverTimerRef.current = setTimeout(() => {
      setHighlightedNodeId(null);
    }, 500);
    // setActiveNode(null) //气泡框消失
  }, []);

  // 清理悬浮定时器
  useEffect(() => {
    return () => {
      if (hoverTimerRef.current) clearTimeout(hoverTimerRef.current);
      if (unhoverTimerRef.current) clearTimeout(unhoverTimerRef.current);
    };
  }, []);

  // 计算高亮相关的节点和边
  const { nodeIds: relatedNodeIds, edgeIds: relatedEdgeIds } = highlightedNodeId
    ? computeRelatedIds(highlightedNodeId)
    : { nodeIds: new Set<string>(), edgeIds: new Set<string>() };

  // 动态为节点添加样式和高亮类名
  const styledNodes = nodes.map((node) => {
    const baseStyle = getNodeStyle((node as any).level);
    const baseClassName = node.className || "";

    // 如果没有高亮状态，使用原样式
    if (!highlightedNodeId) {
      return {
        ...node,
        style: baseStyle,
        className: baseClassName.replace(/\s*highlight-(dimmed|active)/g, ""),
      };
    }

    // 判断是否为相关节点，添加对应的高亮类名
    const isRelated = relatedNodeIds.has(node.id);
    const highlightClass = isRelated ? "highlight-active" : "highlight-dimmed";
    const newClassName =
      baseClassName.replace(/\s*highlight-(dimmed|active)/g, "") +
      " " +
      highlightClass;

    return {
      ...node,
      style: baseStyle,
      className: newClassName.trim(),
    };
  });

  // 动态为边添加高亮类名
  const styledEdges = edges.map((edge) => {
    const baseClassName = edge.className || "";

    if (!highlightedNodeId) {
      return {
        ...edge,
        className: baseClassName.replace(/\s*highlight-(dimmed|active)/g, ""),
      };
    }

    const isRelated = relatedEdgeIds.has(edge.id);
    const highlightClass = isRelated ? "highlight-active" : "highlight-dimmed";
    const newClassName =
      baseClassName.replace(/\s*highlight-(dimmed|active)/g, "") +
      " " +
      highlightClass;

    return {
      ...edge,
      className: newClassName.trim(),
    };
  });
// ========== 新增：辅助方法1：获取节点的归属父ID（统一校验标准） ==========
const getNodeParentOwnerId = (node: CustomFlowNode): string | null => {
  if (!node) return null;
  
  // 1. 父节点（level 5/5.1，非子节点）：归属ID为自身ID
  if ((node.level === 5 || node.level === 5.1) && !node.id.includes("-child-")) {
    return node.id;
  }
  
  // 2. 子节点（level 6，带 -child-，有 parentId）：归属ID为 parentId
  if (node.level === 6 && node.id.includes("-child-")) {
    return `${node.data?.parentId}` || null;
  }
  
  // 3. 其他节点（需求、角色等）：无归属，返回null
  return null;
};

// ========== 新增：辅助方法2：校验两个节点是否为「同一父节点归属」 ==========
const isSameParentOwner = (nodeA: CustomFlowNode, nodeB: CustomFlowNode): boolean => {
  const ownerA = getNodeParentOwnerId(nodeA);
  const ownerB = getNodeParentOwnerId(nodeB);
  return ownerA !== null && ownerB !== null && ownerA === ownerB;
};

// ========== 新增：辅助方法3：校验节点组合是否为「父↔子」（禁止子↔子） ==========
const isLegalParentChildCombination = (nodeA: CustomFlowNode, nodeB: CustomFlowNode): boolean => {
  const isA_Parent = (nodeA.level === 5 || nodeA.level === 5.1) && !nodeA.id.includes("-child-");
  const isA_Child = nodeA.level === 6 && nodeA.id.includes("-child-");
  const isB_Parent = (nodeB.level === 5 || nodeB.level === 5.1) && !nodeB.id.includes("-child-");
  const isB_Child = nodeB.level === 6 && nodeB.id.includes("-child-");
  
  // 合规组合：「父→子」或「子→父」
  return (isA_Parent && isB_Child) || (isA_Child && isB_Parent);
};

 // 节点拖拽开始
const onNodeDragStart = useCallback(
  (_event: React.MouseEvent, node: CustomFlowNode) => {
    // ========== 新增：校验节点是否为父子节点（有归属），否则禁止拖拽 ==========
    const nodeOwnerId = getNodeParentOwnerId(node);
    if (!nodeOwnerId) return; // 无归属的节点（需求、角色等），不允许拖拽

    setDraggingNode(node);
    setNodeList((nds) =>
      nds.map((n) => ({
        ...n,
        data: {
          ...n.data,
          isExpanded: n.id === node.id,
        },
      })),
    );
  },
  [setNodeList, getNodeParentOwnerId], // 增加辅助方法依赖
);
 // 节点拖拽过程中
const onNodeDrag = useCallback(
  (event: React.MouseEvent, _node: CustomFlowNode) => {
    if (!draggingNode) return;

    // ========== 新增：前置校验拖拽节点归属，无归属则终止 ==========
    const draggingOwnerId = getNodeParentOwnerId(draggingNode);
    if (!draggingOwnerId) return;

    const mousePosition = { x: event.clientX, y: event.clientY };
    const elementsAtMouse = document.elementsFromPoint(
      mousePosition.x,
      mousePosition.y,
    );
    const hoveredNodeElement = Array.from(elementsAtMouse).find(
      (el) =>
        el.classList.contains("react-flow__node") &&
        el.getAttribute("data-id") !== draggingNode.id,
    );

    if (hoveredNodeElement) {
      const hoveredNodeId = hoveredNodeElement.getAttribute("data-id");
      const hoveredNode = nodes.find((n) => n.id === hoveredNodeId);

      if (hoveredNode && hoveredNode.id !== dragTargetRef.current) {
        // ========== 新增：双重校验：同一归属 + 合法父子组合 ==========
        const isSameOwner = isSameParentOwner(draggingNode, hoveredNode);
        const isLegalCombination = isLegalParentChildCombination(draggingNode, hoveredNode);
        
        // 非合规目标：重置拖拽状态，不显示高亮
        if (!isSameOwner || !isLegalCombination) {
          dragTargetRef.current = null;
          setTargetNode(null);
          setNodeList((nds) =>
            nds.map((n) => ({
              ...n,
              data: {
                ...n.data,
                isExpanded: n.id === draggingNode.id,
              },
            })),
          );
          return;
        }

        // 合规目标：更新拖拽状态，显示高亮
        dragTargetRef.current = hoveredNodeId;
        setTargetNode(hoveredNode);

        setNodeList((nds) =>
          nds.map((n) => ({
            ...n,
            data: {
              ...n.data,
              isExpanded: n.id === draggingNode.id || n.id === hoveredNodeId,
            },
          })),
        );
      }
    } else if (dragTargetRef.current) {
      dragTargetRef.current = null;
      setTargetNode(null);
      setNodeList((nds) =>
        nds.map((n) => ({
          ...n,
          data: {
            ...n.data,
            isExpanded: n.id === draggingNode.id,
          },
        })),
      );
    }
  },
  [draggingNode, nodes, setNodeList, isSameParentOwner, isLegalParentChildCombination], // 增加辅助方法依赖
);

// 节点拖拽结束 - 执行交换
const onNodeDragStop = useCallback(
  (_event: React.MouseEvent) => {

    //  前置校验：拖拽节点/目标节点不存在，直接重置
    if (!draggingNode || !targetNode) {
      // 重置所有节点的拖拽/展开状态
      setNodeList((nds) =>
        nds.map((n) => ({
          ...n,
          data: {
            ...n.data,
            isDragging: false,
            isExpanded: false,
          },
          // 子节点恢复原始位置，避免错位
          position: n.originalPosition || n.position,
        })),
      );
      setDraggingNode(null);
      setTargetNode(null);
      dragTargetRef.current = null;
      return;
    }

    // 校验同一归属（禁止跨父节点切换） 
    const isSameOwner = isSameParentOwner(draggingNode, targetNode);
    if (!isSameOwner) {
      // 非同一父节点归属，重置状态
      setNodeList((nds) =>
        nds.map((n) => ({
          ...n,
          data: {
            ...n.data,
            isDragging: false,
            isExpanded: false,
          },
          position: n.originalPosition || n.position,
        })),
      );
      setDraggingNode(null);
      setTargetNode(null);
      dragTargetRef.current = null;
      return;
    }

    // 校验合法组合（禁止子↔子同级切换）
    const isLegalCombination = isLegalParentChildCombination(draggingNode, targetNode);
    if (!isLegalCombination) {
      // 非法组合（子↔子），重置状态
      setNodeList((nds) =>
        nds.map((n) => ({
          ...n,
          data: {
            ...n.data,
            isDragging: false,
            isExpanded: false,
          },
          position: n.originalPosition || n.position,
        })),
      );
      setDraggingNode(null);
      setTargetNode(null);
      dragTargetRef.current = null;
      return;
    }

    // 1. 区分「拖拽节点类型」和「目标节点类型」，获取关键位置
    const isDraggingChild = draggingNode.level === 6 && draggingNode.id.includes("-child-");
    const isTargetParent = targetNode.level === 5 && !targetNode.id.includes("-child-");
    
    // 保存子节点拖拽后的实时位置（关键：用于更新父节点位置）
    const draggingRealTimePosition = draggingNode.position;
    // 保存父节点的原始位置（用于子节点交换后恢复？不，子节点应回到自己的原始固定位置）
    const childOriginalPosition = draggingNode.originalPosition || draggingNode.position;
    // const parentOriginalPosition = targetNode.originalPosition || targetNode.position;

    setNodeList((nds) =>
      nds.map((n) => {
        // 情况1：拖拽节点是子节点，目标节点是父节点（核心交换逻辑）
        if (isDraggingChild && isTargetParent) {
          // ① 处理拖拽节点（子节点）：恢复自己的原始固定位置，切换为父节点属性
          if (n.id === draggingNode.id) {
            return {
              ...n,
              position: childOriginalPosition, // 子节点回到自己的原始卡槽位置
              data: { ...n.data, isExpanded: true, hasChild: true },
              className: "custom-card-border",
              level: 5, // 切换为父节点级别
            };
          }
          // ② 处理目标节点（父节点）：移动到子节点拖拽后的实时位置，切换为子节点属性
          if (n.id === targetNode.id) {
            return {
              ...n,
              position: draggingRealTimePosition, // 父节点更新到子节点拖拽后的实时位置（关键修复）
              data: { ...n.data, isExpanded: false, hasChild: false },
              className: "custom-card-one",
              level: 6, // 切换为子节点级别
            };
          }
        }

        // 情况2：拖拽节点是父节点，目标节点是子节点（反向交换，逻辑对称）
        const isDraggingParent = draggingNode.level === 5 && !draggingNode.id.includes("-child-");
        const isTargetChild = targetNode.level === 6 && targetNode.id.includes("-child-");
        if (isDraggingParent && isTargetChild) {
          // ① 处理拖拽节点（父节点）：移动到子节点的原始固定位置，切换为子节点属性
          if (n.id === draggingNode.id) {
            return {
              ...n,
              position: targetNode.originalPosition || targetNode.position,
              data: { ...n.data, isExpanded: false, hasChild: false },
              className: "custom-card-one",
              level: 6,
            };
          }
          // ② 处理目标节点（子节点）：恢复自己的原始固定位置，切换为父节点属性
          if (n.id === targetNode.id) {
            return {
              ...n,
              position: targetNode.originalPosition || targetNode.position,
              data: { ...n.data, isExpanded: true, hasChild: true },
              className: "custom-card-border",
              level: 5,
            };
          }
        }

        // 其他节点：保持不变
        return n;
      }),
    );

    setEdges((eds) =>
      eds.map((edge) => {
        if (edge.source === draggingNode.id) {
          return { ...edge, source: targetNode.id };
        }
        if (edge.source === targetNode.id) {
          return { ...edge, source: draggingNode.id };
        }
        if (edge.target === draggingNode.id) {
          return { ...edge, target: targetNode.id };
        }
        if (edge.target === targetNode.id) {
          return { ...edge, target: draggingNode.id };
        }
        return edge;
      }),
    );

    // ========== 重置拖拽状态 ==========
    setDraggingNode(null);
    setTargetNode(null);
    dragTargetRef.current = null;
  },
  [draggingNode, targetNode, setNodeList, setEdges, isSameParentOwner, isLegalParentChildCombination],
);

  const handleOverview = useCallback(() => {
    navigate("/overviewHistory", {
      state: { messages, requirements },
    });
  }, [navigate, messages, requirements]);

  const handHome = useCallback(() => {
    if (location && location.pathname == "/") {
      return;
    } else {
      navigate("/", {
        state: { messages, requirements },
      });
    }
  }, [navigate, messages, requirements]);

  const handleResetCanvas = useCallback(() => {
    if (initialNodes.length === 0) {
      antMessage.warning("没有初始状态可重置");
      return;
    }

    // 重置节点到初始位置和状态
    // 先获取所有需要保留的节点（非子节点）
    const nodesToKeep = initialNodes.filter(
      (node) => !node.id.includes("-child-"), // 排除所有展开的子节点
    );

    setNodeList(
      nodesToKeep.map((node) => ({
        ...node,
        position: node.originalPosition || node.position,
        data: {
          ...node.data,
          isExpanded: false,
          hasChild: false,
          _roleSuggestion: node.data._roleSuggestion, // 保留角色建议数据
        },
        className:
          node.level === 5
            ? "custom-card-border"
            : node.level === 6
              ? "custom-card-one"
              : node.className,
      })),
    );

    // 重置边到初始状态，过滤掉连接到子节点的边
    const edgesToKeep = initialEdges.filter(
      (edge) =>
        !edge.source.includes("-child-") && !edge.target.includes("-child-"),
    );
    setEdges(edgesToKeep);

    // 清空拖拽状态
    setDraggingNode(null);
    setTargetNode(null);
    dragTargetRef.current = null;

    // 自动适配视图
    if (reactFlowInstance.current) {
      setTimeout(() => {
        reactFlowInstance.current?.fitView({
          padding: 0.1,
          duration: 300,
        });
      }, 100);
    }

    antMessage.success("画布已重置到初始状态");
  }, [initialNodes, initialEdges, setNodeList, setEdges]);

  // 监听 ReactFlow 的缩放变化
  const handleZoomChange = useCallback((transform: any) => {
    const currentZoom = transform.zoom;
    // setZoomLevel(currentZoom);

    // 将缩放级别转换为百分比 (0.1-2.0 -> 0-100)
    const minZoom = 0.1;
    const maxZoom = 2.0;
    const percentage = ((currentZoom - minZoom) / (maxZoom - minZoom)) * 100;
    setZoomPercentage(Math.max(0, Math.min(100, Math.round(percentage))));
  }, []);

  //点击工具栏
  const handleToolClick = (toolName: ToolType) => {
    // console.log("toolName:", toolName);
    if (toolName === "history") {
      handleOverview();
    }
    if (toolName === "home") {
      handHome();
    }
    if (toolName === "reset") {
      handleResetCanvas();
    }
    if (toolName === "help") {
      setShowInstruction(true);
    }
  };

  // 工具栏百分比
  const handelToolSlider = (value: number) => {
    // console.log("value:", value);
    setZoomPercentage(value);

    if (reactFlowInstance.current) {
      // 将百分比转换为缩放级别
      const minZoom = 0.1;
      const maxZoom = 2.0;
      const zoomLevel = minZoom + (value / 100) * (maxZoom - minZoom);

      reactFlowInstance.current.zoomTo(zoomLevel, {
        duration: 200,
      });
    }
  };

  // 获取模式切换按钮的位置
  const getModelSwitchPosition = () => {
    setTimeout(() => {
      if (bottomToolbarRef.current) {
        const rect = bottomToolbarRef.current.getModelSwitchRect();
        if (rect) {
          setModelSwitchPosition({
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          });
        }
      }
    }, 100);
  };

  // 整体模式切换
  const changeModel = useCallback((model: ToolModelType) => {
    // console.log("changeModel called with:", model);

    if (model === "view") {
      // 切换到浏览模式
      setIsEditMode(false);
      // setIsMaskVisible(true);
      setShowFloatingModelSwitch(true);
      setBrowseClickCount(0); // 重置计数

      // 获取模式切换按钮的位置
      if (!isMaskVisible) {
        getModelSwitchPosition();
      }
    }

    if (model === "edit") {
      // 切换到编辑模式
      setIsEditMode(true);
      setIsMaskVisible(false);
      setShowFloatingModelSwitch(false);
      setBrowseClickCount(0); // 重置计数
    }
  }, []);

  useEffect(() => {
    const updatePosition = () => {
      if (isMaskVisible && bottomToolbarRef.current) {
        const rect = bottomToolbarRef.current.getModelSwitchRect();
        if (rect) {
          setModelSwitchPosition({
            top: rect.top,
            left: rect.left,
            width: rect.width,
            height: rect.height,
          });
        }
      }
    };

    window.addEventListener("resize", updatePosition);
    return () => window.removeEventListener("resize", updatePosition);
  }, [isMaskVisible]);

  // 添加点击计数方法
  const handleBrowseModeClick = useCallback(
    (e?: React.MouseEvent) => {
      // 阻止事件冒泡和默认行为，防止触发原有点击事件
      if (e) {
        e.stopPropagation();
        e.preventDefault();
      }

      // 如果已经在编辑模式，不需要计数
      if (isEditMode) return;

      // 清除之前的计时器（用于重置计数）
      if (clickTimerRef.current) {
        clearTimeout(clickTimerRef.current);
      }

      // 增加计数
      setBrowseClickCount((prev) => {
        const newCount = prev + 1;

        // 达到2次时显示遮罩层
        if (newCount >= 2) {
          setIsMaskVisible(true);
          // 重置计数
          return 0;
        }
        // console.log("handleBrowseModeClick", newCount);
        return newCount;
      });
    },
    [isEditMode, browseClickCount]
  );

  //使用说明关闭
  const handleCloseInstruction = () => {
    if (!isEditMode) {
      handleBrowseModeClick();
      return;
    }
    setShowInstruction(false);
  };

  //了解更多
  const handelKnowMore = () => {
    if (!isEditMode) {
      handleBrowseModeClick();
      return;
    }
  };

  //关闭气泡框
  const onCloseDeliveryTooltip = () => {
    if (!isEditMode) {
      handleBrowseModeClick();
      return;
    }
    setActiveNode(null);
  };

  const connectionLineStyle = {
    stroke: "#34D399",
    strokeWidth: 20,
  };

  // Loading 状态 - 流式加载时显示进度，同时显示已有节点
  if (loading && nodes.length === 0) {
    // 初始加载，还没有节点
    return (
      <Layout
        style={{
          width: "100vw",
          height: "100vh",
          backgroundColor: "var(--color-bg-card)",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              height: "4rem",
              width: "4rem",
              margin: "0 auto 20px",
            }}
          >
            <SunLoading />
          </div>
          <Text style={{ color: "#C7FFFE", fontSize: "16px" }}>
            {loadingPhase}
          </Text>
          {totalRoles > 0 && (
            <div style={{ marginTop: "12px" }}>
              <Text style={{ color: "#94a3b8", fontSize: "14px" }}>
                进度: {matchedRoles}/{totalRoles}
              </Text>
              <div
                style={{
                  width: "200px",
                  height: "4px",
                  backgroundColor: "#334155",
                  borderRadius: "2px",
                  margin: "8px auto 0",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${(matchedRoles / totalRoles) * 100}%`,
                    height: "100%",
                    backgroundColor: "#34D399",
                    transition: "width 0.3s ease",
                  }}
                />
              </div>
            </div>
          )}
        </div>
      </Layout>
    );
  }

  // Error 状态
  if (error) {
    return (
      <Layout
        style={{
          width: "100vw",
          height: "100vh",
          backgroundColor: "var(--color-bg-card)",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <Text
            style={{
              color: "#ff6b6b",
              fontSize: "16px",
              display: "block",
              marginBottom: "16px",
            }}
          >
            {error}
          </Text>
          <Button type="primary" onClick={fetchData}>
            重试
          </Button>
        </div>
      </Layout>
    );
  }

  return (
    <ReactFlowProvider>
      <Layout
        style={{
          width: "100vw",
          height: "100vh",
          backgroundColor: "#c9cfdeff",
        }}
      >
        {/* 流式加载进度条（节点已显示但仍在加载） */}
        {loading && nodes.length > 0 && (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              zIndex: 20,
              background:
                "linear-gradient(to bottom, rgba(15, 23, 42, 0.9), transparent)",
              padding: "16px 24px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div style={{ width: "24px", height: "24px" }}>
                <SunLoading />
              </div>
              <Text style={{ color: "#C7FFFE", fontSize: "14px" }}>
                {loadingPhase}
              </Text>
              {totalRoles > 0 && (
                <Text
                  style={{
                    color: "#94a3b8",
                    fontSize: "12px",
                    marginLeft: "auto",
                  }}
                >
                  {matchedRoles}/{totalRoles}
                </Text>
              )}
            </div>
            {totalRoles > 0 && (
              <div
                style={{
                  width: "100%",
                  height: "2px",
                  backgroundColor: "#334155",
                  borderRadius: "1px",
                  marginTop: "8px",
                  overflow: "hidden",
                }}
              >
                <div
                  style={{
                    width: `${(matchedRoles / totalRoles) * 100}%`,
                    height: "100%",
                    backgroundColor: "#34D399",
                    transition: "width 0.3s ease",
                  }}
                />
              </div>
            )}
          </div>
        )}
        <div
          style={{
            width: "100vw",
            height: "100vh",
            background: "var( --color-bg-card)",
          }}
          ref={flowRef}
        >
          <ReactFlow
            nodes={styledNodes}
            edges={styledEdges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onInit={onInit}
            onNodeDragStart={onNodeDragStart}
            onNodeDrag={onNodeDrag}
            onNodeMouseEnter={onNodeMouseEnter}
            onNodeMouseLeave={onNodeMouseLeave}
            onPaneClick={() => setActiveNode(null)}
            connectionLineStyle={connectionLineStyle}
            connectionLineType={ConnectionLineType.SmoothStep}
            onNodeDragStop={onNodeDragStop}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            nodesDraggable={isEditMode}
            elementsSelectable={isEditMode} // 禁止选中节点
            onNodeClick={(event, node) => {
              if (node.level === 2) {
                // 1. 获取节点的 DOM 位置
                const domElement = event.currentTarget as HTMLElement;
                const rect = domElement.getBoundingClientRect();
                // 2. 手动触发自定义事件 node-click
                window.dispatchEvent(
                  new CustomEvent("node-click", {
                    detail: {
                      id: node.id,
                      rect: rect,
                    },
                  }),
                );
              }
              setActiveNode(null);
            }}
            onMove={(_event, viewport) => handleZoomChange(viewport)}
            fitView
            style={{ background: "transparent" }}
            defaultEdgeOptions={{
              type: "custom",
              style: {
                stroke: "#3f3510",
                strokeWidth: 2,
              },
              markerEnd: {
                type: MarkerType.Arrow,
                color: "#34D399",
                width: 20,
                height: 20,
              },
            }}
          >
            <Controls />
            {/* 气泡基于 Portal 渲染，避免被流程图容器截断 */}

            {activeNode && (
              <DeliveryTooltip
                activeNode={activeNode}
                onClose={onCloseDeliveryTooltip}
              />
            )}
          </ReactFlow>
        </div>
        {showInstruction && (
          <div className="instruction">
            <div className="instruction-close">
              <div className="close-icon" onClick={handleCloseInstruction}>
                <CloseOutlined />
              </div>
            </div>
            <div style={{ fontWeight: "bold", marginBottom: "8px" }}>
              使用说明：
            </div>
            <div>1. 点击"想换一个Agent？点这里 "展开子节点</div>
            <div>2. 子节点拖拽到父节点位置可交换</div>
            <div>3. 拖拽空白区域移动画布</div>
            <div>4. 使用滚轮缩放</div>
            <div className="instruction-footer">
              <img src={logoImg} className="logo-img" />
              <div className="footer-text">Ones 团队</div>
            </div>
          </div>
        )}
        {/* 浏览模式下的遮罩层 */}
        {isMaskVisible && (
          <>
            <div
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                right: 0,
                bottom: 0,
                backgroundColor: "rgba(0, 0, 0, 0.8)",
                // backdropFilter: "blur(4px)",
                zIndex: 9998,
                pointerEvents: "auto",
              }}
            />

            {/* 悬浮的模式切换按钮 - 在遮罩层之上 */}
            {showFloatingModelSwitch && modelSwitchPosition && (
              <div
                ref={floatingModelSwitchRef}
                style={{
                  position: "fixed",
                  top: `${modelSwitchPosition.top}px`,
                  left: `${modelSwitchPosition.left}px`,
                  width: `${modelSwitchPosition.width}px`,
                  height: `${modelSwitchPosition.height}px`,
                  zIndex: 10001,
                  pointerEvents: "auto",
                }}
              >
                <ModelSwitch
                  model={isEditMode ? "edit" : "view"}
                  onModelChange={changeModel}
                />
              </div>
            )}
          </>
        )}

        {/* 底部固定操作栏 */}
        <div
          style={{
            position: "relative",
            zIndex: isMaskVisible ? 9997 : 10000,
          }}
        >
          <BottomToolbar
            ref={bottomToolbarRef}
            confirmButtonText={isStarting ? "启动中..." : "确认团队，开始执行"}
            sliderValue={zoomPercentage}
            onToolClick={handleToolClick}
            onSliderChange={handelToolSlider}
            onConfirmClick={handleStartProject}
            onToolModelChange={changeModel}
            model={isEditMode ? "edit" : "view"}
            confirmButtonDisabled={loading}
          />
        </div>
      </Layout>
    </ReactFlowProvider>
  );
}
export const TeamFormTree = () => (
  <ReactFlowProvider>
    <div style={{ width: "100vw", height: "100vh" }}>
      <TeamForm />
    </div>
  </ReactFlowProvider>
);

export default TeamFormTree;
