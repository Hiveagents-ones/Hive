import { useState, useEffect, useRef } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { phaseLabel, isTerminalPhase } from "@/utils/phaseLabel";
import { Input, Button, Popover, Badge, Avatar as AvataAnt } from "antd";
import {
  BellOutlined,
  PaperClipOutlined,
  SendOutlined,
  ClockCircleOutlined,
  CheckOutlined,
} from "@ant-design/icons";
import { NotificationPanel } from "@/components/NotificationPanel";
import { CapabilityPurchaseModal } from "@/components/CapabilityPurchaseModal";
import RoundContextTabs from "@/components/RoundContextTabs/RoundContextTabs";
import { useNotifications } from "@/hooks/useNotifications";
import logoNight from "@/assets/logo-night.png";
import logoDay from "@/assets/logo-day.png";
import { useDarkModeValue } from "@/hooks/useDarkMode";
import roundTableBodySidebarIcon from "@/assets/roundTable_bodySidebar_icon.png";
import roundTableEndMeetingBtnIcon from "@/assets/roundTable_end_meeting_btn_icon.png";
import Manager from "./components/Manager/Manager";
import Agent from "./components/Agent/Agent";
import type { StageStatus } from "./components/StagePanel/StagePanel";
import styles from "./RoundTableMeeting.module.css";
import {
  useRoundTableData,
  type AgentTaskItem,
  type ProjectDecision,
} from "./useRoundTableData";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { AcceptanceDrawer } from "./components/AcceptanceDrawer/AcceptanceDrawer";

// 5 stages of ``_run_consensus`` in
// backend/orchestration/container_orchestrator.py.
//
// Framework follows persisted artifacts (DB tables), not transient SSE.
// SSE evaporates mid-round and cannot survive page refresh / historical
// replay; it is at most a hint for "this stage is currently active".
//
//   R1 / R2 — collaboration text  → NOT yet persisted (backend TODO:
//             补 ingest collaboration_message with phase=consensus_r{1,2})
//   R3      — final consensus     → ProjectDecision 表
//   R4      — per-agent subtasks  → AgentTaskItem 表
//   R5      — cycle removal       → 无独立持久化(纯算法,修改 R4 plan)
const ROUND_STAGES: Array<{
  index: 1 | 2 | 3 | 4 | 5;
  title: string;
  subtitle: string;
  inputs: string;
  outputs: string;
  source: string;
}> = [
  {
    index: 1,
    title: "Round 1 · 开放讨论",
    subtitle: "各抒己见",
    inputs: "项目总需求 + 各 Agent 负责的需求子集",
    outputs: "每个 Agent 的 6 议题发言(仓库 / 技术 / 目录 / 接口 / 端口 / 子任务)",
    source: "TimelineEvent · collaboration_message(phase=consensus_r1)",
  },
  {
    index: 2,
    title: "Round 2 · Manager 综合",
    subtitle: "归纳共识 / 识别分歧",
    inputs: "R1 各 Agent 发言全文",
    outputs: "consensus 草案 + conflicts[] + questions{}",
    source: "TimelineEvent · collaboration_message(phase=consensus_r2)",
  },
  {
    index: 3,
    title: "Round 3 · 冲突解决",
    subtitle: "投票收敛 + 决策固化",
    inputs: "R2 冲突 + Manager 问题 → 各 Agent 立场",
    outputs: "ProjectDecision × N(architecture / api_design / tech_stack / dependency)",
    source: "ProjectDecision 表 · /api/v1/decisions/",
  },
  {
    index: 4,
    title: "Round 4 · 各自规划",
    subtitle: "拆分待办",
    inputs: "R3 consensus + 各 Agent 工具(lookup_skills / submit_plan)",
    outputs: "AgentTaskItem × N(每 Agent 的 subtasks + 依赖图)",
    source: "AgentTaskItem 表 · /api/v1/agent-task-items/",
  },
  {
    index: 5,
    title: "Round 5 · 环检测",
    subtitle: "DFS 清除循环依赖",
    inputs: "R4 所有 Agent 的 _fine_deps[](跨 Agent 任务依赖)",
    outputs: "去环后的依赖图(in-memory,影响 R4 plan 的 depends_on)",
    source: "ExecutionRound.metadata.cycle_removal(规划中,暂无持久化)",
  },
];

/**
 * Derive each stage's status from persisted-artifact presence.
 *
 * Priority:
 *   1. round.status === 'completed' | 'cancelled' | 'failed' → 所有 done
 *   2. 该阶段已有持久化产物 → done
 *   3. 当前最早无产物的阶段 → active
 *   4. 其余 → pending
 *
 * R1/R2 缺持久化通道,目前只能从 round.status 间接推导(round
 * 跑到 running 就视为 R1/R2 完成或正在进行);后端补 ingest 之后
 * 会自动切到精确判定。
 */
/** Map ContainerOrchestrator's ``on_progress(phase=...)`` tags onto the
 *  5-stage agenda (R1–R5). Anything past R5 (executing/accepting/merging
 *  /uploading/...) lands on index 5 → all 5 stages render as done while
 *  the round is in execution. */
const PHASE_TO_STAGE_IDX: Record<string, number> = {
  consensus_r1: 0,
  consensus_r2: 1,
  consensus_r3: 2,
  consensus_r3_final: 2,
  consensus_r4: 3,
  consensus_r5: 4,
  consensus_r5_5: 4,
  // Post-consensus phases: all 5 stages done, none active.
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
  // Pre-consensus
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
  // Primary path: persisted ``ExecutionProgress.current_phase``.
  // Container dual-writes this at every consensus / execution phase
  // transition. We map it to the active stage index directly — no
  // need to triangulate from decisions / taskItems presence.
  const phase = (currentPhase || "").toLowerCase();
  const mappedIdx = PHASE_TO_STAGE_IDX[phase];
  if (mappedIdx !== undefined) {
    const result: StageStatus[] = ["pending", "pending", "pending", "pending", "pending"];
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
  // Fallback for legacy rounds without persisted phase: derive from
  // artifact presence with back-propagation (R1→R5 is linear; later
  // artifact implies all earlier stages done).
  const hasArtifact = [
    s === "running" || s === "executing" || decisionsCount > 0 || taskItemsCount > 0,
    s === "running" || s === "executing" || decisionsCount > 0 || taskItemsCount > 0,
    decisionsCount > 0,
    taskItemsCount > 0,
    false,
  ];
  for (let i = hasArtifact.length - 2; i >= 0; i--) {
    if (hasArtifact[i + 1]) hasArtifact[i] = true;
  }
  const result: StageStatus[] = ["pending", "pending", "pending", "pending", "pending"];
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

const RoundTableMeeting = () => {
  const [notifOpen, setNotifOpen] = useState<boolean>(false);
  const [purchaseModalVisible, setPurchaseModalVisible] =
    useState<boolean>(false);
  // roundId: prefer path param `/round/:roundId`, fall back to legacy
  // `?roundId=<id>` query for backward compat. When both are missing
  // the SSE subscription is skipped gracefully.
  const { roundId: routeRoundId } = useParams<{ roundId: string }>();
  const [searchParams] = useSearchParams();
  const roundId = routeRoundId || searchParams.get("roundId");
  const navigate = useNavigate();
  const isDarkMode = useDarkModeValue();
  const data = useRoundTableData(roundId);

  // RoundTable page only consumes round-table specific data:
  //   - ProjectDecision  (R2/R3 manager consensus)
  //   - AgentTaskItem    (R4 each agent's plan)
  //   - SSE live events  (R1-R4 in-progress messages from useRoundTableData)
  // AgentThinking / AgentCollaboration are execution-phase tables and
  // are intentionally NOT fetched here — they polluted the round-table
  // view with "Starting task 8/9" and submit_plan JSON dumps.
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

  // ── Inner round selection ───────────────────────────────────────
  // 单个 round_id 可以有多个内部轮次(首轮 + N 个增量修复轮)。
  // sidebar 列出已经观察到的所有轮次,默认选最新一轮。
  const latestInnerRound = Math.max(
    1,
    data.round?.progress?.currentInnerRound ?? 1,
    data.round?.totalInnerRounds ?? 0,
    ...taskItemsList.items.map((t) => t.innerRoundNumber || 1),
    ...data.collaborations.map((c) => c.innerRoundNumber || 1),
    ...data.timelineCollabs.map(() => 1), // timeline collabs 没有字段,保持 1
  );
  const [selectedInnerRound, setSelectedInnerRound] = useState<number>(
    latestInnerRound,
  );
  // 跟随最新轮自动跳转:当 latestInnerRound 增加(orchestrator 进了新轮)
  // 且用户还没主动切到旧轮时,自动切到新轮。
  const prevLatestRef = useRef(latestInnerRound);
  useEffect(() => {
    if (latestInnerRound > prevLatestRef.current) {
      // 只在用户视图还停在原本"最新"轮时跟随;手动切到旧轮的不打扰
      if (selectedInnerRound === prevLatestRef.current) {
        setSelectedInnerRound(latestInnerRound);
      }
      prevLatestRef.current = latestInnerRound;
    }
  }, [latestInnerRound, selectedInnerRound]);

  // 按 selectedInnerRound 过滤 task items(sidebar 之前的 agent
  // grouping 已经被轮次列表取代,这里仅留过滤后的列表供其他派生使用)。
  const filteredTaskItems = taskItemsList.items.filter(
    (t) => (t.innerRoundNumber || 1) === selectedInnerRound,
  );

  // 5-stage status driven by ExecutionProgress.current_phase (backend
  // dual-writes at every phase transition from ContainerOrchestrator).
  // Artifact-presence derivation is kept as a fallback for legacy rounds
  // that pre-date the dual-write hook.
  const stageStatuses = deriveStageStatuses(
    data.round?.status,
    data.round?.progress?.currentPhase,
    decisionsList.items.length,
    filteredTaskItems.length,
  );

  // ── AcceptanceDrawer 状态 ──────────────────────────────────────────
  const [drawerOpenOverride, setDrawerOpenOverride] = useState<boolean | null>(null);

  const currentPhase = (data.round?.progress?.currentPhase || "").toLowerCase();
  const roundFinalStatus = (data.round?.status || "").toLowerCase();
  const inAcceptingPhase = currentPhase === "accepting" || currentPhase === "acceptance";
  // Keep the drawer open once the round has finished so users can
  // review the final score / per-requirement breakdown. Without this
  // the drawer collapsed the moment the orchestrator moved past
  // acceptance into preview_keepalive / completed and the user lost
  // the Act 5 ActReport card immediately after it appeared.
  const isFinalState = roundFinalStatus === "completed" || roundFinalStatus === "failed";
  const drawerOpen =
    drawerOpenOverride !== null
      ? drawerOpenOverride
      : (inAcceptingPhase || isFinalState);

  // 当 orchestrator 进入新一轮 consensus_r1 时自动收起 drawer；
  // 当重新进入 accepting 阶段时重置 override，恢复自动展开行为。
  useEffect(() => {
    if (currentPhase === "consensus_r1") {
      setDrawerOpenOverride(false);
    } else if (currentPhase === "accepting" && drawerOpenOverride !== null) {
      setDrawerOpenOverride(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentPhase]);

  // Open purchase modal when hook signals a skill_proposal_ready SSE event.
  // The actual SSE subscription lives in useRoundTableData to avoid duplicate channel.
  useEffect(() => {
    if (data.skillProposalReadyAt) {
      setPurchaseModalVisible(true);
    }
  }, [data.skillProposalReadyAt]);
  const {
    notifications,
    unreadCount,
    loading: notifLoading,
    markAsRead,
    markAllAsRead,
    deleteNotification,
  } = useNotifications();

  return (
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
          <div className={styles.sideTitle}>轮次</div>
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
                  const isTerminal = ["completed", "failed", "cancelled"].includes(
                    roundStatus,
                  );
                  // 该轮的状态:
                  //   < latest → 已完成(后续还有轮次,自然意味着此轮没通过验收)
                  //   == latest && round running → 进行中
                  //   == latest && round terminal → 跟 round.status 一致
                  let label = "已完成";
                  let dotClass = styles.agentStatusComplete ?? "";
                  if (isLatest && !isTerminal) {
                    label = "进行中";
                    dotClass = styles.agentStatusWorking ?? "";
                  } else if (isLatest && roundStatus === "failed") {
                    label = "失败";
                    dotClass = styles.agentStatusError ?? "";
                  } else if (isLatest && roundStatus === "cancelled") {
                    label = "已取消";
                    dotClass = styles.agentStatusAwait ?? "";
                  }
                  const typeLabel = isFirst ? "首轮" : `增量轮 ${rn - 1}`;
                  const isSelected = rn === selectedInnerRound;
                  return (
                    <div
                      key={rn}
                      className={styles.agentItem}
                      style={{
                        cursor: "pointer",
                        background: isSelected
                          ? "rgba(58, 193, 179, 0.10)"
                          : undefined,
                        borderLeft: isSelected
                          ? "3px solid #3ac1b3"
                          : "3px solid transparent",
                        paddingLeft: "8px",
                      }}
                      onClick={() => setSelectedInnerRound(rn)}
                    >
                      <div className={styles.agentItemRow}>
                        <div className={styles.agentBody}>
                          <div
                            className={styles.agentName}
                            style={{ fontWeight: isSelected ? 600 : 400 }}
                          >
                            第 {rn} 轮 · {typeLabel}
                          </div>
                        </div>
                        <div className={`${styles.agentStatus} ${dotClass}`}></div>
                      </div>
                      <ul className={styles.agentTaskList}>
                        <li style={{ color: "#8a9a9a", fontSize: 12 }}>
                          <span>·</span>
                          <span>{label}</span>
                        </li>
                      </ul>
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
                  第 {latestInnerRound} 轮 · {data.round?.status ?? '准备中'}
                  {phaseLabel(currentPhase) && (
                    <> · <span style={{ color: '#1677ff' }}>{phaseLabel(currentPhase)}</span></>
                  )}
                  {' · '}
                  {data.teamMembers.filter(m => m.status === 'Working').length}
                  /
                  {data.teamMembers.length} 位智能体在线
                </div>
              </div>
              {isTerminalPhase(currentPhase) && roundId && (
                <Button
                  type="primary"
                  size="small"
                  style={{ marginLeft: 12 }}
                  onClick={() => navigate(`/delivery?executionRoundId=${roundId}`)}
                >
                  前往交付
                </Button>
              )}
            </div>
            {roundId && (
              <RoundContextTabs roundId={roundId} active="meeting" />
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
        {/* body  */}
        <div className={styles.body}>
          <div className={styles.bodyContent}>
            {decisionsList.items.length > 0 && (
              <div className={styles.decisionBanner}>
                📌 已固化 {decisionsList.items.length} 条决策
              </div>
            )}
            {/* Manager card — figma 原布局保留 · 三列:
                已固定决策(R3 ProjectDecision)
                冲突待解决(尚未接入)
                待办移交(R4 AgentTaskItem)
                description 摘要现在显示最新 R2/R3-final Manager 综合
                (来自 TimelineEvent 持久化通道,非 SSE). */}
            <div className={styles.managerContainer}>
              <Manager
                projectId={projectId}
                timelineCollabs={data.timelineCollabs}
              />
            </div>
            {/* Agent grid — figma 原布局保留 · 每个 agent 卡内的 entries
                现在由 timelineCollabs(TimelineEvent 持久化)填充该 agent
                在 R1/R3 的发言,带 [R1]/[R3] 阶段标签. */}
            <div className={styles.agentConatiner}>
              <Agent
                projectId={projectId}
                teamMembers={data.teamMembers}
                timelineCollabs={data.timelineCollabs}
                liveThinkings={data.liveThinkings}
              />
            </div>
          </div>
          <div className={styles.bodySidebar}>
            <div className={styles.bodySidebarHeader}>
              <div className={styles.bodySidebarHeaderDetail}>
                <div className={styles.bodySidebarHeaderTitle}>会议议程</div>
                <div className={styles.bodySidebarHeaderSubtitle}>
                  共 5 阶段 ·{" "}
                  {(() => {
                    const activeIdx = stageStatuses.findIndex(
                      (s) => s === "active",
                    );
                    if (activeIdx >= 0) return `R${activeIdx + 1} 进行中`;
                    if (stageStatuses.every((s) => s === "done"))
                      return "已完成";
                    return "准备中";
                  })()}
                </div>
              </div>
              <img
                src={roundTableBodySidebarIcon}
                alt="icon"
                className={styles.bodySidebarHeaderIcon}
              />
            </div>
            <div className={styles.roundTabelList}>
              {ROUND_STAGES.map((stage, idx) => {
                const status = stageStatuses[idx];
                return (
                <div
                  key={stage.index}
                  className={`${styles.roundTabelItem} ${
                    status === "done"
                      ? styles.roundTabelItemDone
                      : status === "active"
                        ? styles.roundTabelItemActive
                        : ""
                  }`}
                >
                  <div className={styles.roundTabelItemTop}>
                    <div
                      className={`${styles.roundTabelItemNum} ${
                        status === "done"
                          ? styles.roundTabelItemNumDone
                          : status === "active"
                            ? styles.roundTabelItemNumActive
                            : ""
                      }`}
                    >
                      {status === "done" ? <CheckOutlined /> : stage.index}
                    </div>
                    <div
                      className={`${styles.roundTabelItemTitle} ${
                        status === "done"
                          ? styles.roundTabelItemTitleDone
                          : status === "active"
                            ? styles.roundTabelItemTitleActive
                            : ""
                      }`}
                    >
                      {stage.title}
                    </div>
                    {status === "active" && (
                      <div className={styles.activeDot} />
                    )}
                  </div>
                  <div className={styles.meetingTime}>
                    <ClockCircleOutlined />
                    <div className={styles.meetingTimeText}>
                      {stage.subtitle}
                    </div>
                  </div>
                </div>
                );
              })}
            </div>
            <div className={styles.speechTiming}>
              <div className={styles.speechTimingTitle}>当前发言时序</div>
              <div className={styles.speechTimingList}>
                {(() => {
                  // SSE live collaboration messages only. The REST
                  // AgentCollaboration table is execution-phase data
                  // and not part of round-table semantics, so the
                  // sidebar timeline shows just what's flowing right
                  // now on the execution:<round_id> channel.
                  type SpeechEntry = { id: string; role: string; content: string; time: string };
                  const liveEntries: SpeechEntry[] = data.liveCollabs
                    .slice()
                    .reverse()
                    .slice(0, 4)
                    .map((c, i) => ({
                      id: `live-${i}-${c.ts}`,
                      role: c.senderRole || c.senderAgentId.slice(0, 14),
                      content: c.content,
                      time: new Date(c.ts).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' }),
                    }));
                  if (liveEntries.length === 0) {
                    return <div className={styles.speechTimingItem}>(暂无发言)</div>;
                  }
                  return liveEntries.map(item => (
                    <div key={item.id} className={styles.speechTimingItem}>
                      <div className={styles.speechTimingTime}>{item.time}</div>
                      <div className={styles.speechTimingContent}>
                        <span className={styles.speechTimingDot}></span>
                        <span className={styles.speechTimingRole}>{item.role}</span>
                        <span className={styles.speechTimingText}>
                          {item.content.slice(0, 60)}
                          {item.content.length > 60 ? '…' : ''}
                        </span>
                      </div>
                    </div>
                  ));
                })()}
              </div>
            </div>
            <div className={styles.sidebarDivider}></div>
            <Button
              className={styles.endMeetingButton}
              onClick={() => setPurchaseModalVisible(true)}
            >
              散会并整理采购清单
              {/* <FileTextOutlined /> */}
              <img
                src={roundTableEndMeetingBtnIcon}
                className={styles.endMeetingButtonIcon}
              />
            </Button>
          </div>
        </div>
        {/* footer */}
        <div className={styles.footer}>
          <div className={styles.reminder}>
            <Button className={styles.reminderButton}>@全员</Button>
            <Button className={styles.reminderButton}>/决策</Button>
          </div>
          <Input
            className={styles.chatInput}
            placeholder="向会议室提问、@某个智能体、或用 /决策 固定一条共识…"
            suffix={
              <div className={styles.inputActions}>
                <PaperClipOutlined className={styles.attachIcon} />
                <Button className={styles.sendButton}>
                  <SendOutlined />
                </Button>
              </div>
            }
            disabled
          />
          <div className={styles.agentOnline}>
            <span className={styles.onlineDot}></span>
            <span>4 个智能体在线</span>
          </div>
        </div>
      </div>
      <CapabilityPurchaseModal
        visible={purchaseModalVisible}
        roundId={roundId || ""}
        onClose={() => setPurchaseModalVisible(false)}
        onConfirm={() => {
          setPurchaseModalVisible(false);
        }}
      />
      {roundId && (
        <AcceptanceDrawer
          key={`${roundId}-${latestInnerRound}`}
          roundId={roundId}
          innerRound={latestInnerRound}
          open={drawerOpen}
          onToggle={() => setDrawerOpenOverride(!drawerOpen)}
        />
      )}
    </div>
  );
};
export default RoundTableMeeting;
