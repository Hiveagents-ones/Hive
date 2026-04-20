import { useState, useEffect, useRef, useMemo } from "react";
import {
  Card,
  Row,
  Progress,
  Typography,
  Drawer,
  Avatar,
  Statistic,
  Badge,
  Popover,
  Collapse,
  Spin,
} from "antd";
import {
  DownOutlined,
  UpOutlined,
  BellOutlined,
  DoubleRightOutlined,
} from "@ant-design/icons";

import CountUp from "react-countup";
import { cn } from "@/lib/utils";
import folderPart1 from "../../assets/folder-part1.png";
import folderPart2 from "../../assets/folder-part2.png";
import notebook from "../../assets/notebook.png";
import pen from "../../assets/pen.png";
import file from "../../assets/file.png";
import { NotificationPanel } from "@/components/NotificationPanel";
import { useNotifications } from "@/hooks/useNotifications";
import Work from "@/pages/Work/Work";
import WorkPreview from "@/pages/Work/WorkPreview";
import { projectApi } from "@/api";
import type { TeamMember, ProjectStats, MemberStatus } from "@/api";
import type { ProgressProps, StatisticProps } from "antd";
import type {
  ExecutionProgressEvent,
  AgentEvent,
  ArtifactEvent,
  ExecutionStatus,
  ToolEvent,
  TaskBoardEvent,
  CollaborationEvent,
  TopologyResponse,
  TopologyNode,
  RoundCompletedEvent,
  RequirementChangedEvent,
  FiletreeUpdatedEvent,
} from "@/api/execution";
import type { AgentStatusType } from "@/hooks/useExecutionStream";
import type {
  ProjectDemandItemProps,
  RequirementStatusItem,
  RequirementStatus,
  DeliveryStandardStatusItem,
  AcceptanceMap,
  RequirementAcceptanceResult,
} from "@/type/projectMonitoring";
import {
  getExecutionRound,
  getExecutionTopology,
  listExecutionRounds,
} from "@/api/execution";
import type { ExecutionRound } from "@/api/execution";
import { getRequirements } from "@/api/requirement";
import type { Requirement as ApiRequirement } from "@/api/types";
import Loading from "@/components/Loading/Loading";
import "./ProjectMonitoring.css";
import { useAppContext } from "@/contexts/AppContext";
import demandItemIcon from "@/assets/demand-item-icon.png";
import demandBg from "@/assets/demand-bg.png";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  projectDemandList,
  // projectDemandTabList,
} from "@/data/MockProjectMonitoring";
import { useDarkModeValue } from "@/hooks/useDarkMode";
import { BorderBeam } from "@/components/BorderBeam/BorderBeam";
import PageTransition from "@/components/PageTransition/PageTransition";
import ProjectFlowChart from "./ProjectFlowChart";

const { Text, Title } = Typography;
const formatter: StatisticProps["formatter"] = (value) => (
  <CountUp end={value as number} separator="," />
);

/**
 * 实时计时器格式化器 - 用于运行时间显示
 * 使用较短的动画时长，适合每秒更新
 */
const timerFormatter: StatisticProps["formatter"] = (value) => (
  <CountUp
    end={value as number}
    duration={0.3}
    preserveValue={true}
    useEasing={false}
  />
);

/**
 * 计算从开始时间到现在的经过时间
 */
function calculateElapsedTime(
  startedAt: string | null,
  completedAt: string | null,
): {
  hours: number;
  minutes: number;
  seconds: number;
} {
  if (!startedAt) {
    return { hours: 0, minutes: 0, seconds: 0 };
  }

  const startTime = new Date(startedAt).getTime();
  const endTime = completedAt ? new Date(completedAt).getTime() : Date.now();
  const elapsedMs = Math.max(0, endTime - startTime);

  const totalSeconds = Math.floor(elapsedMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return { hours, minutes, seconds };
}

const twoColors: ProgressProps["strokeColor"] = {
  "0%": "#51ffff",
  "100%": "#44d187",
};

/**
 * 检测 acceptance_map 是否为整体验收结果格式
 */
function isOverallAcceptanceFormat(
  acceptanceMap: AcceptanceMap | null,
): boolean {
  if (!acceptanceMap) return false;
  return (
    "status" in acceptanceMap ||
    "score" in acceptanceMap ||
    "passed" in acceptanceMap
  );
}

/**
 * v112: 返回 parent 自身以及所有以 `${parentId}.` 开头的 sub-id key。
 * Backend 在 v112 中把一个 requirement 拆为 req-X.a / req-X.b / req-X.c 等
 * sub-id，但 frontend requirements 列表仍使用 parent id（req-X）。
 * 这个 helper 用于把 sub-id 状态 roll up 到 parent 展示。
 */
function collectSubIds(parentId: string, allKeys: string[]): string[] {
  const prefix = parentId + ".";
  const subs = allKeys.filter((k) => k.startsWith(prefix));
  return [parentId, ...subs];
}

/**
 * v112: 聚合 sub-id 验收结果到 parent RequirementAcceptanceResult。
 * 规则：
 *   - 任一 sub 为 null/undefined → 当作不存在跳过
 *   - 至少有一个存在的 sub 数据才返回聚合值（否则返回 null 表示无数据）
 *   - is_passed = 所有存在的 sub 都 passed
 *   - pass_rate = 平均
 *   - criteria_results = 所有 sub 的 criteria 合并（保持原顺序）
 */
function aggregateAcceptance(
  parentId: string,
  acceptanceMap: AcceptanceMap | null,
): RequirementAcceptanceResult | null {
  if (!acceptanceMap) return null;
  const keys = collectSubIds(parentId, Object.keys(acceptanceMap));
  const results: RequirementAcceptanceResult[] = [];
  for (const k of keys) {
    const r = acceptanceMap[k];
    if (r && typeof r === "object" && "is_passed" in r) {
      results.push(r);
    }
  }
  if (results.length === 0) return null;
  const allPassed = results.every((r) => r.is_passed);
  const avgRate =
    results.reduce((acc, r) => acc + (r.pass_rate ?? 0), 0) / results.length;
  const merged: RequirementAcceptanceResult = {
    is_passed: allPassed,
    pass_rate: avgRate,
    criteria_results: results.flatMap((r) => r.criteria_results ?? []),
  };
  return merged;
}

/**
 * v112: 聚合 sub-id 状态到 parent。
 * 规则：
 *   - 无任何 sub 数据 → 'pending'
 *   - 任一 sub failed → 'failed'
 *   - 全部 passed/merged → 'passed'
 *   - 任一 sub running/coding/merging → 对应进行中状态
 *   - 其他 → 'pending'
 */
function aggregateReqStatus(
  parentId: string,
  statusMap: Record<string, RequirementStatus>,
): RequirementStatus | null {
  const keys = collectSubIds(parentId, Object.keys(statusMap));
  const statuses: RequirementStatus[] = [];
  for (const k of keys) {
    const s = statusMap[k];
    if (s) statuses.push(s);
  }
  if (statuses.length === 0) return null;
  if (statuses.some((s) => s === "failed")) return "failed";
  if (statuses.every((s) => s === "passed" || s === "merged")) return "passed";
  if (statuses.some((s) => s === "coding")) return "coding";
  if (statuses.some((s) => s === "merging")) return "merging";
  if (statuses.some((s) => s === "in_progress" || s === "code_complete")) {
    return "in_progress";
  }
  return "pending";
}

/**
 * v112: 从 nodeStatuses（SSE 细分节点状态）里聚合 sub-id 到 parent。
 */
function aggregateNodeStatus(
  parentId: string,
  nodeStatuses: Record<string, string>,
): string | null {
  const keys = collectSubIds(parentId, Object.keys(nodeStatuses));
  const statuses = keys.map((k) => nodeStatuses[k]).filter(Boolean);
  if (statuses.length === 0) return null;
  if (statuses.some((s) => s === "failed")) return "failed";
  if (statuses.every((s) => s === "merged" || s === "code_complete")) {
    // Prefer strongest terminal state
    return statuses.includes("merged") ? "merged" : "code_complete";
  }
  if (statuses.some((s) => s === "merging")) return "merging";
  if (statuses.some((s) => s === "coding")) return "coding";
  return statuses[0];
}

/**
 * 从 topology 数据中推导每个需求的状态
 * 利用 subtask 节点的 parent_reqs 字段映射到需求 ID，
 * 再根据子节点状态推导父需求状态。
 */
function deriveReqStatusFromTopology(
  topologyData: TopologyResponse | null | undefined,
): Record<string, RequirementStatus> {
  const result: Record<string, RequirementStatus> = {};
  if (!topologyData) return result;

  // 收集 exec 阶段的子任务节点
  const execStage = topologyData.pipeline.find((s) => s.id === "exec");
  const subtaskNodes: TopologyNode[] = execStage?.nodes ?? [];

  // v112: parent_reqs 可能是 sub-id (req-57.a) 或 parent id (req-57)。
  // 这里统一 normalize 到 parent id，让 UI 只看 parent 聚合状态。
  const normalizeReqId = (rid: string): string => {
    const dot = rid.indexOf(".");
    return dot > 0 ? rid.slice(0, dot) : rid;
  };

  // 构建 reqId → children 映射（使用 parent id 作为 key）
  const reqChildMap: Record<string, TopologyNode[]> = {};
  for (const n of subtaskNodes) {
    for (const rid of n.parent_reqs ?? []) {
      const pid = normalizeReqId(rid);
      if (!reqChildMap[pid]) reqChildMap[pid] = [];
      reqChildMap[pid].push(n);
    }
  }

  // 同时处理 requirements 顶层节点（如果有的话）
  const reqNodes = topologyData.requirements ?? [];
  const allReqIds = new Set<string>();
  for (const r of reqNodes) allReqIds.add(normalizeReqId(r.id));
  for (const rid of Object.keys(reqChildMap)) allReqIds.add(rid);

  for (const rid of allReqIds) {
    const children = reqChildMap[rid] ?? [];
    // 如果有 requirement 顶层节点且有显式状态，也纳入判断
    // v112: reqNode.id 可能含 sub-id 后缀，比较时也 normalize
    const reqNode = reqNodes.find((r) => normalizeReqId(r.id) === rid);

    if (children.length === 0 && reqNode) {
      // 没有子任务，直接使用 requirement 节点本身状态
      result[rid] = mapTopologyStatusToReqStatus(reqNode.status);
    } else if (children.length === 0) {
      result[rid] = "pending";
    } else if (children.some((c) => c.status === "failed")) {
      result[rid] = "failed";
    } else if (
      children.every((c) =>
        ["completed", "merged", "skipped"].includes(c.status),
      )
    ) {
      result[rid] = "passed";
    } else if (
      children.some((c) => ["running", "coding", "merging"].includes(c.status))
    ) {
      // 有子任务正在执行，取最具体的状态
      const runningChild = children.find((c) =>
        ["coding", "merging", "running"].includes(c.status),
      );
      if (runningChild?.status === "coding") {
        result[rid] = "coding";
      } else if (runningChild?.status === "merging") {
        result[rid] = "merging";
      } else {
        result[rid] = "in_progress";
      }
    } else {
      result[rid] = "pending";
    }
  }

  return result;
}

/**
 * 将 TopologyNode 的 status 映射为 RequirementStatus
 */
function mapTopologyStatusToReqStatus(
  topoStatus: TopologyNode["status"],
): RequirementStatus {
  switch (topoStatus) {
    case "waiting":
      return "pending";
    case "running":
      return "in_progress";
    case "completed":
      return "passed";
    case "failed":
      return "failed";
    case "coding":
      return "coding";
    case "merging":
      return "merging";
    case "merged":
      return "merged";
    case "skipped":
      return "passed";
    default:
      return "pending";
  }
}

/**
 * 从项目的 Requirement[] 构建 RequirementStatusItem 列表
 * 结合 acceptance_map 和 topology 数据显示验收状态
 */
function buildRequirementStatusList(
  requirements: ApiRequirement[],
  acceptanceMap: AcceptanceMap | null,
  currentRequirementId?: string,
  nodeStatuses?: Record<string, string>,
  topologyData?: TopologyResponse | null,
): RequirementStatusItem[] {
  if (!requirements || requirements.length === 0) {
    return [];
  }

  const isOverallFormat = isOverallAcceptanceFormat(acceptanceMap);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const overallResult = isOverallFormat ? (acceptanceMap as any) : null;
  const overallPassed = overallResult?.passed ?? false;
  const overallScore = overallResult?.score ?? 0;

  // 从 topology 数据推导需求状态
  const topoReqStatuses = deriveReqStatusFromTopology(topologyData);

  return requirements.map((req) => {
    // 需求 ID 使用后端实际 DB ID，与 topology 数据一致: req-57, req-58, ...
    const reqId = `req-${req.id}`;
    const isCurrentExecuting = reqId === currentRequirementId;

    let status: RequirementStatus = "pending";
    let acceptance: RequirementAcceptanceResult | null = null;

    // v112: backend 把 requirement 拆为 req-X.a/b/c sub-id 后，
    // acceptanceMap / nodeStatuses / topoReqStatuses 的 key 可能是 sub-id。
    // 优先按 parent id 精确命中；不命中时再按 sub-id 聚合。
    const aggregatedAcceptance = !isOverallFormat
      ? aggregateAcceptance(reqId, acceptanceMap)
      : null;
    const aggregatedNode = nodeStatuses
      ? aggregateNodeStatus(reqId, nodeStatuses)
      : null;
    const aggregatedTopo = aggregateReqStatus(reqId, topoReqStatuses);

    if (isCurrentExecuting) {
      status = "in_progress";
    } else if (isOverallFormat && overallResult) {
      // 整体验收格式：所有需求使用相同状态
      status = overallPassed ? "passed" : "failed";
    } else if (aggregatedAcceptance) {
      // 按需求分组格式（含 v112 sub-id 聚合）
      acceptance = aggregatedAcceptance;
      status = acceptance.is_passed ? "passed" : "failed";
    } else if (aggregatedNode) {
      // 细分节点状态（来自 SSE progress 事件，含 v112 sub-id 聚合）
      if (
        ["coding", "code_complete", "merging", "merged"].includes(aggregatedNode)
      ) {
        status = aggregatedNode as RequirementStatus;
      }
    } else if (aggregatedTopo) {
      // 从 topology 数据推导的需求状态（含 v112 sub-id 聚合）
      status = aggregatedTopo;
    }

    // 将 deliveryStandards 转换为 DeliveryStandardStatusItem
    // 当需求状态非 pending 时，交付标准也同步更新
    const derivedDsStatus: RequirementStatus =
      status === "passed"
        ? "passed"
        : status === "failed"
          ? "failed"
          : "pending";

    const deliveryStandards: DeliveryStandardStatusItem[] =
      req.deliveryStandards.map((ds, dsIndex) => {
        let criteriaStatus: RequirementStatus = "pending";
        let reason: string | undefined;

        if (isOverallFormat && overallResult) {
          criteriaStatus = overallPassed
            ? "passed"
            : overallScore > 0.5
              ? "pending"
              : "failed";
          const checks = overallResult.checks || [];
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const failedCheck = checks.find((c: any) => !c.passed && c.error);
          if (!overallPassed && failedCheck) {
            reason = failedCheck.error;
          }
        } else if (acceptance?.criteria_results?.[dsIndex]) {
          const criteriaResult = acceptance.criteria_results[dsIndex];
          criteriaStatus = criteriaResult.passed ? "passed" : "failed";
          reason = criteriaResult.reason;
        } else if (
          derivedDsStatus !== "pending" &&
          !isCurrentExecuting &&
          ["passed", "failed"].includes(derivedDsStatus)
        ) {
          // 无细粒度验收数据时，交付标准跟随需求整体状态
          criteriaStatus = derivedDsStatus;
        }

        return { content: ds.content, status: criteriaStatus, reason };
      });

    return {
      id: reqId,
      title: req.content,
      status,
      isCurrentExecuting,
      showMore: false,
      list: deliveryStandards,
    };
  });
}

/**
 * 获取需求状态的显示文本
 */
function getStatusLabel(status: RequirementStatus): string {
  switch (status) {
    case "pending":
      return "待执行";
    case "coding":
      return "编码中";
    case "code_complete":
      return "待合并";
    case "merging":
      return "合并中";
    case "merged":
      return "已合并";
    case "in_progress":
      return "进行中";
    case "passed":
      return "已完成";
    case "failed":
      return "未通过";
    default:
      return "待执行";
  }
}

/**
 * 获取需求状态的图标
 */
function getStatusIcon(status: RequirementStatus): string {
  switch (status) {
    case "pending":
      return "○";
    case "coding":
      return "●";
    case "code_complete":
      return "●";
    case "merging":
      return "●";
    case "merged":
      return "●";
    case "in_progress":
      return "●";
    case "passed":
      return "✓";
    case "failed":
      return "✗";
    default:
      return "○";
  }
}

export interface Message {
  id: string;
  type: "user" | "assistant";
  content: string;
}

export interface Requirement {
  id: string;
  content: string;
  type: "需求" | "交付标准" | "约束" | "偏好";
  deliveryStandards?: string[];
}

export interface ProjectMonitoringProps {
  projectId?: number;
  /** SSE 实时进度数据 */
  sseProgress?: ExecutionProgressEvent | null;
  /** SSE 执行状态 */
  sseStatus?:
    | "pending"
    | "running"
    | "completed"
    | "failed"
    | "cancelled"
    | null;
  /** SSE 连接状态 */
  isConnected?: boolean;
  /** 执行轮次 ID */
  executionRoundId?: string;
  /** SSE Agent 事件列表 */
  sseAgentEvents?: AgentEvent[];
  /** SSE Tool 事件列表 (ClaudeCode 工具调用) */
  sseToolEvents?: ToolEvent[];
  /** SSE Artifact 事件列表 */
  sseArtifacts?: ArtifactEvent[];
  /** SSE 执行数据 */
  sseExecutionData?: ExecutionStatus | null;
  /** SSE Task Board 事件列表 */
  sseTaskBoardEvents?: TaskBoardEvent[];
  /** SSE 协作消息事件列表 */
  sseCollaborationEvents?: CollaborationEvent[];
  /** SSE Agent 状态映射 (直接从 hook 获取) */
  sseAgentStatusMap?: Record<string, AgentStatusType>;
  /** Topology 数据 (来自 SSE topology_init / topology_update) */
  topologyData?: TopologyResponse | null;
  /** SSE 轮次完成结果 */
  roundResult?: RoundCompletedEvent | null;
  /** SSE 所有轮次完成结果（内部重试历史） */
  roundResults?: RoundCompletedEvent[];
  /** SSE 需求变更事件列表 */
  requirementChanges?: RequirementChangedEvent[];
  /** SSE 文件树更新事件列表 */
  filetreeUpdates?: FiletreeUpdatedEvent[];
}

// 项目监控页面组件
export function ProjectMonitoring({
  sseProgress,
  sseStatus,
  isConnected,
  executionRoundId,
  sseAgentEvents = [],
  sseToolEvents = [],
  sseArtifacts = [],
  sseExecutionData,
  sseTaskBoardEvents = [],
  sseCollaborationEvents = [],
  sseAgentStatusMap = {},
  topologyData,
  roundResult,
  roundResults = [],
  requirementChanges = [],
  filetreeUpdates = [],
}: ProjectMonitoringProps) {
  const isDarkMode = useDarkModeValue();
  const {
    notifications: notifList,
    unreadCount: notifUnreadCount,
    loading: notifLoading,
    markAsRead: notifMarkAsRead,
    markAllAsRead: notifMarkAllAsRead,
    deleteNotification: notifDelete,
  } = useNotifications();
  const { project, handleApiError } = useAppContext();
  const [isFolderHovered, setIsFolderHovered] = useState<boolean>(false);
  const [isFolderClicked, setIsFolderClicked] = useState<boolean>(false);
  const [isRightHovered, setIsRightHovered] = useState<boolean>(false);
  const [isWorkOpen, setIsWorkOpen] = useState<boolean>(false);
  const [isWorkPreviewOpen, setIsWorkPreviewOpen] = useState<boolean>(false);
  const [agentId, setAgentId] = useState<number | null>(null);
  // API 数据状态
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [stats, setStats] = useState<ProjectStats | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [currentProjectId, setCurrentProjectId] = useState<number | null>(null);
  const [demandList, setDemandList] =
    useState<ProjectDemandItemProps[]>(projectDemandList);
  // const [activeTabIndex, setActiveTabIndex] = useState<number>(0);
  const prevProjectIdRef = useRef<number | null>(null);
  // 真实需求数据状态
  const [projectRequirements, setProjectRequirements] = useState<
    ApiRequirement[]
  >([]);
  const [requirementStatusList, setRequirementStatusList] = useState<
    RequirementStatusItem[]
  >([]);
  const [executionRoundData, setExecutionRoundData] =
    useState<ExecutionRound | null>(null);
  const [executionRoundList, setExecutionRoundList] = useState<
    ExecutionRound[]
  >([]);
  const [roundId, setRoundId] = useState<string | undefined>(undefined);
  // REST fallback topology: 当 SSE topology 为空时从 API 恢复
  const [restTopologyData, setRestTopologyData] =
    useState<TopologyResponse | null>(null);
  // 合并后的 topology：优先用 SSE 实时数据，fallback 到 REST
  const effectiveTopologyData = topologyData || restTopologyData;

  // 验收报告状态
  const [acceptanceReportContent, setAcceptanceReportContent] = useState<
    string | null
  >(null);
  const [reportLoading, setReportLoading] = useState(false);

  // 内部轮次选中 tab（null = 当前最新轮次）
  const [selectedInternalRound, setSelectedInternalRound] = useState<
    number | null
  >(null);

  // 实时运行时间状态
  const [elapsedTime, setElapsedTime] = useState<{
    hours: number;
    minutes: number;
    seconds: number;
  }>({ hours: 0, minutes: 0, seconds: 0 });

  // 获取开始时间（优先使用 executionRoundData，它在初始化时就有）
  const startedAt =
    executionRoundData?.started_at || sseExecutionData?.startedAt;
  // 获取完成时间
  const completedAt =
    executionRoundData?.completed_at || sseExecutionData?.completedAt;
  // 是否已完成
  const isExecutionDone =
    !!completedAt || sseStatus === "completed" || sseStatus === "failed";

  // 实时计时器
  useEffect(() => {
    if (!startedAt) return;

    // 计算并更新经过时间
    const updateElapsedTime = () => {
      const elapsed = calculateElapsedTime(startedAt, completedAt ?? null);
      setElapsedTime(elapsed);
    };

    // 立即更新一次
    updateElapsedTime();

    // 如果执行已完成，不需要定时器
    if (isExecutionDone) return;

    // 每秒更新
    const timer = setInterval(updateElapsedTime, 1000);
    return () => clearInterval(timer);
  }, [startedAt, completedAt, isExecutionDone]);

  // 当 project 变化时更新 projectId
  useEffect(() => {
    if (project?.id && project.id !== prevProjectIdRef.current) {
      setCurrentProjectId(project.id);
      prevProjectIdRef.current = project.id;
    }
  }, [project]);

  // 加载数据
  useEffect(() => {
    async function fetchData() {
      if (!currentProjectId) {
        // 如果没有项目 ID，停止加载状态
        setLoading(false);
        return;
      }
      try {
        setLoading(true);
        setError(null);
        // 清空旧数据，防止项目切换时显示上一个项目的数据
        setTeamMembers([]);
        setStats(null);

        // 并行获取团队成员、项目统计和需求列表
        const promises: Promise<unknown>[] = [];
        promises.push(
          projectApi.getProjectTeam(currentProjectId).catch((err) => {
            handleApiError(err, "获取团队成员失败");
            return []; // 返回空数组作为fallback
          }),
        );
        promises.push(
          projectApi.getProjectStats(currentProjectId).catch((err) => {
            handleApiError(err, "获取项目统计失败");
            return null; // 返回null作为fallback
          }),
        );
        // 获取项目需求列表（从 main_conversation）
        if (project?.mainConversation) {
          promises.push(
            getRequirements({ conversation: project.mainConversation }).catch(
              (err) => {
                handleApiError(err, "获取需求列表失败");
                return [];
              },
            ),
          );
        } else {
          promises.push(Promise.resolve([]));
        }

        const [teamData, statsData, requirementsData] =
          await Promise.all(promises);
        setTeamMembers(teamData as TeamMember[]);
        // console.log("statsData:", statsData);

        setStats(statsData as ProjectStats | null);

        // 设置需求数据并构建状态列表
        const reqs = requirementsData as ApiRequirement[];
        setProjectRequirements(reqs);
        if (reqs.length > 0) {
          // 初始化时 topology 数据通常还未到达，后续由 topologyData useEffect 驱动更新
          const statusList = buildRequirementStatusList(reqs, null);
          setRequirementStatusList(statusList);
        }
      } catch (err) {
        handleApiError(err, "加载数据失败");
        setError("加载数据失败");
      } finally {
        setLoading(false);
      }
    }

    fetchData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProjectId]);

  const progressBarPercent = useMemo(() => {
    // 优先使用 topology 进度数据
    if (effectiveTopologyData?.progress) {
      return Math.min(100, Math.max(0, effectiveTopologyData.progress.percent));
    }
    const progress = stats?.progress ?? 0;
    const total = stats?.progressTotal ?? 1;
    return Math.min(100, Math.max(0, (progress / total) * 100));
  }, [stats?.progress, stats?.progressTotal, effectiveTopologyData?.progress]);

  // 优先使用 prop 传入的 executionRoundId
  useEffect(() => {
    if (executionRoundId) {
      setRoundId(executionRoundId);
    }
  }, [executionRoundId]);

  // 查询轮次列表（支持多轮显示）
  // 依赖 isExecutionDone 以在轮次完成后刷新列表（可能已创建新轮次）
  useEffect(() => {
    if (!currentProjectId) return;
    let cancelled = false;
    (async () => {
      try {
        const data = await listExecutionRounds({ project: currentProjectId });
        if (cancelled) return;
        setExecutionRoundList(data);
        // 仅在无 prop 传入时从列表设置 roundId
        if (!executionRoundId && data.length > 0) {
          // 如果当前 roundId 不在列表中（新轮次已创建），切到最新轮次
          const currentInList =
            roundId && data.some((r: { id: string }) => r.id === roundId);
          if (!roundId || !currentInList) {
            setRoundId(data[0].id);
          }
        }
      } catch (err) {
        handleApiError(err, "获取执行轮次列表失败");
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentProjectId, executionRoundId, isExecutionDone]);

  // 获取执行轮次数据（用于获取 acceptance_map）
  useEffect(() => {
    async function fetchExecutionRound() {
      if (!roundId) return;
      try {
        const roundData = await getExecutionRound(roundId);
        setExecutionRoundData(roundData);
        console.log("[ProjectMonitoring] 获取执行轮次:", {
          roundId: roundId,
          acceptanceMap: roundData.acceptance_map,
          status: roundData.status,
        });

        // 如果有项目需求数据，结合 acceptance_map 更新状态
        if (projectRequirements.length > 0) {
          // 已完成/失败的轮次不使用 SSE 实时数据（SSE 属于当前运行中的轮次）
          const isTerminal =
            roundData.status === "completed" || roundData.status === "failed";
          const statusList = buildRequirementStatusList(
            projectRequirements,
            roundData.acceptance_map,
            isTerminal ? undefined : sseProgress?.currentRequirementId,
            isTerminal ? undefined : sseProgress?.nodeStatuses,
            isTerminal ? undefined : effectiveTopologyData,
          );
          setRequirementStatusList(statusList);
        }

        // 如果轮次已完成且有验收报告 URL，获取 MD 内容
        if (
          roundData.acceptance_report_url &&
          (roundData.status === "completed" || roundData.status === "failed")
        ) {
          setReportLoading(true);
          try {
            const resp = await fetch(roundData.acceptance_report_url);
            if (resp.ok) {
              const mdText = await resp.text();
              setAcceptanceReportContent(mdText);
            }
          } catch (err) {
            handleApiError(err, "获取验收报告失败");
          } finally {
            setReportLoading(false);
          }
        } else {
          setAcceptanceReportContent(null);
        }
      } catch (err) {
        handleApiError(err, "获取执行轮次失败");
      }
    }
    fetchExecutionRound();
    // Re-fetch when roundId changes, requirements load, execution reaches
    // terminal state, OR when SSE status transitions to "running" (so that
    // started_at is picked up for the real-time timer).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundId, projectRequirements, isExecutionDone, sseStatus === "running"]);

  // REST fallback: 页面刷新后 SSE topology 为空，从 API 恢复
  useEffect(() => {
    if (topologyData || !roundId) return; // SSE 已有数据则跳过
    let cancelled = false;
    getExecutionTopology(roundId)
      .then((data) => {
        if (!cancelled && data) {
          setRestTopologyData(data);
        }
      })
      .catch((err) => {
        handleApiError(err, "获取拓扑图数据失败");
      });
    return () => {
      cancelled = true;
    };
  }, [roundId, topologyData]);

  // 当 SSE 进度更新或 topology 变化时，更新需求状态
  // 仅对运行中的轮次使用 SSE 实时数据；已完成/失败轮次只用 acceptance_map
  useEffect(() => {
    if (projectRequirements.length === 0) return;
    const isTerminal =
      executionRoundData?.status === "completed" ||
      executionRoundData?.status === "failed";
    const statusList = buildRequirementStatusList(
      projectRequirements,
      executionRoundData?.acceptance_map || null,
      isTerminal ? undefined : sseProgress?.currentRequirementId,
      isTerminal ? undefined : sseProgress?.nodeStatuses,
      isTerminal ? undefined : effectiveTopologyData,
    );
    setRequirementStatusList(statusList);
  }, [
    sseProgress?.currentRequirementId,
    sseProgress?.nodeStatuses,
    projectRequirements,
    executionRoundData,
    effectiveTopologyData,
  ]);

  // 当收到需求变更 SSE 事件时，重新拉取需求列表并刷新状态
  useEffect(() => {
    if (requirementChanges.length === 0 || !project?.mainConversation) return;

    getRequirements({ conversation: project.mainConversation })
      .then((reqs) => {
        setProjectRequirements(reqs);
        const isTerminal =
          executionRoundData?.status === "completed" ||
          executionRoundData?.status === "failed";
        const statusList = buildRequirementStatusList(
          reqs,
          executionRoundData?.acceptance_map || null,
          isTerminal ? undefined : sseProgress?.currentRequirementId,
          isTerminal ? undefined : sseProgress?.nodeStatuses,
          isTerminal ? undefined : effectiveTopologyData,
        );
        setRequirementStatusList(statusList);
      })
      .catch((err) => {
        handleApiError(err, "需求变更后刷新需求列表失败");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requirementChanges.length]);

  const handleRightMouseEnter = () => {
    setIsRightHovered(true);
  };

  const handleRightMouseLeave = () => {
    setIsRightHovered(false);
  };

  const handleRightNote = (id: number | null) => {
    // console.log("右侧图标被点击", id);
    setAgentId(id);
    setIsWorkPreviewOpen(true); // 右侧点击任务 → 打开 WorkPreview（团队成员/任务详情）
  };

  const handleFolderClick = () => {
    setIsFolderClicked(true);
    handleOpenWork(); // 左侧点击文件夹 → 打开 Work（文件树）
    // console.log("左侧图标被点击");
  };

  const handleMouseEnter = () => {
    setIsFolderHovered(true);
  };

  const handleMouseLeave = () => {
    setIsFolderHovered(false);
  };

  const handleCloseWork = () => {
    setIsWorkOpen(false);
    handleRightMouseLeave();
  };

  const handleOpenWork = () => {
    setIsWorkOpen(true);
    setIsFolderClicked(false);
    setIsFolderHovered(false);
  };

  const handleCloseWorkPreview = () => {
    setIsWorkPreviewOpen(false);
    setIsFolderClicked(false);
    handleMouseLeave();
  };

  // onToDelivery removed — delivery navigation now handled via TaskBoard

  const showDemandDetail = (id: number) => {
    const updatedList = demandList.map((item) => {
      if (item.id === id) {
        return { ...item, showMore: !item.showMore };
      }
      return item;
    });
    setDemandList(updatedList);
  };

  const changeActiveTab = (id: string) => {
    setRoundId(id);
  };

  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  // 解析 runTime 字符串为显示格式（返回数字类型）
  const parseRunTime = (
    runTime: string,
  ): { hours: number; minutes: number; seconds: number } => {
    // 新格式: "1h16m30s"
    const newMatch = runTime.match(/(\d+)h(\d+)m(\d+)s/);
    if (newMatch) {
      return {
        hours: parseInt(newMatch[1], 10),
        minutes: parseInt(newMatch[2], 10),
        seconds: parseInt(newMatch[3], 10),
      };
    }
    // 旧格式: "1h16mins"
    const oldMatch = runTime.match(/(\d+)h(\d+)mins?/);
    if (oldMatch) {
      return {
        hours: parseInt(oldMatch[1], 10),
        minutes: parseInt(oldMatch[2], 10),
        seconds: 0,
      };
    }
    // 尝试其他格式
    const hoursMatch = runTime.match(/(\d+)\s*h/);
    const minsMatch = runTime.match(/(\d+)\s*m/);
    const secsMatch = runTime.match(/(\d+)\s*s/);
    return {
      hours: hoursMatch ? parseInt(hoursMatch[1], 10) : 0,
      minutes: minsMatch ? parseInt(minsMatch[1], 10) : 0,
      seconds: secsMatch ? parseInt(secsMatch[1], 10) : 0,
    };
  };

  if (loading) {
    return (
      <div
        className={cn("project-linear")}
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "400px",
        }}
      >
        <Loading />
        {/* <Spin size="large" tip="加载中..." /> */}
      </div>
    );
  }

  if (error) {
    return (
      <div
        className={cn("project-linear")}
        style={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          minHeight: "400px",
        }}
      >
        <Text type="danger">{error}</Text>
      </div>
    );
  }

  // 运行时间：优先使用实时计时数据，否则回退到静态 API 数据
  // 运行时间：有开始时间就用实时计时，否则回退到静态 API 数据
  const runTimeData = startedAt
    ? elapsedTime
    : stats
      ? parseRunTime(stats.runTime)
      : { hours: 0, minutes: 0, seconds: 0 };

  // 是否使用实时计时（用于决定使用哪个 formatter）
  // 是否使用实时计时（有开始时间就使用实时计时）
  const isRealTimeTimer = !!startedAt;

  // 优先使用 topology 进度 > SSE 实时进度 > 静态数据
  const progressPercent = effectiveTopologyData?.progress
    ? Math.round(effectiveTopologyData.progress.percent)
    : (sseProgress?.progressPercent ??
      (stats ? Math.round((stats.progress / stats.progressTotal) * 100) : 0));

  // SSE 实时数据覆盖静态数据，topology 优先级最高
  const displayProgress = effectiveTopologyData?.progress
    ? effectiveTopologyData.progress.completed_nodes
    : (sseProgress?.completedTasks ?? stats?.progress ?? 0);
  const displayProgressTotal = effectiveTopologyData?.progress
    ? effectiveTopologyData.progress.total_nodes
    : (sseProgress?.totalTasks ?? stats?.progressTotal ?? 0);

  // 调试日志
  console.log("SSE 状态:", {
    sseStatus,
    isConnected,
    roundId,
    sseProgress,
    sseExecutionData,
  });

  // 根据 SSE 实时数据获取 Agent 状态
  const getAgentStatus = (member: TeamMember): MemberStatus => {
    if (sseStatus === "completed") return "Complete";
    if (sseStatus === "failed") return "Error";

    // 优先使用 agentStatusMap（由 SSE agent_started/completed/error 事件驱动）
    const memberName = member.agent?.name || "";
    const memberNo = member.agent?.agentNo || "";
    if (sseAgentStatusMap && (memberName || memberNo)) {
      const mapStatus =
        sseAgentStatusMap[memberName] || sseAgentStatusMap[memberNo];
      if (mapStatus === "completed") return "Complete";
      if (mapStatus === "working") return "Working";
      if (mapStatus === "error") return "Error";
    }

    // 通过 sseProgress.currentAgent 判断当前正在工作的 agent
    if (isConnected && sseStatus === "running" && sseProgress?.currentAgent) {
      const currentAgent = sseProgress.currentAgent.toLowerCase();
      const memberNameLower = memberName.toLowerCase();
      const memberNoLower = memberNo.toLowerCase();
      const memberRole = member.role?.toLowerCase() || "";

      if (
        currentAgent &&
        (currentAgent === memberNameLower ||
          currentAgent === memberNoLower ||
          currentAgent === memberRole ||
          currentAgent.includes(memberNameLower) ||
          currentAgent.includes(memberNoLower) ||
          currentAgent.includes(memberRole) ||
          memberNameLower.includes(currentAgent) ||
          memberNoLower.includes(currentAgent))
      ) {
        return "Working";
      }
    }

    // fallback 到 API 数据
    return member.status;
  };
  console.log("getAgentStatus", getAgentStatus);

  // 获取 agent 的实时进度
  // const getAgentProgress = (member: TeamMember): { progress: number; total: number } => {
  //   // 如果执行已完成，所有 agent 都应该是 100%
  //   if (sseStatus === 'completed') {
  //     return { progress: member.progressTotal, total: member.progressTotal };
  //   }
  //   // 如果 agent 状态是 Complete，返回 100%
  //   const status = getAgentStatus(member);
  //   if (status === 'Complete') {
  //     return { progress: member.progressTotal, total: member.progressTotal };
  //   }
  //   // 如果是 Working，返回进行中的进度
  //   if (status === 'Working') {
  //     return { progress: Math.min(member.progress + 50, member.progressTotal - 1), total: member.progressTotal };
  //   }
  //   // 否则返回 API 数据
  //   return { progress: member.progress, total: member.progressTotal };
  // };

  const getItems = () => [
    {
      key: "1",
      label: "",
      children: (
        <div className={cn("project-pull-down")}>
          <div
            className={cn(
              "project-progress-shadow-container",
              isDarkMode ? "project-progress-shadow-body" : "",
            )}
            style={{ width: `${progressBarPercent}%` }}
          />
          {isDarkMode && (
            <img src={demandBg} className={cn("project-demand-bg")} />
          )}

          {/* 轮次验收历史 — 实时展示容器内部每轮的验收结果 */}
          {roundResults.length > 0 && (
            <div
              style={{
                padding: "8px 12px",
                marginBottom: 8,
                background: "var(--color-bg-container)",
                borderRadius: 8,
              }}
            >
              <div
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  marginBottom: 6,
                  color: "var(--color-text-heading)",
                }}
              >
                验收轮次 ({roundResults.length}/
                {roundResults[roundResults.length - 1]?.maxRounds || 3})
              </div>
              {roundResults.map((r, i) => (
                <div
                  key={i}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "3px 0",
                    fontSize: 12,
                  }}
                >
                  <span
                    style={{
                      display: "inline-block",
                      width: 8,
                      height: 8,
                      borderRadius: "50%",
                      background:
                        r.status === "completed" ? "#52c41a" : "#ff4d4f",
                    }}
                  />
                  <span style={{ color: "var(--color-text-secondary)" }}>
                    Round {r.roundNumber}: {Math.round((r.score || 0) * 100)}%
                  </span>
                  <span style={{ color: "var(--color-text-tertiary)" }}>
                    {r.passedRequirements || 0}/{r.totalRequirements || 0} 通过
                  </span>
                  {r.status !== "completed" &&
                    r.acceptance?.recommendations?.[0] && (
                      <span style={{ color: "#ff4d4f", fontSize: 11 }}>
                        {String(r.acceptance.recommendations[0]).slice(0, 40)}
                      </span>
                    )}
                </div>
              ))}
            </div>
          )}

          <div className={cn("project-tab-value-container")}>
            <div className={cn("project-tab-value-title")}>需求完善情况：</div>
            <div className={cn("project-tab-demand-list")}>
              {requirementStatusList.length > 0
                ? requirementStatusList.map((item, index) => (
                    <div
                      className={cn(
                        "project-tab-demand-item",
                        `requirement-status--${item.status}`,
                        item.isCurrentExecuting && "requirement-item--current",
                      )}
                      key={item.id}
                    >
                      <div className={cn("project-tab-demand-item-header")}>
                        <div className={cn("project-tab-demand-item-title")}>
                          <div className={cn("requirement-status-icon")}>
                            {getStatusIcon(item.status)}
                          </div>
                          <div className={cn("requirement-status-label")}>
                            [{getStatusLabel(item.status)}]
                          </div>
                          <div
                            className={cn("project-tab-demand-item-title-text")}
                          >
                            {item.title}
                          </div>
                        </div>
                        <div
                          className={cn("project-tab-demand-item-status")}
                          onClick={() => {
                            setRequirementStatusList((prev) =>
                              prev.map((r, i) =>
                                i === index
                                  ? {
                                      ...r,
                                      showMore: !r.showMore,
                                    }
                                  : r,
                              ),
                            );
                          }}
                        >
                          {item.showMore ? <UpOutlined /> : <DownOutlined />}
                        </div>
                      </div>
                      {item.showMore && (
                        <div className={cn("project-tab-demand-detail-list")}>
                          {item.list.map((standard, k) => (
                            <div
                              className={cn(
                                "project-tab-demand-detail-item",
                                `delivery-status--${standard.status}`,
                              )}
                              key={k}
                            >
                              <span
                                className={cn(
                                  `delivery-status-icon--${standard.status}`,
                                )}
                              >
                                {standard.status === "passed"
                                  ? "✓"
                                  : standard.status === "failed"
                                    ? "✗"
                                    : "○"}
                              </span>
                              <span>{standard.content}</span>
                              {standard.reason && (
                                <span className={cn("delivery-reason")}>
                                  ({standard.reason})
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                : demandList.map((item, index) => {
                    return (
                      <div
                        className={cn("project-tab-demand-item")}
                        key={index}
                      >
                        <div className={cn("project-tab-demand-item-header")}>
                          <div className={cn("project-tab-demand-item-title")}>
                            <div
                              className={cn("project-tab-demand-item-dot")}
                            />
                            <span>{item.title}</span>
                          </div>
                          <div
                            className={cn("project-tab-demand-item-status")}
                            onClick={() => showDemandDetail(item.id)}
                          >
                            {item.showMore ? <UpOutlined /> : <DownOutlined />}
                          </div>
                        </div>
                        {item.showMore && (
                          <div className={cn("project-tab-demand-detail-list")}>
                            {item.list.map((demand, k) => {
                              return (
                                <div
                                  className={cn(
                                    "project-tab-demand-detail-item",
                                  )}
                                  key={k}
                                >
                                  <img
                                    src={demandItemIcon}
                                    className={cn(
                                      "project-tab-demand-detail-item-icon",
                                    )}
                                  />
                                  <span>{demand}</span>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
            </div>
          </div>
        </div>
      ),
      // style: panelStyle,
    },
  ];
  return (
    <PageTransition>
      {/* notification panel is rendered in the popover below */}
      <div
        className={cn(
          "project-linear",
          isWorkOpen || isWorkPreviewOpen ? "blur-active" : "",
        )}
      >
        {/* 笔记本部分 */}
        <div
          className={cn(
            "project-notebook-body",
            isRightHovered ? "notebook-hover" : "",
          )}
          onMouseEnter={handleRightMouseEnter}
          onMouseLeave={handleRightMouseLeave}
          onClick={() => handleRightNote(null)}
        >
          <div className={cn("project-notebook-detail")}>
            <img
              src={notebook}
              className={cn("project-notebook-img")}
              alt="notebook"
            />
            <div className={cn("project-notebook-text1")}></div>
            <div className={cn("project-notebook-text2")}></div>
            <img
              src={pen}
              className={cn(
                "project-notebook-pen",
                isRightHovered ? "pen-writing" : "",
              )}
              alt="pen"
            />
          </div>
        </div>
        {/* 文件夹部分 */}
        {!isWorkOpen && !isWorkPreviewOpen && (
          <div
            className={cn(
              "project-folder-body",
              isFolderHovered ? "folder-hovered" : "",
              isFolderClicked ? "folder-clicked" : "",
            )}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            onClick={handleFolderClick}
          >
            <div className={cn("project-folder-detail")}>
              <img src={folderPart2} className={cn("folder-bottom-img")} />
              <img src={file} className={cn("folder-file-img")} />
              <img src={file} className={cn("folder-file-img")} />
              <img src={file} className={cn("folder-file-img")} />
              <img src={folderPart1} className={cn("folder-top-img")} />
            </div>
          </div>
        )}

        <div className={cn("project-body")}>
          <div className={cn("project-notice")}>
            <Popover
              content={
                <NotificationPanel
                  notifications={notifList}
                  unreadCount={notifUnreadCount}
                  loading={notifLoading}
                  onMarkAsRead={notifMarkAsRead}
                  onMarkAllAsRead={notifMarkAllAsRead}
                  onDelete={notifDelete}
                  onClose={() => setNotifPopoverOpen(false)}
                />
              }
              trigger="click"
              open={notifPopoverOpen}
              onOpenChange={setNotifPopoverOpen}
              placement="bottomRight"
              arrow={false}
            >
              <Badge count={notifUnreadCount} size="small" offset={[-4, 4]}>
                <Avatar
                  size={43}
                  icon={<BellOutlined />}
                  style={{ cursor: "pointer" }}
                />
              </Badge>
            </Popover>
          </div>
          {/* 顶部统计卡片 */}
          <Card className={cn("project-linear-Card")}>
            <Row
              className={cn("project-linear-Row")}
              gutter={[20, 16]}
              align="middle"
            >
              <div className={cn("project-linear-Text")}>
                <Text strong className={cn("card-property-Text")}>
                  数量
                </Text>
                <div className={cn("card-property-value")}>
                  <Statistic
                    value={teamMembers.length || stats?.memberCount || 0}
                    valueStyle={{
                      fontSize: "5vh",
                      color: "var(--v-work-header-card-value-color)",
                    }}
                    formatter={formatter}
                  />
                </div>
              </div>
              <div className={cn("project-linear-Text")}>
                <Text strong className={cn("card-property-Text")}>
                  运行时间
                </Text>
                <div className={cn("card-property-value")}>
                  <Statistic
                    value={runTimeData.hours}
                    valueStyle={{
                      fontSize: "5vh",
                      color: "var(--v-work-header-card-value-color)",
                    }}
                    formatter={isRealTimeTimer ? timerFormatter : formatter}
                  />
                  <span style={{ fontSize: "30px" }}>h</span>
                  <Statistic
                    value={runTimeData.minutes}
                    valueStyle={{
                      fontSize: "5vh",
                      color: "var(--v-work-header-card-value-color)",
                    }}
                    formatter={isRealTimeTimer ? timerFormatter : formatter}
                  />
                  <span style={{ fontSize: "30px" }}>m</span>
                  <Statistic
                    value={runTimeData.seconds}
                    valueStyle={{
                      fontSize: "5vh",
                      color: "var(--v-work-header-card-value-color)",
                    }}
                    formatter={isRealTimeTimer ? timerFormatter : formatter}
                  />
                  <span style={{ fontSize: "30px" }}>s</span>
                </div>
              </div>
              <div className={cn("project-linear-Text")}>
                <Text
                  strong
                  className={cn("card-property-Text")}
                  style={{ whiteSpace: "nowrap", overflow: "hidden" }}
                >
                  token使用情况
                </Text>
                <div className={cn("card-property-value")}>
                  <Statistic
                    value={sseProgress?.totalTokens ?? stats?.creditsUsage ?? 0}
                    valueStyle={{
                      fontSize: "5vh",
                      color: "var(--v-work-header-card-value-color)",
                    }}
                    formatter={formatter}
                  />
                </div>
              </div>
              <div className={cn("project-linear-Text")}>
                <Text strong className={cn("card-property-Text")}>
                  项目状态
                </Text>
                <div className={cn("card-property-value")}>
                  <span
                    style={{
                      fontSize: "5vh",
                      color: "var(--v-work-header-card-value-color)",
                    }}
                  >
                    {(() => {
                      const statusMap: Record<string, string> = {
                        pending: "等待中",
                        running: "运行中",
                        completed: "已完成",
                        failed: "已失败",
                        cancelled: "已取消",
                        draft: "草稿",
                        in_progress: "进行中",
                      };
                      const status = sseStatus || project?.status || "pending";
                      return statusMap[status] || status;
                    })()}
                  </span>
                </div>
              </div>
              <div className={cn("project-linear-Text")}>
                <Text strong className={cn("card-property-Text")}>
                  进度
                </Text>
                <div
                  className={cn("card-propetry-progress")}
                  style={{ whiteSpace: "nowrap", overflow: "hidden" }}
                >
                  <Progress
                    percent={progressPercent}
                    strokeWidth={5}
                    showInfo={false}
                    strokeColor="var(--v-work-header-card-progress-bg-color)"
                    className={cn("card-propetry-progress-complete")}
                  />
                  <div className={cn("card-propetry-progress-value")}>
                    ({displayProgress} / {displayProgressTotal})
                  </div>
                </div>
              </div>
            </Row>
          </Card>
          <div className={cn("project-detail")}>
            <div
              className={cn(
                "project-detail-item",
                "project-tab-container",
                !isDarkMode && "shadow",
              )}
            >
              <div className={cn("project-tab-body")}>
                <div className={cn("project-tab-list")}>
                  {/* Show internal round tabs: from SSE roundResults
                      or from REST topology round_number */}
                  {(() => {
                    const topoRound = effectiveTopologyData?.round_number || 0;
                    const sseRounds = roundResults.length;
                    const currentRound = Math.max(
                      sseRounds + (isExecutionDone ? 0 : 1),
                      topoRound,
                      1,
                    );

                    if (currentRound > 1 || sseRounds > 0) {
                      const activeIdx =
                        selectedInternalRound ?? currentRound - 1;
                      return Array.from({ length: currentRound }, (_, i) => {
                        const isActive = i === activeIdx;
                        return (
                          <div
                            className={cn(
                              "project-tab-item",
                              isActive && "project-active-tab-item",
                            )}
                            key={`round-${i}`}
                            style={{ cursor: "pointer" }}
                            onClick={() => {
                              setSelectedInternalRound(i);
                              // Find report URL from SSE roundResults or REST topology
                              const sseKey =
                                roundResults[i]?.acceptance?.report_s3_key;
                              const topoReports = (effectiveTopologyData as any)
                                ?.round_reports as
                                | Array<{
                                    roundNumber: number;
                                    report_s3_key: string;
                                  }>
                                | undefined;
                              const topoKey = topoReports?.find(
                                (r) => r.roundNumber === i + 1,
                              )?.report_s3_key;
                              const reportKey = sseKey || topoKey;

                              const loadReport = (key: string) => {
                                const fullUrl = key.startsWith("http")
                                  ? key
                                  : `${import.meta.env.VITE_CDN_BASE_URL || ""}/${key}`;
                                setReportLoading(true);
                                fetch(fullUrl)
                                  .then((r) => (r.ok ? r.text() : null))
                                  .then((md) => setAcceptanceReportContent(md))
                                  .catch(() => setAcceptanceReportContent(null))
                                  .finally(() => setReportLoading(false));
                              };

                              if (reportKey) {
                                loadReport(reportKey);
                              } else if (
                                roundId &&
                                i < (currentRound ?? 1) - 1
                              ) {
                                // Past round but no key in SSE/topo — fetch from REST API
                                setReportLoading(true);
                                getExecutionTopology(roundId)
                                  .then((topo) => {
                                    const rr = (topo as any)?.round_reports as
                                      | Array<{
                                          roundNumber: number;
                                          report_s3_key: string;
                                        }>
                                      | undefined;
                                    const k = rr?.find(
                                      (r) => r.roundNumber === i + 1,
                                    )?.report_s3_key;
                                    if (k) {
                                      loadReport(k);
                                    } else {
                                      setAcceptanceReportContent(null);
                                      setReportLoading(false);
                                    }
                                  })
                                  .catch(() => {
                                    setAcceptanceReportContent(null);
                                    setReportLoading(false);
                                  });
                              } else {
                                // Current round — clear report, show live progress
                                setAcceptanceReportContent(null);
                              }
                            }}
                          >
                            {`第${i + 1}轮`}
                            {(() => {
                              const sseScore = roundResults[i]?.score;
                              const topoReports = (effectiveTopologyData as any)
                                ?.round_reports as
                                | Array<{ roundNumber: number; score: number }>
                                | undefined;
                              const topoScore = topoReports?.find(
                                (r) => r.roundNumber === i + 1,
                              )?.score;
                              const score = sseScore ?? topoScore;
                              return score != null ? (
                                <span
                                  style={{
                                    marginLeft: 4,
                                    fontSize: "0.8em",
                                    opacity: 0.7,
                                  }}
                                >
                                  {Math.round(score * 100)}%
                                </span>
                              ) : null;
                            })()}
                          </div>
                        );
                      });
                    }

                    return executionRoundList.map((tab, index) => (
                      <div
                        className={cn(
                          "project-tab-item",
                          roundId === tab.id && "project-active-tab-item",
                        )}
                        key={index}
                        onClick={() => changeActiveTab(tab.id)}
                      >
                        {`第${index + 1}轮`}
                      </div>
                    ));
                  })()}
                </div>
                <div className={cn("project-tab-detail-body")}>
                  <BorderBeam
                    duration={6}
                    delay={3}
                    size={400}
                    borderWidth={2}
                    colorFrom="#51fffe"
                    colorTo="#41c871"
                  />

                  <div className={cn("progress-tab-progress")}>
                    <div
                      className={cn("progress-tab-progress-value")}
                      style={{ left: `${progressBarPercent - 3}%` }}
                    >
                      {Math.round(progressBarPercent)}%
                    </div>
                    <Progress
                      percent={progressBarPercent}
                      strokeColor={twoColors}
                      strokeWidth={15}
                      showInfo={false}
                      trailColor="var(--v-work-demand-progress-trail-color)"
                    />
                  </div>
                  {/* 验收报告 / 需求进度列表 */}
                  {executionRoundData?.status === "completed" ||
                  executionRoundData?.status === "failed" ||
                  (selectedInternalRound != null && acceptanceReportContent) ? (
                    <div
                      className="project-pull-Title"
                      style={{
                        margin: "24px auto",
                        borderRadius: "8px",
                        boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                        position: "relative",
                        padding: "15px",
                        border: "1.5px solid var(--v-work-demand-border-color)",
                        height: "89%",
                        borderTop: "none",
                        overflowY: "auto",
                        overflowX: "hidden",
                      }}
                    >
                      {/* 顶部可折叠的需求状态列表 */}
                      <div
                        style={{
                          position: "absolute",
                          top: "-23px",
                          width: "95%",
                          left: "20px",
                        }}
                      >
                        <Collapse
                          bordered={false}
                          defaultActiveKey={[]}
                          expandIcon={({ isActive }) => (
                            <DoubleRightOutlined
                              style={{
                                color: "var(--v-work-agent-status-color)",
                              }}
                              rotate={isActive ? 270 : 90}
                            />
                          )}
                          style={{ background: "var(--color-bg-card)" }}
                          items={getItems()}
                          className="collapse-icon-position-center"
                        />
                      </div>

                      {/* 验收报告内容 */}
                      <div style={{ padding: "24px", marginTop: "20px" }}>
                        <Title
                          level={3}
                          style={{
                            marginBottom: "16px",
                            color: "#4D9696",
                            fontSize: "16px",
                          }}
                        >
                          验收报告
                        </Title>
                        {reportLoading ? (
                          <div style={{ textAlign: "center", padding: "40px" }}>
                            <Spin />
                          </div>
                        ) : acceptanceReportContent ? (
                          <div className="acceptance-report-markdown">
                            <ReactMarkdown remarkPlugins={[remarkGfm]}>
                              {acceptanceReportContent}
                            </ReactMarkdown>
                          </div>
                        ) : (
                          <Text type="secondary">暂无验收报告</Text>
                        )}
                      </div>
                    </div>
                  ) : (
                    <div className={cn("project-demand-container")}>
                      <div className={cn("project-tab-value")}>
                        <div
                          className={cn(
                            "project-progress-shadow-container",
                            isDarkMode ? "project-progress-shadow-body" : "",
                          )}
                          style={{ width: `${progressBarPercent}%` }}
                        />
                        {isDarkMode && (
                          <img
                            src={demandBg}
                            className={cn("project-demand-bg")}
                          />
                        )}

                        <div className={cn("project-tab-value-container")}>
                          <div className={cn("project-tab-value-title")}>
                            需求完善情况：
                          </div>
                          <div className={cn("project-tab-demand-list")}>
                            {requirementStatusList.length > 0
                              ? requirementStatusList.map((item, index) => (
                                  <div
                                    className={cn(
                                      "project-tab-demand-item",
                                      `requirement-status--${item.status}`,
                                      item.isCurrentExecuting &&
                                        "requirement-item--current",
                                    )}
                                    key={item.id}
                                  >
                                    <div
                                      className={cn(
                                        "project-tab-demand-item-header",
                                      )}
                                    >
                                      <div
                                        className={cn(
                                          "project-tab-demand-item-title",
                                        )}
                                      >
                                        <div
                                          className={cn(
                                            "requirement-status-icon",
                                          )}
                                        >
                                          {getStatusIcon(item.status)}
                                        </div>
                                        <div
                                          className={cn(
                                            "requirement-status-label",
                                          )}
                                        >
                                          [{getStatusLabel(item.status)}]
                                        </div>
                                        <div
                                          className={cn(
                                            "project-tab-demand-item-title-text",
                                          )}
                                        >
                                          {item.title}
                                        </div>
                                      </div>
                                      <div
                                        className={cn(
                                          "project-tab-demand-item-status",
                                        )}
                                        onClick={() => {
                                          setRequirementStatusList((prev) =>
                                            prev.map((r, i) =>
                                              i === index
                                                ? {
                                                    ...r,
                                                    showMore: !r.showMore,
                                                  }
                                                : r,
                                            ),
                                          );
                                        }}
                                      >
                                        {item.showMore ? (
                                          <UpOutlined />
                                        ) : (
                                          <DownOutlined />
                                        )}
                                      </div>
                                    </div>
                                    {item.showMore && (
                                      <div
                                        className={cn(
                                          "project-tab-demand-detail-list",
                                        )}
                                      >
                                        {item.list.map((standard, k) => (
                                          <div
                                            className={cn(
                                              "project-tab-demand-detail-item",
                                              `delivery-status--${standard.status}`,
                                            )}
                                            key={k}
                                          >
                                            <span
                                              className={cn(
                                                `delivery-status-icon--${standard.status}`,
                                              )}
                                            >
                                              {standard.status === "passed"
                                                ? "✓"
                                                : standard.status === "failed"
                                                  ? "✗"
                                                  : "○"}
                                            </span>
                                            <span>{standard.content}</span>
                                            {standard.reason && (
                                              <span
                                                className={cn(
                                                  "delivery-reason",
                                                )}
                                              >
                                                ({standard.reason})
                                              </span>
                                            )}
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                ))
                              : demandList.map((item, index) => {
                                  return (
                                    <div
                                      className={cn("project-tab-demand-item")}
                                      key={index}
                                    >
                                      <div
                                        className={cn(
                                          "project-tab-demand-item-header",
                                        )}
                                      >
                                        <div
                                          className={cn(
                                            "project-tab-demand-item-title",
                                          )}
                                        >
                                          <div
                                            className={cn(
                                              "project-tab-demand-item-dot",
                                            )}
                                          />
                                          <span>{item.title}</span>
                                        </div>
                                        <div
                                          className={cn(
                                            "project-tab-demand-item-status",
                                          )}
                                          onClick={() =>
                                            showDemandDetail(item.id)
                                          }
                                        >
                                          {item.showMore ? (
                                            <UpOutlined />
                                          ) : (
                                            <DownOutlined />
                                          )}
                                        </div>
                                      </div>
                                      {item.showMore && (
                                        <div
                                          className={cn(
                                            "project-tab-demand-detail-list",
                                          )}
                                        >
                                          {item.list.map((demand, k) => {
                                            return (
                                              <div
                                                className={cn(
                                                  "project-tab-demand-detail-item",
                                                )}
                                                key={k}
                                              >
                                                <img
                                                  src={demandItemIcon}
                                                  className={cn(
                                                    "project-tab-demand-detail-item-icon",
                                                  )}
                                                />
                                                <span>{demand}</span>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                          </div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Agent 列表卡片 */}
            {/* <div className={cn("project-detail-item", "project-angent-list")}> */}
            <div
              style={{
                width: "50%",
              }}
            >
              <Row
              // style={{
              //   display: "flex",
              //   gap: "10px",
              //   width: "100%",
              //   margin: "0 auto",
              // }}
              >
                <ProjectFlowChart
                  topologyData={effectiveTopologyData}
                  roundId={roundId}
                  toolEvents={sseToolEvents}
                  teamMembers={teamMembers}
                  onOpenAgentDrawer={handleRightNote}
                  roundResult={roundResult}
                />
                {/* {teamMembers.map((member) => (
                  <div className={cn("project-linear-Col")} key={member.id}>
                    <div>
                      <div
                        className={cn(
                          "project-linear-progress",
                          getAgentStatus(member) === "Complete"
                            ? "project-linear-progress-complete"
                            : getAgentStatus(member) === "Error"
                              ? "project-linear-progress-error"
                              : getAgentStatus(member) === "Working"
                                ? "project-linear-progress-working"
                                : "project-linear-progress-await",
                        )}
                        onClick={() => handleRightNote(member.id)}
                      >
                        <span
                          style={{
                            fontFamily: "Iowan Old Style",
                            color: "var(--v-work-agent-status-color)",
                            fontSize: "16px",
                            fontWeight: "bold",
                          }}
                        >
                          {" "}
                          {getAgentStatus(member) === "Complete"
                            ? "已完成"
                            : getAgentStatus(member) === "Error"
                              ? "报错"
                              : getAgentStatus(member) === "Working"
                                ? "工作中"
                                : "等待中"}
                        </span>
                        <RightOutlined style={{ color: "#000001" }} />
                      </div>
                      <div className={cn("project-linear-Space")}>
                        <Space align="center">
                          <span
                          // style={{
                          //   height: "2.5rem",
                          //   width: "2.5rem",
                          //   whiteSpace: "nowrap",
                          //   overflow: "hidden",
                          // }}
                          >
                            {member.agent?.avatar ? (
                              <Avatar
                                src={normalizeAvatarUrl(member.agent?.avatar)}
                                alt={member.agent?.name}
                              />
                            ) : (
                              <Avatar
                                style={{ backgroundColor: "#87d068" }}
                                icon={<UserOutlined />}
                              />
                            )}
                          </span>
                          <Text className={cn("project-linear-task")}>
                            {member.agent?.name ?? member.role}
                          </Text>
                          |
                          <Text className={cn("project-linear-task")}>
                            {member.agent?.agentNo ?? "N/A"}
                          </Text>
                        </Space>
                        <div
                          style={{ marginTop: "0.5rem", fontSize: "0.875rem" }}
                        >
                          <Text className={cn("project-linear-task")}>
                            时间: {member.timeSpent}
                          </Text>
                        </div>
                        <div
                          style={{ marginTop: "0.5rem", fontSize: "0.875rem" }}
                        >
                          <Text className={cn("project-linear-task")}>
                            花费: ¥{Math.floor(member.cost)}
                          </Text>
                        </div>
                        <div className={cn("project-linear-div")}>
                          <Text
                            className={cn("project-linear-task")}
                            style={{
                              fontSize: "0.875rem",
                              marginTop: "0.25rem",
                              display: "block",
                            }}
                          >
                            进度:
                          </Text>
                          <Progress
                            percent={(() => {
                              const p = getAgentProgress(member);
                              return p.total > 0 ? (p.progress / p.total) * 100 : 0;
                            })()}
                            style={{ width: "200px" }}
                            size="small"
                            format={() => {
                              const p = getAgentProgress(member);
                              return `(${p.progress}/${p.total})`;
                            }}
                            strokeColor="var(--color-brand-primary-light)"
                            strokeWidth={5}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))} */}
              </Row>
            </div>
          </div>

          {/* 隐藏前往交付页面按钮 */}
          {/* <Button
              style={{ marginTop: "40px", position: "relative", zIndex: "10" }}
              onClick={onToDelivery}
            >
              前往交付页面
            </Button> */}
        </div>
        {/* 文件页面 左侧滑出 */}
        <Drawer
          rootClassName={cn("project-drawer-custom")}
          open={isWorkOpen}
          closable={false}
          onClose={handleCloseWork}
          placement="left"
        >
          <Work
            onClosePage={handleCloseWork}
            projectId={project?.id}
            sseArtifacts={sseArtifacts}
            executionRoundId={roundId}
            filetreeUpdates={filetreeUpdates}
          />
        </Drawer>

        {/* 任务预览页面 右侧滑出 */}
        <Drawer
          open={isWorkPreviewOpen}
          onClose={handleCloseWorkPreview}
          closable={false}
          rootClassName={cn("project-drawer-custom")}
        >
          <WorkPreview
            onClosePage={handleCloseWorkPreview}
            projectId={project?.id}
            agentId={agentId}
            sseAgentEvents={sseAgentEvents}
            sseToolEvents={sseToolEvents}
            sseProgress={sseProgress}
            sseExecutionData={sseExecutionData}
            executionRoundId={roundId}
            sseTaskBoardEvents={sseTaskBoardEvents}
            sseCollaborationEvents={sseCollaborationEvents}
          />
          {/* <WorkDetail
            onClosePage={handleCloseWorkPreview}
            projectId={project?.id}
            agentId={agentId}
            sseAgentEvents={sseAgentEvents}
            sseToolEvents={sseToolEvents}
            sseProgress={sseProgress}
            sseExecutionData={sseExecutionData}
            executionRoundId={roundId}
            sseTaskBoardEvents={sseTaskBoardEvents}
          /> */}
        </Drawer>
      </div>
    </PageTransition>
  );
}

export default ProjectMonitoring;
