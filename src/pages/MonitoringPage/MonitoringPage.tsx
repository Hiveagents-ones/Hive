import { useState, useCallback, useRef, useEffect } from "react";
import { message } from "antd";
import { ProjectMonitoring, ProgressBar } from "../../components";
import Poke from "../../components/PokeBall/Poke";
import PokeChat from "../../components/PokeChat/PokeChat";
import "./MonitoringPage.css";
import { useLocation, useParams, useNavigate } from "react-router-dom";
import type { Message, Requirement } from "../../components";
import { useAppContext } from "../../contexts/AppContext";
import { projectApi } from "@/api";
import {
  getLatestExecutionRound,
  getExecutionRound,
  sendExecChat,
  confirmProposal,
} from "@/api/execution";
import { useExecutionStream } from "@/hooks/useExecutionStream";
import { useLaunchSequence } from "@/hooks/useLaunchSequence";
import type { SlotCardData } from "@/components/TeamFormTree/types";

export interface MonitoringPageProps {
  className?: string;
}

/**
 * MonitoringPage - 工作监控页（进度条加载层 + 项目监控）
 *
 * 支持三种数据来源（按优先级）：
 * 1. state.executionRoundId：来自新执行跳转，直接使用 SSE 订阅
 * 2. URL 参数 projectId：从历史页面跳转，自动获取该项目最新执行记录
 * 3. state.projectId：兼容旧模式
 *
 * 刷新页面时：
 * - 如果 URL 有 projectId，会自动恢复数据
 * - 如果只有 state，数据会丢失（需要返回重新进入）
 */
export function MonitoringPage({ className }: MonitoringPageProps) {
  const mainContentRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const hasConnectedOnceRef = useRef(false);
  const hasNavigatedRef = useRef(false);
  const { projectId: urlProjectId } = useParams<{ projectId?: string }>();
  const {
    executionRoundId: stateExecutionRoundId,
    projectId: stateProjectId,
    launchData,
  } = (location.state || {}) as {
    messages?: Message[];
    requirements?: Requirement[];
    executionRoundId?: string;
    projectId?: number;
    launchData?: {
      slotCards: SlotCardData[];
      conversationId: number | null;
      requirementText: string;
    };
  };

  // 记录对话框位置引用，用于自动关闭时计算精灵球位置
  const recordDialogPositionRef = useRef<{ x: number; y: number } | null>(null);
  const recordDialogSizeRef = useRef<{ width: number; height: number }>({
    width: 606,
    height: 167,
  });

  // Resolve projectId from URL path param, query string, or state
  const queryProjectId = new URLSearchParams(location.search).get("projectId");
  const projectId = urlProjectId
    ? parseInt(urlProjectId, 10)
    : queryProjectId
      ? parseInt(queryProjectId, 10)
      : stateProjectId;

  // Track resolved executionRoundId (may be resolved from projectId)
  const [resolvedExecutionRoundId, setResolvedExecutionRoundId] = useState<
    string | undefined
  >(stateExecutionRoundId);

  // Launch sequence hook (only active when launchData is present)
  const launchSeq = useLaunchSequence({
    projectId: projectId!,
    conversationId: launchData?.conversationId ?? null,
    slotCards: launchData?.slotCards ?? [],
    requirementText: launchData?.requirementText ?? "",
    enabled: !!launchData && !stateExecutionRoundId,
  });

  // Sync executionRoundId from launch sequence
  useEffect(() => {
    if (launchSeq.executionRoundId) {
      setResolvedExecutionRoundId(launchSeq.executionRoundId);
    }
  }, [launchSeq.executionRoundId]);

  // Navigate to delivery page helper — must be declared before the useEffect that uses it
  const navigateToDelivery = useCallback(
    (erId?: string, pId?: string | number) => {
      if (hasNavigatedRef.current) return;
      hasNavigatedRef.current = true;
      navigate(
        `/delivery?executionRoundId=${erId || resolvedExecutionRoundId || ""}&projectId=${pId || projectId}`,
      );
    },
    [navigate, resolvedExecutionRoundId, projectId],
  );

  // Fetch latest execution round when we have projectId but no executionRoundId
  // Skip when launchData is present (launch sequence handles this)
  useEffect(() => {
    async function fetchLatestExecution() {
      if (launchData) return; // Launch sequence handles executionRoundId
      if (stateExecutionRoundId) {
        // Check if the execution from state is already completed
        try {
          const round = await getExecutionRound(stateExecutionRoundId);
          console.log(
            "Execution from state:",
            stateExecutionRoundId,
            "status:",
            round.status,
          );
          if (round.status === "completed") {
            navigateToDelivery(stateExecutionRoundId, projectId);
            return;
          }
          // If this round failed/cancelled, check if a newer round exists
          if (
            round.status === "failed" ||
            round.status === "cancelled"
          ) {
            if (projectId) {
              const latestRound = await getLatestExecutionRound(projectId);
              if (latestRound && latestRound.id !== stateExecutionRoundId) {
                console.log(
                  "State round is",
                  round.status,
                  "— switching to latest:",
                  latestRound.id,
                  latestRound.status,
                );
                if (latestRound.status === "completed") {
                  navigateToDelivery(latestRound.id, projectId);
                  return;
                }
                setResolvedExecutionRoundId(latestRound.id);
                return;
              }
            }
          }
        } catch (error) {
          console.error("Failed to check execution status:", error);
        }
        setResolvedExecutionRoundId(stateExecutionRoundId);
        return;
      }

      if (projectId) {
        try {
          console.log("Fetching latest execution for project:", projectId);
          const latestRound = await getLatestExecutionRound(projectId);
          if (latestRound) {
            console.log(
              "Found latest execution:",
              latestRound.id,
              "status:",
              latestRound.status,
            );
            if (latestRound.status === "completed") {
              navigateToDelivery(latestRound.id, projectId);
              return;
            }
            setResolvedExecutionRoundId(latestRound.id);
          } else {
            console.log("No execution found for project:", projectId);
            setResolvedExecutionRoundId(undefined);
            setIsLoading(false);
          }
        } catch (error) {
          console.error("Failed to fetch latest execution:", error);
          setResolvedExecutionRoundId(undefined);
          setIsLoading(false);
        }
      }
    }

    fetchLatestExecution();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [projectId, stateExecutionRoundId, navigateToDelivery]);

  // Use resolved executionRoundId
  const executionRoundId = resolvedExecutionRoundId;
  const [pokePosition, setPokePosition] = useState<{ x: number; y: number }>({
    x: 20,
    y: 100,
  });
  const [pokeVisible, setPokeVisible] = useState(true);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [isWaitingAA, setIsWaitingAA] = useState(false);
  const { setProject } = useAppContext();
  const [isLoading, setIsLoading] = useState(!!launchData || !!executionRoundId || !!projectId); // 有 launchData、executionRoundId 或 projectId 时默认加载中
  const [pokeChatVisible, setPokeChatVisible] = useState(false);
  const [pokeChatKey, setPokeChatKey] = useState(0);

  // 使用 useExecutionStream hook 订阅 SSE（唯一的 SSE 状态源）
  const {
    status: sseStatus,
    progress: sseProgress,
    executionData,
    isConnected,
    agentEvents,
    artifacts,
    toolEvents,
    taskBoardEvents,
    collaborationEvents,
    agentStatusMap,
    topologyData,
    roundResult,
    roundResults,
    requirementChanges,
    filetreeUpdates,
    aaProposal,
    aaChatTokens,
  } = useExecutionStream(executionRoundId ?? null, {
    onCompleted: (data) => {
      console.log("执行完成:", data);
      setTimeout(() => {
        setIsLoading(false);
      }, 3000);
      message.success("项目执行完成");
    },
    onDeliveryReady: (data) => {
      console.log("交付就绪:", data);
      navigateToDelivery(data.executionRoundId, data.projectId);
    },
    onFailed: (data) => {
      console.error("执行失败:", data);
      setTimeout(() => {
        setIsLoading(false);
      }, 3000);
      message.error(data.errorMessage || "项目执行失败");
    },
    onProgress: (data) => {
      console.log("执行进度:", data);
    },
    onAgentStart: (data) => {
      console.log("Agent 开始:", data.agentName);
    },
    onAgentComplete: (data) => {
      console.log("Agent 完成:", data.agentName);
    },
    onArtifactCreated: (data) => {
      console.log("工件创建:", data.fileName);
    },
  });

  // SSE 连接成功后：标记 launch ready → 短暂延迟 → 关闭 loading
  useEffect(() => {
    if (isConnected) {
      hasConnectedOnceRef.current = true;
      launchSeq.setReady();
      const timer = setTimeout(() => {
        setIsLoading(false);
      }, 500);
      return () => clearTimeout(timer);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isConnected, launchSeq.setReady]);

  // 超时兜底：防止任何步骤卡住导致 ProgressBar 永久显示
  // 但 error 状态下不自动关闭，让用户看到错误提示
  useEffect(() => {
    if (!isLoading || launchSeq.phase === "error") return;
    const timer = setTimeout(() => {
      console.warn("[MonitoringPage] Loading timeout, forcing entry");
      setIsLoading(false);
    }, 15_000);
    return () => clearTimeout(timer);
  }, [isLoading, launchSeq.phase]);

  // SSE 断连 fallback：轮询检测执行完成并更新进度
  // - 曾经连接过又断开 → 立即开始轮询
  // - 从未连接过 → 等 15s 给 Centrifugo 建连的机会，之后才启动轮询
  useEffect(() => {
    if (!executionRoundId || isConnected) return;

    const delay = hasConnectedOnceRef.current ? 0 : 15_000;
    let polling: ReturnType<typeof setInterval> | null = null;

    const startPolling = () => {
      polling = setInterval(async () => {
        try {
          const round = await getExecutionRound(executionRoundId);
          if (round.status === "completed") {
            if (polling) clearInterval(polling);
            message.success("项目执行完成");
            setTimeout(() => navigateToDelivery(), 1500);
          } else if (round.status === "failed") {
            if (polling) clearInterval(polling);
            message.error("项目执行失败");
            setIsLoading(false);
          }
        } catch {
          // ignore polling errors
        }
      }, 10_000);
    };

    const delayTimer = setTimeout(startPolling, delay);

    return () => {
      clearTimeout(delayTimer);
      if (polling) clearInterval(polling);
    };
  }, [executionRoundId, isConnected, navigateToDelivery]);

  const handleProgressComplete = useCallback(() => {
    setTimeout(() => {
      setIsLoading(false);
    }, 2000);
  }, []);

  const handleTogglePokeChat = useCallback(
    (position: { x: number; y: number }) => {
      const newVisible = !pokeChatVisible;

      if (newVisible) {
        // 设置对话框位置为点击位置
        setPokePosition(position);
        setPokeChatVisible(true);
        // 隐藏精灵球
        setPokeVisible(false);
      } else {
        // 关闭对话框时，精灵球在对话框位置附近出现
        // 我们将在 onCloseChat 回调中处理
        setPokeChatVisible(false);
      }

      if (!newVisible) {
        setPokeChatKey((prev) => prev + 1);
      }
    },
    [pokeChatVisible],
  );

  // 手动关闭对话框时的处理（点击关闭按钮）
  const handlePokeChatClose = useCallback(
    (clickPosition?: { x: number; y: number }) => {
      // console.log("PokeChat关闭，点击位置:", clickPosition);

      if (clickPosition) {
        // 确保精灵球位置在屏幕内
        const ballWidth = 80; // 精灵球宽度
        const ballHeight = 80; // 精灵球高度
        const screenWidth = window.innerWidth;
        const screenHeight = window.innerHeight;

        // 计算精灵球应该在点击位置的左上角（而不是中心）
        // 这样看起来更像是从点击位置出现的
        const targetX = clickPosition.x - ballWidth / 2;
        const targetY = clickPosition.y - ballHeight / 2;

        // 边界检查
        const safeX = Math.max(0, Math.min(screenWidth - ballWidth, targetX));
        const safeY = Math.max(0, Math.min(screenHeight - ballHeight, targetY));

        // console.log("设置精灵球位置（手动关闭）:", safeX, safeY);
        setPokePosition({ x: safeX, y: safeY });
      }

      setPokeChatVisible(false);
      // 立即显示精灵球（在点击位置）
      setTimeout(() => {
        setPokeVisible(true);
      }, 10);
    },
    [],
  );

  // 记录对话框自动关闭时的处理
  const handlePokeChatCompleteClose = useCallback(() => {
    // console.log("记录对话框自动关闭");

    // 获取记录对话框的当前位置和大小
    if (recordDialogPositionRef.current) {
      const dialogX = recordDialogPositionRef.current.x;
      const dialogY = recordDialogPositionRef.current.y;
      const dialogHeight = recordDialogSizeRef.current.height;

      const ballWidth = 80; // 精灵球宽度
      const ballHeight = 80; // 精灵球高度
      const screenWidth = window.innerWidth;
      const screenHeight = window.innerHeight;

      // 计算精灵球应该在对话框下方的位置
      // 对话框下方位置 = 对话框的Y坐标 + 对话框高度 + 10px的间距
      const targetY = dialogY + dialogHeight + 10;
      const targetX =
        dialogX + recordDialogSizeRef.current.width / 2 - ballWidth / 2;

      // 检查是否超出屏幕底部
      let finalY = targetY;
      if (targetY + ballHeight > screenHeight) {
        // 如果超出屏幕，显示在距离底部一点距离的位置
        finalY = screenHeight - ballHeight - 20;
      }

      // 水平边界检查
      const finalX = Math.max(0, Math.min(screenWidth - ballWidth, targetX));

      // console.log("设置精灵球位置（自动关闭）:", finalX, finalY);
      setPokePosition({ x: finalX, y: finalY });
    }

    setPokeChatVisible(false);
    setPokeVisible(true);
  }, []);

  // 更新记录对话框位置的回调
  const updateRecordDialogPosition = useCallback(
    (position: { x: number; y: number }) => {
      recordDialogPositionRef.current = position;
    },
    [],
  );

  const handleMessageSend = useCallback(
    async (content: string) => {
      if (!conversationId) {
        console.warn("No conversationId — cannot send exec chat");
        return;
      }
      try {
        setIsWaitingAA(true);
        await sendExecChat(conversationId, content);
      } catch (err) {
        console.error("Failed to send exec chat:", err);
        message.error("发送消息失败");
        setIsWaitingAA(false);
      }
    },
    [conversationId],
  );

  // Clear waiting state when AA responds with proposal or streaming tokens
  useEffect(() => {
    if (aaProposal || aaChatTokens) {
      setIsWaitingAA(false);
    }
  }, [aaProposal, aaChatTokens]);

  const handleConfirmProposal = useCallback(
    async (proposalId: string) => {
      if (!conversationId) return;
      try {
        await confirmProposal(conversationId, proposalId);
        message.success("变更已确认");
      } catch (err) {
        console.error("Failed to confirm proposal:", err);
        message.error("确认变更失败");
      }
    },
    [conversationId],
  );

  const handleConfirmClick = useCallback(() => {
    console.log("确认需求按钮被点击");
  }, []);

  const loadProject = useCallback(async () => {
    try {
      // 只在没有 executionRoundId 时设置 loading（避免覆盖 SSE 的 loading 状态）
      if (!executionRoundId) {
        setIsLoading(true);
      }

      // 如果有 projectId（从 URL 参数或 state），获取该特定项目
      if (projectId) {
        console.log("获取项目详情:", projectId);
        const projectDetail = await projectApi.getProject(projectId);
        setProject(projectDetail);
        if (projectDetail.mainConversation) {
          setConversationId(
            typeof projectDetail.mainConversation === "number"
              ? projectDetail.mainConversation
              : (projectDetail.mainConversation as { id: number }).id,
          );
        }
        console.log("已将项目保存到全局状态:", projectDetail.name);
      } else {
        // 没有 projectId 时，fallback 到获取项目列表
        const projects = await projectApi.getProjects();
        console.log("项目列表:", projects);
        if (projects.length > 0) {
          const firstProject = projects[0];
          setProject(firstProject);
          console.log("已将第一个项目保存到全局状态:", firstProject.name);
        }
      }
    } catch (error) {
      console.error("获取项目失败:", error);
    } finally {
      // 只在没有 executionRoundId 时关闭 loading
      // 有 executionRoundId 时由 SSE 状态控制
      if (!executionRoundId) {
        handleProgressComplete();
      }
    }
  }, [executionRoundId, 
    handleProgressComplete, 
    projectId, 
    setProject]);

  useEffect(() => {
    loadProject();
  }, [projectId, executionRoundId,loadProject]);

  // 更新精灵球初始位置
  useEffect(() => {
    if (mainContentRef.current) {
      // const rect = mainContentRef.current.getBoundingClientRect();
      setPokePosition({
        x: 20,
        y: window.innerHeight - 100 - 20,
      });
    }
  }, []);

  // 确保精灵球位置在屏幕内
  useEffect(() => {
    if (pokeVisible && pokePosition) {
      const ballWidth = 80; // 精灵球宽度
      const ballHeight = 80; // 精灵球高度
      const screenWidth = window.innerWidth;
      const screenHeight = window.innerHeight;

      const safeX = Math.max(
        0,
        Math.min(screenWidth - ballWidth, pokePosition.x),
      );
      const safeY = Math.max(
        0,
        Math.min(screenHeight - ballHeight, pokePosition.y),
      );

      if (safeX !== pokePosition.x || safeY !== pokePosition.y) {
        setPokePosition({ x: safeX, y: safeY });
      }
    }
  }, [pokePosition, pokeVisible]);

  return (
    <main ref={mainContentRef} className={`monitoring-page ${className || ""}`}>
      {/* {!isLoading && (
        <Dock
          className="app-dock"
          draggable
          dragConstraints={mainContentRef}
          collapsible
          defaultCollapsed
          collapsedIcon={<Avatar fallback="M" />}
          expandIcon={<ChevronRight size={18} />}
          collapseIcon={<ChevronLeft size={18} />}
          initialPosition={{ x: 20, y: 20 }}
          iconSize={40}
          iconMagnification={52}
          iconDistance={100}
        >
          <DockIcon>
            <Avatar fallback="M" className="dock-avatar" />
          </DockIcon>
          <DockIcon>
            <DockIconButton aria-label="Settings">
              <HomeOutlined
                style={{ color: "#4f4d4d", fontSize: "20px" }}
                onClick={() => handHome()}
              />
            </DockIconButton>
          </DockIcon>

          <DockIcon>
            <DockIconButton aria-label="Settings">
              <SettingOutlined />
            </DockIconButton>
          </DockIcon>
          <DockIcon>
            <DockIconButton
              aria-label="History"
              onClick={() => handleOverview()}
            >
              <ClockCircleOutlined />
            </DockIconButton>
          </DockIcon>
          <DockIcon>
            <AnimatedThemeToggler />
          </DockIcon>
        </Dock>
      )} */}

      {/* Loading Progress Bar Overlay */}

      {isLoading && (
        <ProgressBar
          projectDisplay={handleProgressComplete}
          progress={
            launchSeq.phase !== "idle" && launchSeq.phase !== "done"
              ? launchSeq.progress
              : (sseProgress?.progressPercent ?? 0)
          }
          phase={
            launchSeq.phase !== "idle" && launchSeq.phase !== "done"
              ? launchSeq.message
              : sseProgress?.phase
          }
          currentAgent={sseProgress?.currentAgent}
          currentTask={sseProgress?.currentTask}
          teamSlots={launchSeq.slots.length > 0 ? launchSeq.slots : undefined}
          launchPhase={launchSeq.phase}
          launchError={launchSeq.error}
        />
      )}
      {/* Project Monitoring Content */}
      {!isLoading && (
        <div className="monitoring-page__content">
          <ProjectMonitoring
            executionRoundId={executionRoundId}
            sseProgress={sseProgress}
            sseStatus={sseStatus}
            isConnected={isConnected}
            sseAgentEvents={agentEvents}
            sseToolEvents={toolEvents}
            sseArtifacts={artifacts}
            sseExecutionData={executionData}
            sseTaskBoardEvents={taskBoardEvents}
            sseCollaborationEvents={collaborationEvents}
            sseAgentStatusMap={agentStatusMap}
            topologyData={topologyData}
            roundResult={roundResult}
            roundResults={roundResults}
            requirementChanges={requirementChanges}
            filetreeUpdates={filetreeUpdates}
          />
        </div>
      )}

      {/* 全局 Poke 精灵球 */}
      <Poke
        onClick={handleTogglePokeChat}
        visible={pokeVisible}
        initialPosition={pokePosition}
      />

      {/* 全局 PokeChat 对话框 */}
      <PokeChat
        key={pokeChatKey}
        visible={true}
        showChat={pokeChatVisible}
        showRecord={false}
        onClose={handlePokeChatCompleteClose}
        onCloseChat={handlePokeChatClose}
        onMessageSend={handleMessageSend}
        onConfirmClick={handleConfirmClick}
        onConfirmProposal={handleConfirmProposal}
        pokePosition={pokePosition}
        draggable={true}
        onRecordDialogPositionChange={updateRecordDialogPosition}
        streamingText={aaChatTokens}
        proposal={aaProposal}
        isWaitingAA={isWaitingAA}
      />
    </main>
  );
}

export default MonitoringPage;
