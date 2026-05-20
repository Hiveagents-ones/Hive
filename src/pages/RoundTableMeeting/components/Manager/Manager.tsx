import {
  UserOutlined,
  SoundOutlined,
  CheckCircleOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Avatar } from "antd";
import roundTableTodoIcon from "@/assets/roundTable_todo_icon.png";
import styles from "./Manager.module.css";
import type {
  ProjectDecision,
  AgentTaskItem,
  LiveCollab,
} from "../../useRoundTableData";

export interface ManagerProps {
  decisions: ProjectDecision[];
  taskItems: AgentTaskItem[];
  liveCollabs: LiveCollab[];
}

const Manager = ({ decisions, taskItems, liveCollabs }: ManagerProps) => {
  const latestCollab = liveCollabs.length > 0
    ? liveCollabs[liveCollabs.length - 1]
    : null;
  const headerSummary = latestCollab
    ? `${latestCollab.senderRole || latestCollab.senderAgentId.slice(0, 14)} · ${latestCollab.content.slice(0, 80)}${latestCollab.content.length > 80 ? '…' : ''}`
    : "等待协作消息…";

  const pendingTodos = taskItems.filter((t) => !t.isChecked).slice(0, 5);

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
            <span> 已固定决策 · {decisions.length}</span>
          </div>
          <div className={styles.decisionList}>
            {decisions.length === 0 ? (
              <div className={styles.decisionItem} style={{ opacity: 0.6 }}>
                <div className={styles.decisionItemContent}>
                  <span className={styles.decisionTitle}>(暂无决策)</span>
                </div>
              </div>
            ) : (
              decisions.slice(0, 3).map((item, idx) => (
                <div key={item.id} className={styles.decisionItem}>
                  <div className={styles.decisionItemContent}>
                    <span className={styles.decisionDot}></span>
                    <span className={styles.decisionTitle}>{item.title}</span>
                  </div>
                  <div className={styles.decisionDes}>
                    D{idx + 1} · {item.status || ''}
                  </div>
                </div>
              ))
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
            <span> 待办移交 · {pendingTodos.length}</span>
          </div>
          <div className={styles.toDoList}>
            {pendingTodos.length === 0 ? (
              <div className={styles.toDoItem} style={{ opacity: 0.6 }}>
                <div className={styles.toDoTitle}>(暂无待办)</div>
              </div>
            ) : (
              pendingTodos.map((item) => (
                <div key={item.id} className={styles.toDoItem}>
                  <div className={styles.toDoBox}></div>
                  <div className={styles.toDoTitle}>{item.content}</div>
                  <div className={styles.toDoMeta}>
                    <span className={styles.toDoPosition}>
                      Agent #{item.agentId}
                    </span>
                    <span className={styles.toDoDate}>{item.category}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Manager;
