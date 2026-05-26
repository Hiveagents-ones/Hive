import { useState, useEffect, useRef, createContext, useContext } from "react";
import { useParams, useSearchParams, useNavigate } from "react-router-dom";
import { phaseLabel, isTerminalPhase } from "@/utils/phaseLabel";
import { Button, Popover, Badge, Avatar as AvataAnt } from "antd";
import { BellOutlined } from "@ant-design/icons";
import { NotificationPanel } from "@/components/NotificationPanel";
import { CapabilityPurchaseModal } from "@/components/CapabilityPurchaseModal";
import RoundContextTabs from "@/components/RoundContextTabs/RoundContextTabs";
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
import styles from "./RoundTableLayout.module.css";

export interface RoundTableLayoutContextValue {
  data: ReturnType<typeof useRoundTableData>;
  projectId: number | null;
  taskItemsList: ReturnType<typeof usePaginatedList<AgentTaskItem>>;
  decisionsList: ReturnType<typeof usePaginatedList<ProjectDecision>>;
  latestInnerRound: number;
  selectedInnerRound: number;
  setSelectedInnerRound: (n: number) => void;
  stageStatuses: StageStatus[];
  filteredTaskItems: AgentTaskItem[];
  currentPhase: string;
  roundId: string | null | undefined;
  drawerOpen: boolean;
  setDrawerOpenOverride: (v: boolean | null) => void;
  setPurchaseModalVisible: (v: boolean) => void;
}

const RoundTableLayoutContext = createContext<RoundTableLayoutContextValue | null>(null);

export const useRoundTableLayout = () => {
  const ctx = useContext(RoundTableLayoutContext);
  if (!ctx) {
    throw new Error("useRoundTableLayout must be used within RoundTableLayout");
  }
  return ctx;
};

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

interface RoundTableLayoutProps {
  children: React.ReactNode;
  activeTab: "meeting" | "office" | "desk";
}

export const RoundTableLayout = ({ children, activeTab }: RoundTableLayoutProps) => {
  const [notifOpen, setNotifOpen] = useState<boolean>(false);
  const [purchaseModalVisible, setPurchaseModalVisible] = useState<boolean>(false);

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
    ...data.timelineCollabs.map(() => 1),
  );
  const [selectedInnerRound, setSelectedInnerRound] = useState<number>(latestInnerRound);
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

  const stageStatuses = deriveStageStatuses(
    data.round?.status,
    data.round?.progress?.currentPhase,
    decisionsList.items.length,
    filteredTaskItems.length,
  );

  const [drawerOpenOverride, setDrawerOpenOverride] = useState<boolean | null>(null);
  const currentPhase = (data.round?.progress?.currentPhase || "").toLowerCase();
  const roundFinalStatus = (data.round?.status || "").toLowerCase();
  const inAcceptingPhase = currentPhase === "accepting" || currentPhase === "acceptance";
  const isFinalState = roundFinalStatus === "completed" || roundFinalStatus === "failed";
  const drawerOpen =
    drawerOpenOverride !== null
      ? drawerOpenOverride
      : (inAcceptingPhase || isFinalState);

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
    </RoundTableLayoutContext.Provider>
  );
};
