import { useState, useEffect, useRef, useMemo } from "react";
import {
  Card,
  Row,
  Progress,
  Typography,
  Space,
  Drawer,
  Button,
  Avatar,
  Statistic,
  Badge,
  notification,
  Collapse,
  Col,
  Image,
} from "antd";
import {
  RightOutlined,
  UserOutlined,
  DownOutlined,
  UpOutlined,
  BellOutlined,
  DoubleRightOutlined,
} from "@ant-design/icons";

import CountUp from "react-countup";
import { cn, normalizeAvatarUrl } from "@/lib/utils";
import folderPart1 from "../../assets/folder-part1.png";
import folderPart2 from "../../assets/folder-part2.png";
import notebook from "../../assets/notebook.png";
import pen from "../../assets/pen.png";
import file from "../../assets/file.png";
import Work from "@/pages/Work/Work";
import WorkPreview from "@/pages/Work/WorkPreview";
import { projectApi } from "@/api";
import type { TeamMember, ProjectStats } from "@/api";
import type { ProgressProps, StatisticProps } from "antd";
import type {
  ExecutionProgressEvent,
  AgentEvent,
  ArtifactEvent,
  ExecutionStatus,
  ToolEvent,
  TaskBoardEvent,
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
import { getExecutionRound, listExecutionRounds } from "@/api/execution";
import type { ExecutionRound } from "@/api/execution";
import { getRequirements } from "@/api/requirement";
import type { Requirement as ApiRequirement } from "@/api/types";
import Loading from "@/components/Loading/Loading";
import "./ProjectMonitoring.css";
import { useAppContext } from "@/contexts/AppContext";
import { useNavigate } from "react-router-dom";
import demandItemIcon from "@/assets/demand-item-icon.png";
import demandBg from "@/assets/demand-bg.png";
import ReactMarkdown from "react-markdown";
import {
  projectDemandList,
  // projectDemandTabList,
} from "@/data/MockProjectMonitoring";
import { useDarkModeValue } from "@/hooks/useDarkMode";
import { BorderBeam } from "@/components/BorderBeam/BorderBeam";
import PageTransition from "@/components/PageTransition/PageTransition";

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
 * 从项目的 Requirement[] 构建 RequirementStatusItem 列表
 * 结合 acceptance_map 显示验收状态
 */
function buildRequirementStatusList(
  requirements: ApiRequirement[],
  acceptanceMap: AcceptanceMap | null,
  currentRequirementId?: string,
): RequirementStatusItem[] {
  if (!requirements || requirements.length === 0) {
    return [];
  }

  const isOverallFormat = isOverallAcceptanceFormat(acceptanceMap);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const overallResult = isOverallFormat ? (acceptanceMap as any) : null;
  const overallPassed = overallResult?.passed ?? false;
  const overallScore = overallResult?.score ?? 0;

  return requirements.map((req, index) => {
    // 需求 ID 格式与后端一致: req-001, req-002, ...
    const reqId = `req-${String(index + 1).padStart(3, "0")}`;
    const isCurrentExecuting = reqId === currentRequirementId;

    let status: RequirementStatus = "pending";
    let acceptance: RequirementAcceptanceResult | null = null;

    if (isCurrentExecuting) {
      status = "in_progress";
    } else if (isOverallFormat && overallResult) {
      // 整体验收格式：所有需求使用相同状态
      status = overallPassed ? "passed" : "failed";
    } else if (acceptanceMap && reqId in acceptanceMap) {
      // 按需求分组格式
      acceptance = acceptanceMap[reqId];
      status = acceptance?.is_passed ? "passed" : "failed";
    }

    // 将 deliveryStandards 转换为 DeliveryStandardStatusItem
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
  /** SSE Agent 状态映射 (直接从 hook 获取) */
  sseAgentStatusMap?: Record<string, AgentStatusType>;
}

// 项目监控页面组件
export function ProjectMonitoring({
  sseProgress,
  sseStatus,
  isConnected,
  // executionRoundId,
  sseAgentEvents = [],
  sseToolEvents = [],
  sseArtifacts = [],
  sseExecutionData,
  sseTaskBoardEvents = [],
}: // sseAgentStatusMap = {},
ProjectMonitoringProps) {
  const isDarkMode = useDarkModeValue();
  const navigate = useNavigate();
  const [api, contextHolder] = notification.useNotification();
  const { project } = useAppContext();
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

        // 并行获取团队成员、项目统计和需求列表
        const promises: Promise<unknown>[] = [];
        promises.push(
          projectApi.getProjectTeam(currentProjectId).catch((err) => {
            console.warn("获取团队成员失败:", err);
            return []; // 返回空数组作为fallback
          }),
        );
        promises.push(
          projectApi.getProjectStats(currentProjectId).catch((err) => {
            console.warn("获取项目统计失败:", err);
            return null; // 返回null作为fallback
          }),
        );
        // 获取项目需求列表（从 main_conversation）
        if (project?.mainConversation) {
          promises.push(
            getRequirements({ conversation: project.mainConversation }).catch(
              (err) => {
                console.warn("获取需求列表失败:", err);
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
          const statusList = buildRequirementStatusList(reqs, null);
          setRequirementStatusList(statusList);
          // console.log("[ProjectMonitoring] 从项目获取需求列表:", {
          //   conversationId: project?.mainConversation,
          //   requirementsCount: reqs.length,
          //   requirements: reqs.map((r) => ({
          //     id: r.id,
          //     content: r.content,
          //     dsCount: r.deliveryStandards.length,
          //   })),
          // });
        }
      } catch (err) {
        console.error("Failed to fetch project data:", err);
        setError("加载数据失败");
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [currentProjectId]);

  const progressBarPercent = useMemo(() => {
    const progress = stats?.progress ?? 0;
    const total = stats?.progressTotal ?? 1;
    return Math.min(100, Math.max(0, (progress / total) * 100));
  }, [stats?.progress, stats?.progressTotal]);

  //获取返回的轮次数量
  const getListExecutionRounds = async () => {
    if (currentProjectId) {
      try {
        const data = await listExecutionRounds({ project: currentProjectId });
        setExecutionRoundList(data);
        if (data.length > 0) {
          setRoundId(data[0].id);
        }
      } catch (err) {
        console.error("Failed to fetch execution rounds:", err);
      }
    }
  };

  useEffect(() => {
    getListExecutionRounds();
  }, [currentProjectId]);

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
          const statusList = buildRequirementStatusList(
            projectRequirements,
            roundData.acceptance_map,
            sseProgress?.currentRequirementId,
          );
          setRequirementStatusList(statusList);
        }
      } catch (err) {
        console.warn("[ProjectMonitoring] 获取执行轮次失败:", err);
      }
    }
    fetchExecutionRound();
  }, [roundId, projectRequirements]);

  // 当 SSE 进度更新时，更新当前执行的需求高亮
  useEffect(() => {
    if (projectRequirements.length === 0) return;
    const statusList = buildRequirementStatusList(
      projectRequirements,
      executionRoundData?.acceptance_map || null,
      sseProgress?.currentRequirementId,
    );
    setRequirementStatusList(statusList);
  }, [
    sseProgress?.currentRequirementId,
    projectRequirements,
    executionRoundData,
  ]);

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

  const onToDelivery = () => {
    navigate(`/delivery?projectId=${project?.id}`, {
      state: { roundId, projectId: project?.id },
    });
  };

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

  //消息提示弹框
  const openNotification = () => {
    api.open({
      message: (
        <div style={{ color: "var( --color-text-heading)" }}>
          Notification Title
        </div>
      ),
      description: (
        <div style={{ color: "var( --color-text-heading)" }}>
          This is the content of the notification. This is the content of the
          notification. This is the content of the notification
        </div>
      ),
      icon: (
        <div style={{ marginTop: "30px" }}>
          <Badge dot={true}>
            <BellOutlined
              style={{ fontSize: "22px", color: "var( --color-text-heading)" }}
            />
          </Badge>
        </div>
      ),
      onClick: () => {
        // 点击消息  跳转对应界面。
        console.log("Notification Clicked!");
      },
      style: {
        backgroundColor: "var(--color-brand-secondary-lightest)",
      },
    });
  };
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

  // 优先使用 SSE 实时进度数据
  const progressPercent =
    sseProgress?.progressPercent ??
    (stats ? Math.round((stats.progress / stats.progressTotal) * 100) : 0);

  // SSE 实时数据覆盖静态数据
  const displayProgress = sseProgress?.completedTasks ?? stats?.progress ?? 0;
  const displayProgressTotal =
    sseProgress?.totalTasks ?? stats?.progressTotal ?? 0;

  // 调试日志
  console.log("SSE 状态:", {
    sseStatus,
    isConnected,
    roundId,
    sseProgress,
    sseExecutionData,
  });

  // 根据 SSE Agent 事件获取实时状态
  //   const getAgentStatus = (member: TeamMember): string => {
  //     // 如果执行已完成，返回 Complete
  //     if (sseStatus === "completed") {
  //       return "Complete";
  //     }

  //     // 如果执行失败，返回 Error
  //     if (sseStatus === "failed") {
  //       return "Error";
  //     }

  //   // 优先使用 agentStatusMap (来自 useExecutionStream hook)
  //   if (sseAgentStatusMap && Object.keys(sseAgentStatusMap).length > 0) {
  //     const memberName = member.agent?.name?.toLowerCase() || "";
  //     const memberNo = member.agent?.agentNo?.toLowerCase() || "";
  //     const memberRole = member.role?.toLowerCase() || "";

  //     // 在 agentStatusMap 中查找匹配的 agent
  //     for (const [agentName, status] of Object.entries(sseAgentStatusMap)) {
  //       const lowerAgentName = agentName.toLowerCase();
  //       if (
  //         lowerAgentName === memberNo ||
  //         lowerAgentName === memberName ||
  //         lowerAgentName === memberRole ||
  //         (memberNo && lowerAgentName.includes(memberNo)) ||
  //         (memberName && lowerAgentName.includes(memberName)) ||
  //         (memberRole && lowerAgentName.includes(memberRole))
  //       ) {
  //         // 将 agentStatusMap 的状态映射到 UI 状态
  //         switch (status) {
  //           case "working":
  //             return "Working";
  //           case "completed":
  //             return "Complete";
  //           case "error":
  //             return "Error";
  //           case "awaiting":
  //             return "Await";
  //         }
  //       }
  //     }
  //   }

  //   // 如果有 SSE agent 事件，查找匹配的最新事件 (备用方案)
  //   if (sseAgentEvents && sseAgentEvents.length > 0) {
  //     // 从后往前查找该 agent 的最新事件
  //     for (let i = sseAgentEvents.length - 1; i >= 0; i--) {
  //       const event = sseAgentEvents[i];
  //       // 匹配 agent: agentNo、name 或 role
  //       const agentName = event.agentName?.toLowerCase() || "";
  //       const memberName = member.agent?.name?.toLowerCase() || "";
  //       const memberNo = member.agent?.agentNo?.toLowerCase() || "";
  //       const memberRole = member.role?.toLowerCase() || "";

  //       if (
  //         agentName === memberNo ||
  //         agentName === memberName ||
  //         agentName === memberRole ||
  //         (memberNo && agentName.includes(memberNo)) ||
  //         (memberName && agentName.includes(memberName))
  //       ) {
  //         // 根据事件类型返回状态
  //         switch (event.eventType) {
  //           case "agent_started":
  //             return "Working";
  //           case "agent_completed":
  //             return "Complete";
  //           case "agent_error":
  //             return "Error";
  //         }
  //       }
  //     }
  //   }
  // }

  //   // 如果 SSE 连接且正在执行，检查当前 agent 是否匹配 sseProgress
  //   if (isConnected && sseStatus === "running" && sseProgress) {
  //     const currentAgent = sseProgress.currentAgent?.toLowerCase() || "";
  //     const memberName = member.agent?.name?.toLowerCase() || "";
  //     const memberNo = member.agent?.agentNo?.toLowerCase() || "";
  //     const memberRole = member.role?.toLowerCase() || "";

  //     // 检查是否是当前正在执行的 agent
  //     if (
  //       currentAgent &&
  //       (currentAgent.includes(memberName) ||
  //         currentAgent.includes(memberNo) ||
  //         currentAgent.includes(memberRole) ||
  //         memberName.includes(currentAgent) ||
  //         memberNo.includes(currentAgent))
  //     ) {
  //       return "Working";
  //     }

  //     // 如果有进度，说明至少有工作在进行
  //     if (sseProgress.progressPercent > 0) {
  //       return "Pending"; // 等待中（其他 agent 正在工作）
  //     }
  //   }

  //   // fallback 到 API 数据
  //   return member.status;
  // };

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
      {contextHolder}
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
            <Badge dot={true}>
              <Avatar
                size={43}
                icon={<BellOutlined onClick={openNotification} />}
              />
            </Badge>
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
                    value={stats?.creditsUsage ?? 0}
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
                  金额
                </Text>
                <div className={cn("card-property-value")}>
                  <span
                    style={{
                      fontSize: "22px",
                      color: "var(--v-work-header-card-unit-color)",
                    }}
                  >
                    $
                  </span>
                  <Statistic
                    value={Number(stats?.totalCost ?? 0).toFixed(4)}
                    valueStyle={{
                      fontSize: "5vh",
                      color: "var(--v-work-header-card-value-color)",
                    }}
                  />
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
                  {executionRoundList.map((tab, index) => {
                    return (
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
                    );
                  })}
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
                  {/* 第一轮结束报告显示 */}
                  {sseExecutionData?.roundNumber !== 1 ? (
                    <div className="project-pull-Title"
                    style={{
                      margin: "24px auto",
                      borderRadius: "8px",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                      position: "relative",
                      padding: "15px",
                      border:'1.5px solid var(--v-work-demand-border-color)',
                      height: "89%",
                      borderTop:'none'
                    }}
                    >
                      <div style={{ padding: "24px" }}>
                        <Title
                          level={3}
                          style={{
                            marginBottom: "16px",
                            color: "#4D9696",
                            fontSize: "16px",
                          }}
                        >
                          
                          第一轮报告
                        </Title>
                        <Text
                          style={{
                            fontSize: "16px",
                            lineHeight: "1.6",
                            color: "#4D9696",
                            display: "block",
                            marginBottom: "12px",
                            textIndent: "2em",
                          }}
                        >
                       <ReactMarkdown>{sseExecutionData?.progress?.currentPhase}</ReactMarkdown> {/*  假设第一轮报告内容 */}
                        </Text>
                        <Text
                          style={{
                            fontSize: "16px",
                            lineHeight: "1.6",
                            color: "#4D9696",
                            display: "block",
                            textIndent: "2em",
                            marginBottom: "24px",
                          }}
                        >
                          第一轮报告内容第一轮报告内容第一轮报告内容
                        </Text>
                        <Row
                          gutter={48}
                          style={{
                            display: "flex",
                            justifyContent: "center",
                            marginTop: "50px",
                          }}
                        >
                          <Col span={10}>
                            <Image
                              preview={false}
                              style={{
                                width: "300px",
                                height: "200px",
                                borderRadius: "4px",
                                marginBottom: "8px",
                              }}
                              src="https://zos.alipayobjects.com/rmsportal/jkjgkEfvpUPVyRjUImniVslZfWPnJuuZ.png"
                            />
                            <Text
                              style={{
                                display: "block",
                                textAlign: "center",
                                color: "#4D9696",
                                fontSize: "14px",
                              }}
                            >
                              xxx.jpg
                            </Text>
                          </Col>
                          <Col span={10}>
                            <Image
                              preview={false}
                              style={{
                                width: "300px",
                                height: "200px",
                                borderRadius: "4px",
                                marginBottom: "8px",
                              }}
                              src="https://zos.alipayobjects.com/rmsportal/jkjgkEfvpUPVyRjUImniVslZfWPnJuuZ.png"
                            />
                            <Text
                              style={{
                                display: "block",
                                textAlign: "center",
                                color: "#4D9696",
                                fontSize: "14px",
                              }}
                            >
                              xxx.jpg
                            </Text>
                          </Col>
                        </Row>
                      </div>
                      <div
                        style={{
                          position: "absolute",
                          top: "-23px",
                          width: "95%",
                          left: "20px",
                        }}
                      >
                        {" "}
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
                          className="collapse-icon-position-center" // 绑定居中样式
                        />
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
            <div className={cn("project-detail-item", "project-angent-list")}>
              <Row
                style={{
                  display: "flex",
                  gap: "10px",
                  width: "96%",
                  margin: "0 auto",
                }}
              >
                {teamMembers.map((member) => (
                  <div className={cn("project-linear-Col")} key={member.id}>
                    <div>
                      <div
                        className={cn(
                          "project-linear-progress",
                          member.status === "Complete"
                            ? "project-linear-progress-complete"
                            : member.status === "Error"
                              ? "project-linear-progress-error"
                              : member.status === "Working"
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
                          {member.status === "Complete"
                            ? "已完成"
                            : member.status === "Error"
                              ? "报错"
                              : member.status === "Working"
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
                            {member.role}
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
                            花费: $ {Math.floor(member.cost)}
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
                            percent={
                              (member.progress / member.progressTotal) * 100
                            }
                            style={{ width: "200px" }}
                            size="small"
                            format={() =>
                              `(${member.progress}/${member.progressTotal})`
                            }
                            strokeColor="var(--color-brand-primary-light)"
                            strokeWidth={5}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </Row>
            </div>
          </div>

          {/* 隐藏前往交付页面按钮 */}
          {false && (
            <Button
              style={{ marginTop: "40px", position: "relative", zIndex: "10" }}
              onClick={onToDelivery}
            >
              前往交付页面
            </Button>
          )}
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
          />
        </Drawer>
      </div>
    </PageTransition>
  );
}

export default ProjectMonitoring;
