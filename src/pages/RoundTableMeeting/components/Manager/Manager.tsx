import {
  UserOutlined,
  SoundOutlined,
  CheckCircleOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Avatar } from "antd";
import roundTableTodoIcon from "@/assets/roundTable_todo_icon.png";
import { usePaginatedList } from "@/hooks/usePaginatedList";
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import styles from "./Manager.module.css";
import type {
  ProjectDecision,
  AgentTaskItem,
  TimelineCollab,
} from "../../useRoundTableData";

export interface ManagerProps {
  projectId: number | null;
  /**
   * Persisted round-table collab (TimelineEvent-backed). Manager card
   * surfaces the latest R2 / R3-final synthesis in the "共享白板实时摘要"
   * subtitle. SSE-only liveCollabs are intentionally NOT used here — SSE
   * evaporates mid-round so the summary must come from the persisted feed.
   */
  timelineCollabs: TimelineCollab[];
}

/**
 * Collapse markdown / whitespace into a clean single-line preview. The
 * whiteboard summary and the hand-off (待办移交) titles render inside
 * ``white-space: nowrap; text-overflow: ellipsis`` containers, so block-level
 * markdown is inappropriate here — instead we strip the syntax (the backend
 * may push markdown / Supervisor / ``[PLAN_CRITIQUE]`` blobs) to clean prose
 * before truncating.
 */
function toPlainPreview(s: string): string {
  let text = s.trim();
  // JSON payloads (e.g. R3 决议 的 API 契约 {"apicontracts":[...]}) would
  // otherwise leak raw braces/quotes into the one-line preview — surface the
  // human-readable description-ish field values instead.
  if (/^[[{]/.test(text)) {
    const vals = [
      ...text.matchAll(
        /"(?:description|content|summary|what|title|name)"\s*:\s*"((?:[^"\\]|\\.)*)"/g,
      ),
    ].map((x) => x[1].replace(/\\"/g, '"'));
    text = vals.length ? vals.join("；") : text.replace(/[{}[\]"]/g, " ");
  }
  return text
    .replace(/```[\s\S]*?```/g, " ") // fenced code blocks
    .replace(/`([^`]*)`/g, "$1") // inline code
    .replace(/^#{1,6}\s*/gm, "") // headings
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links → text
    .replace(/[*_~>]+/g, "") // emphasis / blockquote markers
    .replace(/^[-*+]\s+/gm, "") // list bullets
    .replace(/\s+/g, " ") // collapse whitespace / newlines
    .trim();
}

const Manager = ({ projectId, timelineCollabs }: ManagerProps) => {
  const decisionsList = usePaginatedList<ProjectDecision>({
    endpoint: "/decisions/",
    params: { project: projectId ?? undefined },
    enabled: projectId != null,
  });
  const tasksList = usePaginatedList<AgentTaskItem>({
    endpoint: "/agent-task-items/",
    params: {
      project: projectId ?? undefined,
      is_checked: false,
      ordering: "order",
    },
    enabled: projectId != null,
  });

  const decisionSentinelRef = useInfiniteScroll(
    decisionsList.hasMore && !decisionsList.loading,
    decisionsList.loadMore,
  );
  const taskSentinelRef = useInfiniteScroll(
    tasksList.hasMore && !tasksList.loading,
    tasksList.loadMore,
  );

  // Surface the most recent Manager synthesis (R2 / R3-final) from the
  // persisted timeline. Sorted newest-first by timestamp.
  const latestManagerTurn = [...timelineCollabs]
    .filter(
      (c) =>
        c.phase === "consensus_r2" || c.phase === "consensus_r3_final",
    )
    .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))[0];
  const managerPlain = latestManagerTurn
    ? toPlainPreview(latestManagerTurn.content)
    : "";
  const headerSummary = latestManagerTurn
    ? `${latestManagerTurn.phase === "consensus_r2" ? "R2 综合" : "R3 决议"} · ${managerPlain.slice(0, 80)}${managerPlain.length > 80 ? "…" : ""}`
    : "等待 Manager 综合(R2/R3)…";

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div className={styles.avatar}>
          <Avatar
            icon={<UserOutlined />}
            size={40}
            style={{ backgroundColor: "#3AC1B3" }}
          />
          <div className={styles.onlineDot}></div>
        </div>
        <div className={styles.headerText}>
          <div className={styles.title}>
            <div className={styles.name}>Manager (项目经理)</div>
            <div className={styles.tag}>会议主持</div>
          </div>
          <div className={styles.description}>
            <SoundOutlined
              style={{ color: "#3AC1B3", marginRight: 6, fontSize: 14 }}
            />
            共享白板实时摘要:{headerSummary}
          </div>
        </div>
      </div>
      <div className={styles.main}>
        <div className={styles.mainItem}>
          <div className={`${styles.mainItemTitle} ${styles.decision}`}>
            <CheckCircleOutlined style={{ fontSize: 12 }} />
            <span> 已固定决策 · {decisionsList.items.length}</span>
          </div>
          <div className={styles.decisionList}>
            {decisionsList.items.length === 0 && !decisionsList.loading ? (
              <div className={styles.decisionItem} style={{ opacity: 0.6, color: '#8a9a9a' }}>
                <div className={styles.decisionItemContent}>
                  <span className={styles.decisionTitle}>(暂无决策)</span>
                </div>
              </div>
            ) : (
              decisionsList.items.map((item, idx) => (
                <div key={item.id} className={styles.decisionItem}>
                  <div className={styles.decisionItemContent}>
                    <span className={styles.decisionDot}></span>
                    <span className={styles.decisionTitle}>
                      {item.key}: {item.value}
                    </span>
                  </div>
                  <div className={styles.decisionDes}>
                    D{idx + 1} · {item.category}
                    {item.isActive ? '' : ' · 已替代'}
                  </div>
                </div>
              ))
            )}
            <div ref={decisionSentinelRef} style={{ height: 1 }} />
            {decisionsList.loading && (
              <div style={{ opacity: 0.5, padding: 4, fontSize: 11 }}>
                加载中…
              </div>
            )}
          </div>
        </div>
        <div className={styles.mainItem}>
          <div className={`${styles.mainItemTitle} ${styles.conflict}`}>
            <WarningOutlined style={{ fontSize: 12 }} />
            <span> 冲突待解决 · 0</span>
          </div>
          <div className={styles.conflictList}>
            {/*
              Conflict tracking has no backend equivalent in this iteration.
              Future work: derive from SkillProposal pending count or a
              dedicated ConflictResolution model.
            */}
            <div
              className={styles.conflictItemResolved}
              style={{ opacity: 0.6 }}
            >
              <div className={styles.conflictResolvedLeft}>
                <span className={styles.conflictResolvedTitle}>
                  (冲突追踪尚未接入)
                </span>
              </div>
            </div>
          </div>
        </div>
        <div className={styles.mainItem}>
          <div className={`${styles.mainItemTitle} ${styles.toDo}`}>
            <img src={roundTableTodoIcon} className={styles.todoIcon} />
            <span> 待办移交 · {tasksList.items.length}</span>
          </div>
          <div className={styles.toDoList}>
            {tasksList.items.length === 0 && !tasksList.loading ? (
              <div className={styles.toDoItem} style={{ opacity: 0.6, color: '#8a9a9a' }}>
                <div className={styles.toDoTitle}>(暂无待办)</div>
              </div>
            ) : (
              tasksList.items.map((item) => (
                <div key={item.id} className={styles.toDoItem}>
                  <div className={styles.toDoBox}></div>
                  <div className={styles.toDoTitle}>
                    {toPlainPreview(item.content)}
                  </div>
                  <div className={styles.toDoMeta}>
                    <span className={styles.toDoPosition}>
                      Agent #{item.agent}
                    </span>
                    <span className={styles.toDoDate}>{item.category}</span>
                  </div>
                </div>
              ))
            )}
            <div ref={taskSentinelRef} style={{ height: 1 }} />
            {tasksList.loading && (
              <div style={{ opacity: 0.5, padding: 4, fontSize: 11 }}>
                加载中…
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Manager;
