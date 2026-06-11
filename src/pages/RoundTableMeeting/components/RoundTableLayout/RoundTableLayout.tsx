import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { phaseLabel, isTerminalPhase } from "@/utils/phaseLabel";
import { Button, Popover, Badge, Avatar as AvataAnt } from "antd";
import { BellOutlined } from "@ant-design/icons";
import { NotificationPanel } from "@/components/NotificationPanel";
import { CapabilityPurchaseModal } from "@/components/CapabilityPurchaseModal";
import RoundContextTabs from "@/components/RoundContextTabs/RoundContextTabs";
import apiClient from "@/api/client";
import { useNotifications } from "@/hooks/useNotifications";
import logoNight from "@/assets/logo-night.png";
import logoDay from "@/assets/logo-day.png";
import { useDarkModeValue } from "@/hooks/useDarkMode";
import {
  useRoundTableData,
  type AgentTaskItem,
  type ProjectDecision,
} from "../../useRoundTableData";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { AcceptanceDrawer } from "../AcceptanceDrawer/AcceptanceDrawer";
import type { StageStatus } from "../StagePanel/StagePanel";
import {
  RoundTableLayoutContext,
  type RoundTableLayoutContextValue,
} from "./context";
import { toChineseNum } from "./utils";
import {
  computeRoundNavTarget,
  type RoundNavTarget,
} from "@/utils/roundPhaseNav";
import styles from "./RoundTableLayout.module.css";

const PHASE_TO_STAGE_IDX: Record<string, number> = {
  consensus_r1: 0,
  consensus_r2: 1,
  consensus_r3: 2,
  consensus_r3_final: 2,
  consensus_r4: 3,
  consensus_r5: 4,
  consensus_r5_5: 4,
  executing: 5,
  working: 5,
  planning: 5,
  launching: 5,
  acceptance: 5,
  accepting: 5,
  acceptance_prep: 5,
  "acceptance-prep": 5,
  "acceptance-prep-retry": 5,
  acceptance_code: 5,
  acceptance_api: 5,
  acceptance_ux: 5,
  acceptance_scoring: 5,
  acceptance_done: 5,
  acceptance_error: 5,
  merging: 5,
  uploading: 5,
  fix_round: 5,
  "plan-critique": 5,
  retrying: 5,
  self_test: 5,
  "self-test": 5,
  "self-test-retry": 5,
  "code-validation": 5,
  "ux-validation": 5,
  "api-validation": 5,
  "cross-diagnosis": 5,
  "verify-fallback": 5,
  preview_keepalive: 5,
  regression_detected: 5,
  requirement_change: 5,
  delivery: 5,
  completed: 5,
  failed: 5,
  cancelled: 5,
  init: -1,
  round_start: -1,
  initializing: -1,
  queued: -1,
  pending: -1,
  preparing: -1,
  ecs_starting: -1,
  ecs_started: -1,
};

function deriveStageStatuses(
  roundStatus: string | undefined,
  currentPhase: string | undefined,
  decisionsCount: number,
  taskItemsCount: number,
): StageStatus[] {
  const s = (roundStatus || "").toLowerCase();
  const finished = ["completed", "cancelled", "failed"].includes(s);
  if (finished) {
    return ["done", "done", "done", "done", "done"];
  }
  const phase = (currentPhase || "").toLowerCase();
  const mappedIdx = PHASE_TO_STAGE_IDX[phase];
  if (mappedIdx !== undefined) {
    const result: StageStatus[] = [
      "pending",
      "pending",
      "pending",
      "pending",
      "pending",
    ];
    if (mappedIdx >= 5) {
      return ["done", "done", "done", "done", "done"];
    }
    if (mappedIdx < 0) {
      return result;
    }
    for (let i = 0; i < mappedIdx; i++) result[i] = "done";
    result[mappedIdx] = "active";
    return result;
  }
  const hasArtifact = [
    s === "running" ||
      s === "executing" ||
      decisionsCount > 0 ||
      taskItemsCount > 0,
    s === "running" ||
      s === "executing" ||
      decisionsCount > 0 ||
      taskItemsCount > 0,
    decisionsCount > 0,
    taskItemsCount > 0,
    false,
  ];
  for (let i = hasArtifact.length - 2; i >= 0; i--) {
    if (hasArtifact[i + 1]) hasArtifact[i] = true;
  }
  const result: StageStatus[] = [
    "pending",
    "pending",
    "pending",
    "pending",
    "pending",
  ];
  let activeAssigned = false;
  for (let i = 0; i < 5; i++) {
    if (hasArtifact[i]) {
      result[i] = "done";
    } else if (!activeAssigned) {
      result[i] = "active";
      activeAssigned = true;
    }
  }
  return result;
}

interface RoundTableLayoutProps {
  children: React.ReactNode;
  activeTab: "meeting" | "office" | "desk";
}

export const RoundTableLayout = ({
  children,
  activeTab,
}: RoundTableLayoutProps) => {
  const [notifOpen, setNotifOpen] = useState<boolean>(false);
  const [purchaseModalVisible, setPurchaseModalVisible] =
    useState<boolean>(false);

  const { roundId: routeRoundId } = useParams<{ roundId: string }>();
  const [searchParams] = useSearchParams();
  const roundId = routeRoundId || searchParams.get("roundId");
  const navigate = useNavigate();
  const isDarkMode = useDarkModeValue();
  const data = useRoundTableData(roundId);

  const projectId = data.round?.project ?? null;
  const taskItemsList = usePaginatedList<AgentTaskItem>({
    endpoint: "/agent-task-items/",
    params: { project: projectId ?? undefined, ordering: "order" },
    enabled: projectId != null,
  });
  const decisionsList = usePaginatedList<ProjectDecision>({
    endpoint: "/decisions/",
    params: { project: projectId ?? undefined },
    enabled: projectId != null,
  });

  const latestInnerRound = Math.max(
    1,
    data.round?.progress?.currentInnerRound ?? 1,
    data.round?.totalInnerRounds ?? 0,
    ...taskItemsList.items.map((t) => t.innerRoundNumber || 1),
    ...data.collaborations.map((c) => c.innerRoundNumber || 1),
    // Consensus retries can bump the inner round before any task item / REST
    // collaboration lands, so count the timeline collab inner rounds too —
    // otherwise the sidebar would never surface the new round to switch to.
    ...data.timelineCollabs.map((c) => c.innerRoundNumber || 1),
  );
  const [selectedInnerRound, setSelectedInnerRound] =
    useState<number>(latestInnerRound);
  const prevLatestRef = useRef(latestInnerRound);
  useEffect(() => {
    if (latestInnerRound > prevLatestRef.current) {
      if (selectedInnerRound === prevLatestRef.current) {
        setSelectedInnerRound(latestInnerRound);
      }
      prevLatestRef.current = latestInnerRound;
    }
  }, [latestInnerRound, selectedInnerRound]);

  const filteredTaskItems = taskItemsList.items.filter(
    (t) => (t.innerRoundNumber || 1) === selectedInnerRound,
  );

  // Scope the meeting-room conversation feed to the round picked in the
  // sidebar. Without this the Manager whiteboard / Agent cards always render
  // the full cross-round history, so clicking a round had no visible effect.
  const filteredTimelineCollabs = data.timelineCollabs.filter(
    (c) => (c.innerRoundNumber || 1) === selectedInnerRound,
  );
  const isViewingLatestRound = selectedInnerRound === latestInnerRound;

  const stageStatuses = deriveStageStatuses(
    data.round?.status,
    data.round?.progress?.currentPhase,
    decisionsList.items.length,
    filteredTaskItems.length,
  );

  const [drawerOpenOverride, setDrawerOpenOverride] = useState<boolean | null>(
    null,
  );
  const currentPhase = (data.round?.progress?.currentPhase || "").toLowerCase();
  const roundFinalStatus = (data.round?.status || "").toLowerCase();
  // Match the canonical phases AND every ``acceptance_*`` sub-phase the backend
  // emits (prep/code/api/ux/scoring/done). The drawer additionally self-opens
  // off the acceptance-events stream (onRequestOpen) for the common case where
  // current_phase gets overwritten by transient ``cli_activity`` heartbeats.
  const inAcceptingPhase =
    currentPhase === "accepting" || currentPhase.startsWith("acceptance");
  const isFinalState =
    roundFinalStatus === "completed" || roundFinalStatus === "failed";
  const drawerOpen =
    drawerOpenOverride !== null
      ? drawerOpenOverride
      : inAcceptingPhase || isFinalState;

  useEffect(() => {
    if (currentPhase === "consensus_r1") {
      setDrawerOpenOverride(false);
    } else if (currentPhase === "accepting" && drawerOpenOverride !== null) {
      setDrawerOpenOverride(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPhase]);

  useEffect(() => {
    if (data.skillProposalReadyAt) {
      setPurchaseModalVisible(true);
    }
  }, [data.skillProposalReadyAt]);

  // 删除手动"打开审批单"入口后,skillProposalReadyAt 只在 SSE 事件那一刻递增、
  // 刷新即丢失。进入会议室时主动查一次 pending 技能申请,有则弹出审批单 —— 确保
  // 唯一的用户卡点(技能审批)不会因错过 SSE 而无法触达。
  useEffect(() => {
    if (!roundId) return;
    let cancelled = false;
    (async () => {
      try {
        const resp = await apiClient.get(
          `/rounds/${roundId}/skill-proposals/?status=pending`,
        );
        const proposals = resp.data.results ?? resp.data;
        // 仅当存在「带实际待审批技能」的提案时才弹 —— 已结束 round 可能残留
        // proposed_skills 为空的 pending 提案,不应据此弹出空白审批单。
        const hasPendingSkills =
          Array.isArray(proposals) &&
          proposals.some(
            (p: { proposed_skills?: unknown[] }) =>
              (p.proposed_skills?.length ?? 0) > 0,
          );
        if (!cancelled && hasPendingSkills) {
          setPurchaseModalVisible(true);
        }
      } catch {
        // 查询失败不致命 —— SSE skill_proposal_ready 仍可弹出审批单
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [roundId]);

  // === 会议室 ↔ 办公室 自动跳转 ============================================
  // 2c07e23 删除了「立即执行 / 散会」按钮、改成后端自动驱动,却没补上页面切换,
  // 用户共识完成后被卡在会议室。改由 round 阶段驱动 tab:
  //   - 共识阶段          → 停在会议室(不强制跳)
  //   - 进入执行/构建阶段  → 办公室 —— 除非有待审批的 skill 申请
  //   - 验收阶段          → 回会议室
  // 「不用申请就不等待、有申请则等待」: purchaseModalVisible 表示存在待用户签字的
  // 技能审批单,有则 computeRoundNavTarget 返回 null(留在会议室),批完(弹窗关闭)
  // 再跳办公室。current_phase 已在 pubsub / useRoundTableData 去除 cli_activity
  // 噪声,可直接驱动。ref 在(重新)挂载时按当前真实阶段初始化、仅在阶段切换时
  // 导航,故手动切 tab / 刷新都不会被强制弹走。
  const autoNavTargetRef = useRef<RoundNavTarget | undefined>(undefined);
  useEffect(() => {
    if (!roundId || !currentPhase) return;
    const target = computeRoundNavTarget(currentPhase, purchaseModalVisible);
    if (target === "ignore") return;
    if (autoNavTargetRef.current === undefined) {
      autoNavTargetRef.current = target;
      return;
    }
    if (target === autoNavTargetRef.current) return;
    autoNavTargetRef.current = target;
    if (target === "office" && activeTab !== "office") {
      navigate(`/workSpace/${roundId}`);
    } else if (target === "meeting" && activeTab !== "meeting") {
      navigate(`/round/${roundId}`);
    }
  }, [roundId, currentPhase, purchaseModalVisible, activeTab, navigate]);

  const {
    notifications,
    unreadCount,
    loading: notifLoading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  const contextValue: RoundTableLayoutContextValue = {
    data,
    projectId,
    taskItemsList,
    decisionsList,
    latestInnerRound,
    selectedInnerRound,
    setSelectedInnerRound,
    stageStatuses,
    filteredTaskItems,
    filteredTimelineCollabs,
    isViewingLatestRound,
    currentPhase,
    roundId,
    drawerOpen,
    setDrawerOpenOverride,
    setPurchaseModalVisible,
  };

  return (
    <RoundTableLayoutContext.Provider value={contextValue}>
      <div className={styles.container}>
        {/* sidebar */}
        <div className={styles.sidebarContent}>
          <div className={styles.sidebarHeader}>
            <div className={styles.logoBody}>
              <img
                src={isDarkMode ? logoNight : logoDay}
                alt="logo"
                className={styles.logo}
              />
            </div>
            <div className={styles.logoText}>
              <div className={styles.logoTitle}>Ones</div>
              <div className={styles.logoSubtitle}>协作空间</div>
            </div>
          </div>
          <div className={styles.sidebarBody}>
            <div className={styles.sideTitle}>召开的会议</div>
            <div className={styles.agentList}>
              {data.loading ? (
                <div className={styles.sidebarLoading}>加载中…</div>
              ) : data.error ? (
                <div className={styles.sidebarLoading}>{data.error}</div>
              ) : (
                Array.from({ length: latestInnerRound }, (_, i) => i + 1).map(
                  (rn) => {
                    const isFirst = rn === 1;
                    const isLatest = rn === latestInnerRound;
                    const roundStatus = data.round?.status?.toLowerCase() || "";
                    const isTerminal = [
                      "completed",
                      "failed",
                      "cancelled",
                    ].includes(roundStatus);
                    let label = "已完成";
                    if (isLatest && !isTerminal) {
                      label = "进行中";
                    } else if (isLatest && roundStatus === "failed") {
                      label = "失败";
                    } else if (isLatest && roundStatus === "cancelled") {
                      label = "已取消";
                    }
                    const typeLabel = isFirst
                      ? "首轮"
                      : `增量轮 ${toChineseNum(rn - 1)}`;
                    const isSelected = rn === selectedInnerRound;
                    return (
                      <div
                        key={rn}
                        className={`${styles.agentItem} ${
                          isSelected ? styles.agentItemActive : ""
                        }`}
                        onClick={() => setSelectedInnerRound(rn)}
                      >
                        <div className={styles.agentItemTop}>
                          <div
                            className={`${styles.agentItemNum} ${
                              isSelected ? styles.agentItemNumActive : ""
                            }`}
                          >
                            {rn}
                          </div>
                          <div
                            className={`${styles.agentItemTitle} ${
                              isSelected ? styles.agentItemTitleActive : ""
                            }`}
                          >
                            第{toChineseNum(rn)}轮 · {typeLabel}
                          </div>
                          {/* {isSelected && <div className={styles.activeDot} />} */}
                        </div>
                        <div className={styles.agentItemStatus}>
                          {/* <span>·</span> */}
                          <span>{label}</span>
                        </div>
                      </div>
                    );
                  },
                )
              )}
            </div>
          </div>
        </div>

        <div className={styles.main}>
          {/* header */}
          <div className={styles.header}>
            <div className={styles.headerLeft}>
              <div className={styles.headerTitleBody}>
                <div className={styles.headerTitleIcon}>
                  <div className={styles.dot}></div>
                </div>
                <div className={styles.headerTitleText}>
                  <div className={styles.headerTitle}>#智能协作</div>
                  <div className={styles.headerSubtitle}>
                    第 {latestInnerRound} 轮 · {data.round?.status ?? "准备中"}
                    {phaseLabel(currentPhase) && (
                      <>
                        {" "}
                        ·{" "}
                        <span style={{ color: "#1677ff" }}>
                          {phaseLabel(currentPhase)}
                        </span>
                      </>
                    )}
                    {" · "}
                    {
                      data.teamMembers.filter((m) => m.status === "Working")
                        .length
                    }
                    /{data.teamMembers.length} 位智能体在线
                  </div>
                </div>
                {isTerminalPhase(currentPhase) && roundId && (
                  <Button
                    type="primary"
                    size="small"
                    style={{ marginLeft: 12 }}
                    onClick={() =>
                      navigate(`/delivery?executionRoundId=${roundId}`)
                    }
                  >
                    前往交付
                  </Button>
                )}
              </div>
              {roundId && (
                <RoundContextTabs roundId={roundId} active={activeTab} />
              )}
            </div>
            <div className={styles.headerRight}>
              <div className={styles.typeSwitch}>
                <Button
                  className={`${styles.typeButton} ${styles.typeButtonActive}`}
                >
                  详细
                </Button>
                <Button className={styles.typeButton}>简报</Button>
              </div>
              <Popover
                content={
                  <NotificationPanel
                    notifications={notifications}
                    unreadCount={unreadCount}
                    loading={notifLoading}
                    onMarkAsRead={markAsRead}
                    onMarkAllAsRead={markAllAsRead}
                    onDelete={deleteNotification}
                    onClose={() => setNotifOpen(false)}
                  />
                }
                trigger="click"
                open={notifOpen}
                onOpenChange={setNotifOpen}
                placement="bottomRight"
                arrow={false}
              >
                <Badge count={unreadCount} size="small" offset={[-4, 4]}>
                  <AvataAnt
                    size={43}
                    icon={<BellOutlined style={{ color: "#9DB1AE" }} />}
                    style={{ cursor: "pointer" }}
                  />
                </Badge>
              </Popover>
            </div>
          </div>

          {/* content */}
          {children}
          {roundId && activeTab === "meeting" && (
            <AcceptanceDrawer
              key={`${roundId}-${latestInnerRound}`}
              roundId={roundId}
              innerRound={latestInnerRound}
              open={drawerOpen}
              onToggle={() => setDrawerOpenOverride(!drawerOpen)}
              onRequestOpen={() => setDrawerOpenOverride(true)}
              embedded
            />
          )}
        </div>
      </div>

      <CapabilityPurchaseModal
        visible={purchaseModalVisible}
        roundId={roundId || ""}
        onClose={() => setPurchaseModalVisible(false)}
      />
    </RoundTableLayoutContext.Provider>
  );
};
