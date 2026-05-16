import React, { useCallback, useState, useRef, useEffect } from "react";
import { createPortal } from "react-dom";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import {
  Layout,
  Typography,
  Card,
  Avatar,
  Button,
  message as antMessage,
} from "antd";
import { QuestionCircleOutlined } from "@ant-design/icons";
import {
  ReactFlow,
  // Controls,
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
  Connection,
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
  generateInitialNodes,
  generateInitialEdges,
  generateRoleNodeGroup,
  type StreamingLayoutConfig,
} from "./FlowData";
import type { CustomFlowNode, Requirement } from "./FlowData";
import { projectApi, conversationApi } from "@/api";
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
} from "./components/BottomToolbar/BottomToolbar.types";
// import logoImg from "@/assets/logo.svg";
// 卡槽组件导入
import { SlotNode } from "./components/SlotNode";
import { SlotDragProvider } from "./components/SlotDragProvider";
import { useSlotCardSwap } from "./hooks/useSlotCardSwap";
import type { SlotNodeData, SlotCardData } from "./types";
import { useAppContext } from "@/contexts/AppContext";
import HelpCarousel from "./components/HelpCarousel/HelpCarousel";
import { PricingModal } from "@/components";
import { getQuota } from "@/api/tenant";

const { Title, Text } = Typography;
const CDN_BASE =
  import.meta.env.VITE_CDN_BASE_URL || "https://d26rgfbarpilag.cloudfront.net";

const _DEFAULT_AVATARS = [
  "Avatar-14.png",
  "Avatar-23.png",
  "Avatar-30.png",
  "Avatar-8.png",
  "Avatar-9.png",
  "Frame_1.png",
  "Frame_11.png",
  "Frame_12.png",
  "Frame_15.png",
  "Frame_16.png",
  "Frame_17.png",
  "Frame_18.png",
  "Frame_19.png",
  "Frame_2.png",
  "Frame_21.png",
  "Frame_24.png",
  "Frame_26.png",
  "Frame_3.png",
  "Frame_4.png",
  "Frame_5.png",
  "Frame_7.png",
  "Group_9.png",
];

/** Pick a random default avatar URL. */
function randomAvatar(): string {
  const idx = Math.floor(Math.random() * _DEFAULT_AVATARS.length);
  return `${CDN_BASE}/avatars/${_DEFAULT_AVATARS[idx]}`;
}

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
  T extends Record<string, unknown> = Record<string, unknown>,
> extends Node<T> {
  // 替换原 Node<T> 为精准的 BaseNode<T>
  __domRect?: DOMRect;
}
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
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setTooltipPosition({
        // 垂直居中：节点顶部 + 节点高度/2 - 气泡高度/2
        top: rect.top + rect.height / 2 - 80, // 80是气泡框高度的一半（可根据实际调整）
        left: rect.right + 20, // 节点右侧20px
      });
    }
  }, [activeNode]);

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
        backgroundColor: "var( --color-brand-primary-lightest)",
        borderRadius: 8,
        boxShadow: "0 2px 12px rgba(0,0,0,0.1)",
        zIndex: 9999, // 确保在最上层
        pointerEvents: "auto", // 允许交互
        color: "var(--v-instruction-text-color)",
      }}
      className="triangle-left"
    >
      <div style={{ marginBottom: 12, fontWeight: 500 }}>交付标准：</div>
      <ul style={{ paddingLeft: 20, margin: 0 }}>
        {activeNode.data ? (
          <>
            {" "}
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
          color: "var(--v-instruction-text-color)",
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

/** Generate [0, 1, ..., n-1] */
function list_range(n: number): number[] {
  return Array.from({ length: n }, (_, i) => i);
}

export function TeamForm({ hideBottomToolbar = false }: { hideBottomToolbar?: boolean }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const projectIdFromUrl = searchParams.get("projectId");
  const { handleApiError } = useAppContext();
  const {
    messages = [],
    requirements: stateRequirements = [],
    conversationId: stateConversationId,
  } = (location.state || {}) as {
    messages?: Record<string, unknown>[];
    requirements?: Requirement[];
    conversationId?: number | null;
  };

  // 支持从 URL 参数或 state 获取数据
  const [requirements, setRequirements] =
    useState<Requirement[]>(stateRequirements);
  const [conversationId, setConversationId] = useState<number | null>(
    stateConversationId ?? null,
  );

  // API 状态
  const [loading, setLoading] = useState<boolean>(true);
  const [loadingPhase, setLoadingPhase] = useState<string>("初始化...");
  const [error, setError] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [, setRoleSuggestions] = useState<RoleSuggestion[]>([]);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [showPricingModal, setShowPricingModal] = useState<boolean>(false);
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

  // 注意：卡槽设计使用 HTML5 drag-and-drop，不需要 ReactFlow 的节点拖拽状态

  // React Flow 状态管理（初始化为空，API 成功后填充）
  const [nodes, setNodeList, onNodesChange] = useNodesState<CustomFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([]);
  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges],
  );

  const [isSunLoding, setIsSunLoding] = useState<boolean>(true);

  // 卡槽交换 hook
  const { swapCards } = useSlotCardSwap({
    setNodes: setNodeList as React.Dispatch<React.SetStateAction<Node[]>>,
    onSwapSuccess: (sourceSlotId, targetSlotId) => {
      console.log(`卡片交换成功: ${sourceSlotId} <-> ${targetSlotId}`);
    },
    onSwapError: (error) => {
      antMessage.error(error);
    },
  });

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

  const [isEditMode, setIsEditMode] = useState<boolean>(false);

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
  const [, setBrowseClickCount] = useState<number>(0);
  const clickTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [isAnimating, setIsAnimating] = useState<boolean>(false);
  const [isPositionReady, setIsPositionReady] = useState(false);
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
    [isEditMode],
  );
  const handleNodeClick = useCallback(
    (e: CustomEvent) => {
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
    },
    [isEditMode, handleBrowseModeClick, nodes],
  );
  // 监听节点点击事件
  useEffect(() => {
    window.addEventListener("node-click", handleNodeClick as EventListener);
    return () =>
      window.removeEventListener(
        "node-click",
        handleNodeClick as EventListener,
      );
  }, [nodes, isEditMode, handleNodeClick]); // 依赖 nodes 确保拿到最新数据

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
            },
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
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handleBrowseModeClick is defined later but stable (depends only on isEditMode)
    [requirements, totalRoles, setNodeList, setEdges, isEditMode],
  );

  // 从 team_plan 恢复流程图（跳过 SSE）
  const restoreFromTeamPlan = useCallback(
    (
      config: StreamingLayoutConfig,
      teamPlan: RoleSuggestion[],
      reqs: Requirement[],
    ) => {
      const totalCount = teamPlan.length;
      totalRolesRef.current = totalCount;
      setTotalRoles(totalCount);

      let allRoleNodes: CustomFlowNode[] = [];
      let allRoleEdges: Edge[] = [];

      for (let i = 0; i < teamPlan.length; i++) {
        const s = teamPlan[i];
        // team_plan 经过 keysToCamelCase，字段已是 camelCase
        const parentIndices: number[] =
          (s as RoleSuggestion & { parentRequirementIndices?: number[] })
            .parentRequirementIndices ??
          list_range(reqs.filter((r) => !r.type || r.type === "需求").length);

        const { nodes: roleNodes, edges: roleEdges } = generateRoleNodeGroup(
          config,
          i,
          totalCount,
          s.role,
          s.metasoAgent,
          s.libraryAgent,
          s.defaultIsMetaso,
          reqs,
          parentIndices,
          {
            isEditMode,
            onBrowseModeClick: handleBrowseModeClick,
          },
        );
        allRoleNodes = [...allRoleNodes, ...roleNodes];
        allRoleEdges = [...allRoleEdges, ...roleEdges];
      }

      setNodeList((prev) => {
        const newNodes = [...prev, ...allRoleNodes];
        setInitialNodes(newNodes);
        return newNodes;
      });
      setEdges((prev) => {
        const newEdges = [...prev, ...allRoleEdges];
        setInitialEdges(newEdges);
        return newEdges;
      });
      setMatchedRoles(totalCount);
      setRoleSuggestions(teamPlan);
      setLoading(false);
      setLoadingPhase("团队组建完成！");
      setTimeout(() => setIsSunLoding(false), 2000);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps -- handleBrowseModeClick is defined later but stable (depends only on isEditMode)
    [setNodeList, setEdges, setInitialNodes, setInitialEdges, isEditMode],
  );

  // 加载 API 数据（流式版本）
  const fetchData = useCallback(async () => {
    // 从 URL 参数加载项目（历史页面/刷新恢复）
    if (projectIdFromUrl && requirements.length === 0) {
      try {
        setLoading(true);
        setLoadingPhase("正在加载项目...");
        const proj = await projectApi.getProject(Number(projectIdFromUrl));
        setProjectId(proj.id);

        // 从 main_conversation 获取 requirements
        if (proj.mainConversation) {
          const conv = await conversationApi.getConversation(
            proj.mainConversation,
          );
          const requirementTypeMap: Record<string, Requirement["type"]> = {
            requirement: "需求",
            delivery_standard: "交付标准",
            constraint: "约束",
            preference: "偏好",
            需求: "需求",
            交付标准: "交付标准",
            约束: "约束",
            偏好: "偏好",
          };
          const convReqs: Requirement[] = (conv.requirements || []).map(
            (r) => ({
              id: String(r.id),
              content: r.content,
              type: requirementTypeMap[r.type] ?? "需求",
              deliveryStandards: (r.deliveryStandards || []).map((ds) =>
                typeof ds === "string"
                  ? ds
                  : (ds as { content: string }).content,
              ),
            }),
          );
          if (convReqs.length > 0) {
            setRequirements(convReqs);
            setConversationId(conv.id);
          }

          // 初始化布局
          const config: StreamingLayoutConfig = {
            flowId: "flow1",
            baseX: 600,
            baseY: 100,
            roleSpacing: 450,
            reqSpacing: 200,
          };
          layoutConfigRef.current = config;

          const initNodes = generateInitialNodes(config, convReqs);
          const initEdges = generateInitialEdges(config, convReqs);
          setInitialNodes(initNodes);
          setInitialEdges(initEdges);
          setNodeList(initNodes);
          setEdges(initEdges);

          // 如果有 team_plan，直接恢复；否则走 SSE
          if (proj.teamPlan && proj.teamPlan.length > 0) {
            restoreFromTeamPlan(config, proj.teamPlan, convReqs);
            return;
          }

          // 无 team_plan，走 SSE
          setLoadingPhase("正在连接 AI 服务...");
          const controller = projectApi.suggestAgentsStream(
            proj.id,
            {},
            handleSSEEvent,
            (error) => {
              setError(error.message || "流式加载失败，请重试");
              setLoading(false);
            },
          );
          abortControllerRef.current = controller;
          return;
        }

        setError("项目没有关联对话，无法加载需求数据");
        setLoading(false);
        return;
      } catch (err: unknown) {
        handleApiError(err);
        setError((err instanceof Error ? err.message : null) || "加载项目失败");
        setLoading(false);
        return;
      }
    }

    if (!requirements || requirements.length === 0) {
      setError("未获取到需求数据，请返回首页重新输入需求");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setLoadingPhase("正在创建项目...");

      // 1. 复用 conversation 已关联的 project，或创建新项目
      //
      // chat-stream 自动建 Project 时只设 Project.main_conversation (OneToOne)
      // 反向指向 Conversation，并不会写入 Conversation.project (ForeignKey)，
      // 所以这里必须看 backend 在 2026-05-14 加的 linkedProjectId（两条关系
      // 取并集）。只看 conv.project 会漏掉自动创建的 project，触发后端
      // OneToOne 唯一约束 400。createProject 内部也做 409→existing fallback。
      let currentProjectId: number | null = null;
      if (conversationId) {
        try {
          const conv = await conversationApi.getConversation(conversationId);
          const boundProjectId =
            conv.linkedProjectId ??
            (typeof conv.project === "number"
              ? conv.project
              : conv.project
                ? (conv.project as unknown as { id: number }).id
                : null);
          if (boundProjectId) {
            currentProjectId = boundProjectId;
            await projectApi.updateProject(currentProjectId, {
              phase: "team_building",
              description: requirements.map((r) => r.content).join("\n"),
            });
          }
        } catch {
          // Fallback to creating new project
        }
      }
      if (!currentProjectId) {
        const project = await projectApi.createProject({
          name: `项目 ${Date.now()}`,
          description: requirements.map((r) => r.content).join("\n"),
          phase: "team_building",
          mainConversation: conversationId || undefined,
        });
        currentProjectId = project.id;
      }
      setProjectId(currentProjectId);

      // 检查项目是否已有 team_plan（刷新恢复场景）
      const proj = await projectApi.getProject(currentProjectId);
      const config: StreamingLayoutConfig = {
        flowId: "flow1",
        baseX: 600,
        baseY: 100,
        roleSpacing: 450,
        reqSpacing: 200,
      };
      layoutConfigRef.current = config;

      // 2. 生成初始节点（根节点 + 需求节点）
      const initialNodes = generateInitialNodes(config, requirements);
      const initialEdges = generateInitialEdges(config, requirements);

      setInitialNodes(initialNodes);
      setInitialEdges(initialEdges);
      setNodeList(initialNodes);
      setEdges(initialEdges);

      // 3. 如果有 team_plan，直接恢复
      if (proj.teamPlan && proj.teamPlan.length > 0) {
        restoreFromTeamPlan(config, proj.teamPlan, requirements);
        return;
      }

      setLoadingPhase("正在连接 AI 服务...");

      // 4. 启动 SSE 流式加载（后端从数据库读取 requirements）
      const controller = projectApi.suggestAgentsStream(
        currentProjectId!,
        {},
        handleSSEEvent,
        (error) => {
          setError(error.message || "流式加载失败，请重试");
          setLoading(false);
        },
      );

      abortControllerRef.current = controller;
    } catch (err: unknown) {
      handleApiError(err);
      console.log("err", err);
      if (err instanceof Error) {
        // 已由 handleApiError 统一处理 UI，不再通过 context 传递
        // setProjectError(err?.message);
        // navigate("/"); // 不传递 state
      }
      // setError((err instanceof Error ? err.message : null) || "加载失败，请重试");
      // setLoading(false);
    }
  }, [
    requirements,
    messages,
    projectIdFromUrl,
    setNodeList,
    setEdges,
    handleSSEEvent,
    restoreFromTeamPlan,
    conversationId,
  ]);

  // 启动项目执行 — 立即跳转，API 调用由 MonitoringPage 的 useLaunchSequence 接管
  const handleStartProject = useCallback(async () => {
    if (isStarting || !projectId) return;

    setIsStarting(true);
    try {
      // Pre-flight balance check: if the tenant is overdrawn, surface
      // the PricingModal at button-click instead of letting confirm-team
      // reject later (server-side gate is the authoritative backstop).
      // If getQuota itself fails (network/5xx), fall through — server gate
      // will catch real overdrafts.
      //
      // Branch context: On aliyun this is the primary UX-side defense
      // (this page is the main team-confirmation flow). On beta, the
      // TeamFormTree component and /teamFormTree route were removed;
      // the pre-flight moved upstream to HomeV2 CouplingModule's
      // "确认开始" button (see specs/2026-05-16-coupling-confirm-
      // balance-gate-design.md). If aliyun ever adopts the HomeV2
      // flow, this gate should move accordingly.
      let quota = null;
      try {
        quota = await getQuota();
      } catch {
        // intentional fallthrough; rely on server gate
      }
      if (quota && !quota.hasBalance) {
        setShowPricingModal(true);
        return;
      }

      // 从当前节点状态读取主槽位卡片数据（纯内存操作）
      const primarySlots = nodes.filter(
        (n) =>
          n.type === "slot" &&
          (n.data as SlotNodeData | undefined)?.isPrimarySlot,
      );
      const slotCards = primarySlots
        .map((slot) => (slot.data as SlotNodeData)?.card)
        .filter((card): card is SlotCardData => !!card && !!card._role);

      if (slotCards.length === 0) {
        antMessage.error("请至少选择一个 Agent");
        return;
      }

      const requirementText = requirements.map((r) => r.content).join("\n");

      // 立即跳转，将启动所需数据通过 state 传递
      navigate(`/monitoring/${projectId}`, {
        state: {
          messages,
          requirements,
          projectId,
          launchData: {
            slotCards,
            conversationId,
            requirementText,
          },
        },
      });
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
    nodes,
  ]);

  // 组件卸载时取消 SSE 连接
  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional mount-only effect; fetchData should not trigger re-fetch on dep changes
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
  const ParentAgentNode: React.FC<NodeProps<CustomFlowNode>> = ({
    id,
    data,
  }) => {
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
          .map((node) => {
            // 重置其他父节点的展开状态
            if (
              typeof node === "object" &&
              node !== null &&
              "level" in node &&
              ["5", "5.1", "6"].includes(String(node.level)) // 兼容 number/string 类型
            ) {
              const customNode = node as CustomFlowNode;
              if (
                (customNode.id !== id && customNode.level === 5) ||
                (customNode.id !== id && customNode.level === 5.1) ||
                (customNode.id !== id && customNode.level === 6)
              ) {
                return {
                  ...node,
                  data: {
                    ...customNode,
                    expanded: false, // 重置展开状态为 false,
                  },
                  className:
                    (
                      node.className?.replace("custom-card-border", "") +
                      " custom-card-node"
                    ).trim() || "custom-card-node",
                };
              }
            }
            return node;
            // level=5是父节点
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
          position: { x: childXPositions[i], y: parentY + childYOffset + 200 },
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
          tags: suggestion?.metasoAgent.tags,
          domains: suggestion?.metasoAgent.domains,
          metasoSpec: suggestion?.metasoAgent,
          limit: 3,
        });
        const candidates = response.candidates;

        const childNodes = candidates.map((candidate, i) => ({
          id: `${id}-child-${i}`,
          type: "card",
          data: {
            avatar: candidate.avatar || randomAvatar(),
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
    ]);
    const isMetaso = data.isMetaso ?? false;
    const buttonText =
      ((data as Record<string, unknown>).buttonText as string) ?? "了解更多";
    const hasChild = Boolean((data as Record<string, unknown>).hasChild);
    const getTags = (): string[] => {
      // 第一步：校验 _roleSuggestion 是合法的 RoleSuggestion 类型
      if (
        typeof data._roleSuggestion !== "object" ||
        data._roleSuggestion === null ||
        !("metasoAgent" in data._roleSuggestion)
      ) {
        return [];
      }

      // 第二步：断言为 RoleSuggestion，安全访问 metasoAgent
      const roleSuggestion = data._roleSuggestion as RoleSuggestion;
      // 第三步：校验 metasoAgent 是合法对象且包含 tags 数组
      if (
        typeof roleSuggestion.metasoAgent !== "object" ||
        roleSuggestion.metasoAgent === null ||
        !Array.isArray(roleSuggestion.metasoAgent.tags)
      ) {
        return [];
      }

      // 过滤非字符串标签，返回合法数据
      return roleSuggestion.metasoAgent.tags.filter(
        (tag) => typeof tag === "string",
      );
    };
    const tags = getTags(); // 执行函数，得到 string[] 类型的数组
    const description = (() => {
      // 校验是否为合法字符串，排除空对象/非字符串类型
      if (typeof data.description === "string" && data.description.trim()) {
        return data.description;
      }
      return ""; // 兜底默认文本
    })();
    const content = data.content ?? "";
    const agentTitle = (() => {
      // 排除空对象、非字符串类型，仅保留合法字符串
      if (
        typeof data.title === "string" &&
        data.title.trim() &&
        Object.prototype.toString.call(data.title) !== "[object Object]"
      ) {
        return data.title;
      }
      return "专属密塔Agent"; // 兜底默认名称
    })();
    const renderPrice = (() => {
      try {
        const priceVal = (data as Record<string, unknown>).price;
        // 数字转字符串，空对象/非数字字符串兜底
        if (typeof priceVal === "number" && !isNaN(priceVal)) {
          return `${priceVal}元`;
        } else if (typeof priceVal === "string" && priceVal.trim()) {
          return priceVal;
        }
        return "0元";
      } catch {
        return "0元";
      }
    })();
    const renderSubtitle = (() => {
      try {
        const subtitleVal = (data as Record<string, unknown>).subtitle;
        // 仅保留非空字符串，其他情况用默认值
        if (typeof subtitleVal === "string" && subtitleVal.trim()) {
          return subtitleVal;
        }
        return "Powered By META SOTA";
      } catch {
        return "Powered By META SOTA";
      }
    })();
    const getValidAvatarUrl = (): string => {
      try {
        // 排除空对象（转字符串后是 "[object Object]"）、非字符串、空字符串
        const avatarVal = String(data.avatar);
        return avatarVal === "[object Object]" || !avatarVal.trim()
          ? ""
          : avatarVal;
      } catch {
        return "";
      }
    };

    // 3. 安全获取 alt 文本（避免 title 也是空对象）
    const getAvatarAlt = (): string => {
      try {
        const titleVal = String(data.title);
        return titleVal === "[object Object]" || !titleVal.trim()
          ? "用户头像"
          : titleVal;
      } catch {
        return "用户头像";
      }
    };

    const avatarUrl = getValidAvatarUrl();
    const avatarAlt = getAvatarAlt();
    //  const nodeClassName = isMetaso
    //   ? 'parent-agent-node metaso-node'
    //   : 'parent-agent-node';
    return (
      <div className="left-card">
        {isMetaso && (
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
                  <img src={avatarUrl} alt={avatarAlt} />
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
                  {agentTitle}
                </Title>
              </div>
              <div>
                {data.isMetaso ? (
                  <div style={{ marginLeft: "-40px", color: "#C7FFFE" }}>
                    <br />{" "}
                    <img
                      src={treeIcon}
                      alt="Logo"
                      className="tree-icon-image"
                    />
                    <span className="tree-span">{renderSubtitle}</span>{" "}
                    <img
                      src={treeIcon}
                      alt="Logo"
                      className="tree-icon-image"
                    />
                  </div>
                ) : (
                  <Text style={{ color: "#94a3b8", marginLeft: "30px" }}>
                    {renderPrice}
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
                    {agentTitle}」完成。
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
                      <div style={{ marginTop: "10px" }}>{description}</div>
                    </Text>
                  ) : data.content ? (
                    <Text style={{ color: "#C7FFFE", marginTop: "10px" }}>
                      <div style={{ marginTop: "10px" }}>
                        {content as React.ReactNode}
                      </div>
                    </Text>
                  ) : (
                    <div className="container-str">
                      {tags
                        .slice(0, 5) // 最多显示5个标签
                        .map((skill: string, idx: number) => (
                          <Button
                            key={idx} // 临时用索引作为key，建议优先用 skill 唯一值
                            className={`btn-str ${isMetaso ? "exclussive-btn-str" : "custom-btn-str"}`}
                          >
                            {skill}
                          </Button>
                        ))}
                    </div>
                  )}
                  <div style={{ display: "flex", justifyContent: "center" }}>
                    <Button className="marquee-btn" onClick={handelKnowMore}>
                      {buttonText}
                    </Button>
                  </div>
                  {hasChild && (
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
  }) => {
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
        if (!loading) {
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
        }
      },
      [id, reactFlowInstance, isEditMode, onBrowseModeClick],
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
          <span>{String(data.label || "")}</span>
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

  // 槽位节点包装器 - 用于卡槽设计
  const SlotNodeWrapper: React.FC<NodeProps> = (props) => {
    return (
      <SlotNode
        {...props}
        isEditMode={isEditMode}
        isSunLoading={isSunLoding}
        onBrowseModeClick={handleBrowseModeClick}
        onChangeAgent={handleChangeAgent}
        onSwapCards={swapCards}
      />
    );
  };

  const nodeTypes: NodeTypes = {
    text: TextNodeWrapper,
    card: ParentAgentNode,
    business: BusinessNodeWrapper,
    slot: SlotNodeWrapper,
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
              const tagsId = `${hoveredNode.flowId}-tags-${roleIndex}`;
              const cardId = `${hoveredNode.flowId}-card-${roleIndex}`;
              relatedNodeIds.add(tagsId);
              relatedNodeIds.add(cardId);

              // 角色到标签、标签到卡片的边
              edges.forEach((e) => {
                if (
                  (e.source === edge.target && e.target === tagsId) ||
                  (e.source === tagsId && e.target === cardId)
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
          const tagsId = `${hoveredNode.flowId}-tags-${roleIndex}`;
          const cardId = `${hoveredNode.flowId}-card-${roleIndex}`;
          relatedNodeIds.add(tagsId);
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
            // 角色 -> 标签
            if (edge.source === hoveredNodeId && edge.target === tagsId) {
              relatedEdgeIds.add(edge.id);
            }
            // 标签 -> 卡片
            if (edge.source === tagsId && edge.target === cardId) {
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
    const baseStyle = getNodeStyle(
      (node as CustomFlowNode | undefined)?.level ?? 0,
    );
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
  }, [navigate, messages, requirements, location]);

  const handleResetCanvas = useCallback(() => {
    setActiveNode(null); //气泡框消失
    if (initialNodes.length === 0) {
      antMessage.warning("没有初始状态可重置");
      return;
    }

    // 重置节点到初始位置和状态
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
          hasChild: true, // 这里确保 hasChild 为 true，这样链接才会显示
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

    // 自动适配视图
    if (reactFlowInstance.current) {
      setTimeout(() => {
        reactFlowInstance.current?.fitView({
          padding: 0.1,
          duration: 300,
        });
      }, 100);
    }

    // antMessage.success("画布已重置到初始状态");
  }, [initialNodes, initialEdges, setNodeList, setEdges]);

  // 监听 ReactFlow 的缩放变化
  const handleZoomChange = useCallback((transform: unknown) => {
    if (
      typeof transform === "object" && // 确保是对象类型
      transform !== null && // 排除 null（typeof null === 'object'）
      "zoom" in transform && // 确保包含 zoom 属性
      typeof (transform as Record<string, unknown>).zoom === "number" // 确保 zoom 是数字
    ) {
      const currentZoom = (transform as { zoom: number }).zoom;
      const minZoom = 0.1;
      const maxZoom = 2.0;
      const percentage = ((currentZoom - minZoom) / (maxZoom - minZoom)) * 100;
      setZoomPercentage(Math.max(0, Math.min(100, Math.round(percentage))));
    }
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
  const getModelSwitchPosition = useCallback(() => {
    if (!bottomToolbarRef.current || !isMaskVisible) return;

    const rect = bottomToolbarRef.current.getModelSwitchRect();
    if (rect) {
      // 添加一些容错判断
      if (rect.width > 0 && rect.height > 0) {
        setModelSwitchPosition({
          top: rect.top,
          left: rect.left,
          width: rect.width,
          height: rect.height,
        });
        setIsPositionReady(true);
      }
    }
  }, [isMaskVisible]);

  useEffect(() => {
    // 完全禁用引导动画
    if (!isMaskVisible) {
      setIsAnimating(false);
    }
    // 不再触发动画
  }, [isMaskVisible]);

  // 整体模式切换
  const changeModel = useCallback(
    (model: ToolModelType) => {
      // 如果在动画期间点击，直接返回
      if (isAnimating) return;

      if (model === "view") {
        setIsEditMode(false);
        setBrowseClickCount(0);
      }

      if (model === "edit") {
        setIsEditMode(true);
        setIsMaskVisible(false);
        setBrowseClickCount(0);
        setIsAnimating(false);
      }
    },
    [isAnimating],
  );

  useEffect(() => {
    const updatePosition = () => {
      if (isMaskVisible) {
        getModelSwitchPosition();
      }
    };

    window.addEventListener("resize", updatePosition);
    window.addEventListener("orientationchange", updatePosition);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("orientationchange", updatePosition);
    };
  }, [isMaskVisible, getModelSwitchPosition]);

  useEffect(() => {
    if (!bottomToolbarRef.current || !isMaskVisible) return;

    const toolbarElement = document.querySelector(".bottom-toolbar-container");
    if (!toolbarElement) return;

    const resizeObserver = new ResizeObserver(() => {
      // 延迟一点时间确保DOM完全渲染
      setTimeout(getModelSwitchPosition, 50);
    });

    resizeObserver.observe(toolbarElement);

    return () => {
      resizeObserver.disconnect();
    };
  }, [isMaskVisible, getModelSwitchPosition]);

  useEffect(() => {
    if (isMaskVisible) {
      // 延迟获取位置，确保DOM已经渲染
      const timer = setTimeout(() => {
        getModelSwitchPosition();
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [isMaskVisible, getModelSwitchPosition]);

  useEffect(() => {
    getModelSwitchPosition();
    // console.log("useEffect isEditMode:", isEditMode);
    if (!isEditMode) {
      setShowFloatingModelSwitch(true);
    } else {
      setShowFloatingModelSwitch(false);
    }
  }, [loading, isEditMode, getModelSwitchPosition]);

  // 处理"换一个Agent"点击 - 展开子槽位
  const handleChangeAgent = useCallback(
    async (slotId: string, groupId: string) => {
      console.log(`换一个 Agent: slotId=${slotId}, groupId=${groupId}`);

      // 1. 获取当前槽位节点
      const parentSlot = nodes.find((n) => n.id === slotId);
      if (!parentSlot) return;

      const parentData = parentSlot.data as SlotNodeData;
      // 如果已经展开，不重复展开
      if (parentData.isExpanded) return;

      const { x: parentX, y: parentY } = parentSlot.position;

      // 2. 收起其他组的子槽位，清理其他展开的节点
      setNodeList((prev) =>
        prev
          .map((node: CustomFlowNode) => {
            const nodeData = node.data as SlotNodeData | undefined;
            // 重置其他槽位的展开状态
            if (
              node.type === "slot" &&
              node.id !== slotId &&
              nodeData?.isExpanded
            ) {
              return {
                ...node,
                data: {
                  ...node.data,
                  isExpanded: false,
                  slotState: "locked",
                },
              };
            }
            return node;
          })
          .filter((node) => {
            // 保留非子槽位，或者当前组的子槽位
            if (!node.id.includes("-child-")) return true;
            const nodeData = node.data as SlotNodeData | undefined;
            return nodeData?.groupId === groupId;
          }),
      );

      // 移除其他组的子槽位边
      setEdges((prev) =>
        prev.filter((edge) => {
          if (!edge.target.includes("-child-")) return true;
          return edge.target.includes(slotId);
        }),
      );

      // 3. 标记当前槽位为展开状态
      setNodeList((prev) =>
        prev.map((node) =>
          node.id === slotId
            ? {
                ...node,
                data: {
                  ...node.data,
                  isExpanded: true,
                  slotState: "unlocked",
                },
              }
            : node,
        ),
      );

      // 4. 计算子槽位位置
      const childXOffset = 500;
      const childXPositions = [
        parentX - childXOffset,
        parentX,
        parentX + childXOffset,
      ];
      const childYOffset = 280;

      // 5. 获取角色和建议数据
      const card = parentData.card;
      const role = card?._role;
      const suggestion = card?._roleSuggestion;

      // 6. 创建子槽位（先创建空槽位或加载中状态）
      const createChildSlots = (
        candidates?: Array<{
          agentId?: string | number;
          isMetaso?: boolean;
          name: string;
          avatar?: string;
          costPerMin?: number;
          totalScore?: number;
          detail?: string;
          duty?: string;
        }>,
      ) => {
        const childSlots: CustomFlowNode[] = [0, 1, 2].map((i) => {
          const candidate = candidates?.[i];
          const childSlotId = `${slotId}-child-${i}`;

          const childCard: SlotCardData | null = candidate
            ? {
                cardId: `${childSlotId}-card`,
                avatar: candidate.avatar || randomAvatar(),
                title: candidate.name,
                price: candidate.costPerMin
                  ? `¥${candidate.costPerMin}/分钟`
                  : candidate.totalScore
                    ? `评分: ${candidate.totalScore.toFixed(1)}`
                    : "",
                description: candidate.detail || candidate.duty,
                isMetaso: candidate.isMetaso ?? false,
                buttonText: "了解更多",
                _role: role,
                _roleSuggestion: suggestion || undefined,
                _agentId: candidate.agentId,
              }
            : {
                cardId: `${childSlotId}-card`,
                avatar: "",
                title: `候选 Agent ${i + 1}`,
                price: "",
                isMetaso: false,
                buttonText: "了解更多",
              };

          const childSlotData: SlotNodeData = {
            slotId: childSlotId,
            slotState: "unlocked",
            slotIndex: i,
            card: childCard,
            groupId,
            isPrimarySlot: false,
            isDropTarget: false,
            isExpanded: false,
          };

          return {
            id: childSlotId,
            type: "slot",
            position: { x: childXPositions[i], y: parentY + childYOffset },
            originalPosition: {
              x: childXPositions[i],
              y: parentY + childYOffset,
            },
            data: childSlotData,
            flowId:
              ((parentSlot as Record<string, unknown> | undefined)
                ?.flowId as string) || "",
            level: 6,
            isVisible: true,
            className: "custom-slot-child",
            draggable: false,
          } as CustomFlowNode;
        });

        const childEdges: Edge[] = childSlots.map((child) => ({
          id: `edge-${slotId}-${child.id}`,
          source: slotId,
          target: child.id,
          type: "custom",
          style: {
            stroke: "var(--color-bg-flow-conn)",
            strokeWidth: 2,
            strokeDasharray: "5 5",
          },
        }));

        // 合并添加子槽位和解锁操作到同一个状态更新，避免 React 批处理导致的状态不同步
        setNodeList((prev) => {
          // 先解锁组内所有现有槽位
          const updatedNodes = prev.map((node) => {
            if (
              node.type === "slot" &&
              (node.data as SlotNodeData)?.groupId === groupId
            ) {
              return {
                ...node,
                data: {
                  ...node.data,
                  slotState: "unlocked",
                },
              };
            }
            return node;
          });
          // 添加新的子槽位（已经是 unlocked 状态）
          return [...updatedNodes, ...childSlots];
        });
        setEdges((prev) => [...prev, ...childEdges]);
      };

      // 7. 调用 API 获取候选 Agent
      if (!projectId || !role) {
        // 无 projectId 或 role，使用兜底逻辑
        createChildSlots();
        return;
      }

      try {
        const response = await projectApi.rankAgents(projectId, {
          role,
          tags: suggestion?.metasoAgent.tags,
          domains: suggestion?.metasoAgent.domains,
          metasoSpec: suggestion?.metasoAgent,
          limit: 3,
        });
        createChildSlots(response.candidates);
      } catch (error) {
        handleApiError(error);
        console.error("获取候选 Agent 失败:", error);
        // API 失败使用兜底逻辑
        createChildSlots();
      }
    },
    [nodes, setNodeList, setEdges, projectId],
  );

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
        {/* 问号按钮 */}
        <div className="help-button-contianer">
          <Button
            type="primary"
            shape="circle"
            className="help-btn"
            size="large"
            icon={<QuestionCircleOutlined />}
            onClick={() => setShowInstruction((prev) => !prev)}
          />
        </div>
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
          <SlotDragProvider onSwapCards={swapCards}>
            <ReactFlow
              nodes={styledNodes}
              edges={styledEdges}
              onNodesChange={onNodesChange}
              onEdgesChange={onEdgesChange}
              onConnect={onConnect}
              onInit={onInit}
              onNodeMouseEnter={onNodeMouseEnter}
              onNodeMouseLeave={onNodeMouseLeave}
              onPaneClick={() => setActiveNode(null)}
              connectionLineStyle={connectionLineStyle}
              connectionLineType={ConnectionLineType.SmoothStep}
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
              {/* <Controls /> */}
              {/* 气泡基于 Portal 渲染，避免被流程图容器截断 */}

              {activeNode && (
                <DeliveryTooltip
                  activeNode={activeNode}
                  onClose={onCloseDeliveryTooltip}
                />
              )}
            </ReactFlow>
          </SlotDragProvider>
        </div>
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
              className="mask-fade-in"
            />

            {/* 悬浮的模式切换按钮 - 在遮罩层之上 */}
            {showFloatingModelSwitch &&
              modelSwitchPosition &&
              isPositionReady && (
                <div
                  ref={floatingModelSwitchRef}
                  style={{
                    position: "fixed",
                    top: `${modelSwitchPosition.top}px`,
                    left: `${modelSwitchPosition.left}px`,
                    width: `${modelSwitchPosition.width}px`,
                    height: `${modelSwitchPosition.height}px`,
                    zIndex: 10001,
                    pointerEvents: isAnimating ? "none" : "auto",
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    ...(modelSwitchPosition.top <= 0 && {
                      top: "calc(100vh - 120px)",
                      left: "50%",
                      transform: "translateX(-50%)",
                    }),
                  }}
                >
                  <ModelSwitch
                    model={isEditMode ? "edit" : "view"}
                    onModelChange={changeModel}
                    style={{
                      position: "relative",
                      zIndex: 1,
                      width: "100%",
                      height: "100%",
                      opacity: isAnimating ? 0.95 : 1,
                      transition: "all 0.3s ease",
                    }}
                  />
                </div>
              )}
          </>
        )}

        {!hideBottomToolbar && (
          <>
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
          </>
        )}
        {/* 帮助走马灯 */}
        <HelpCarousel
          visible={showInstruction}
          onClose={() => setShowInstruction(false)}
        />
        {/* 余额不足弹窗：预检发现 hasBalance=false 时展示，引导充值 */}
        {showPricingModal && (
          <PricingModal handleShowModal={() => setShowPricingModal(false)} />
        )}
      </Layout>
    </ReactFlowProvider>
  );
}
export const TeamFormTree = ({ hideBottomToolbar = false }: { hideBottomToolbar?: boolean }) => (
  <ReactFlowProvider>
    <div style={{ width: "100vw", height: "100vh" }}>
      <TeamForm hideBottomToolbar={hideBottomToolbar} />
    </div>
  </ReactFlowProvider>
);

export default TeamFormTree;
