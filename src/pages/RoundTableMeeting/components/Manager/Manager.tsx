import {
  UserOutlined,
  SoundOutlined,
  CheckCircleOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { Avatar } from "antd";
import roundTableTodoIcon from "@/assets/roundTable_todo_icon.png";
import styles from "./Manager.module.css";

const decisionList = [
  {
    id: 1,
    title: "采用 SSE + agentId 标签的流式协议",
    des: "D1 · 来自 后端",
  },
  {
    id: 2,
    title: "深色模式 surface 统一为 #142222",
    des: "D2 · 来自 设计",
  },
  {
    id: 3,
    title: "回归测试纳入断线重连场景",
    des: "D1 · 来自 QA",
  },
];

const conflictList = [
  {
    id: 1,
    titel: "前端期望按 phase 高亮，后端字段尚未冻结",
    tagList: ["前端", "后端"],
    status: "voting",
    voted: 2,
    total: 4,
  },
  {
    id: 2,
    titel: "团队正在针对阶段差异性深入讨论",
    tagList: ["前端", "后端"],
    status: "resolved",
  },
];

const toDoList = [
  {
    id: 1,
    title: "导出 useStreamingChat hook",
    position: "前端",
    date: "今日",
  },
  {
    id: 1,
    title: "冻结 OpenAPI v0.5",
    position: "后端",
    date: "今日",
  },
  {
    id: 1,
    title: "补齐角色 16px 图标",
    position: "设计",
    date: "明日",
  },
];
const Manager = () => {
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
            共享白板实时摘要：后端智能体 · @QA 我把 mock 数据放在
            fixtures/agents.json，可以直接喂给回放工具。
          </div>
        </div>
      </div>
      <div className={styles.main}>
        <div className={styles.mainItem}>
          <div className={`${styles.mainItemTitle} ${styles.decision}`}>
            <CheckCircleOutlined style={{ fontSize: 12 }} />
            <span> 已固定决策 · 3</span>
          </div>
          <div className={styles.decisionList}>
            {decisionList.map((item) => (
              <div key={item.id} className={styles.decisionItem}>
                <div className={styles.decisionItemContent}>
                  <span className={styles.decisionDot}></span>
                  <span className={styles.decisionTitle}>{item.title}</span>
                </div>
                <div className={styles.decisionDes}>{item.des}</div>
              </div>
            ))}
          </div>
        </div>
        <div className={styles.mainItem}>
          <div className={`${styles.mainItemTitle} ${styles.conflict}`}>
            <WarningOutlined style={{ fontSize: 12 }} />
            <span> 冲突待解决 · 1</span>
          </div>
          <div className={styles.conflictList}>
            {conflictList.map((item) =>
              item.status === "voting" ? (
                <div key={item.id} className={styles.conflictItemVoting}>
                  <div className={styles.conflictVotingTitle}>{item.titel}</div>
                  <div className={styles.conflictVotingFooter}>
                    <div className={styles.conflictTagList}>
                      {item.tagList.map((tag) => (
                        <span key={tag} className={styles.conflictTag}>
                          {tag}
                        </span>
                      ))}
                    </div>
                    <div className={styles.conflictVoteStatus}>
                      投票中 · {item.voted}/{item.total}
                    </div>
                  </div>
                </div>
              ) : (
                <div key={item.id} className={styles.conflictItemResolved}>
                  <div className={styles.conflictResolvedLeft}>
                    <span className={styles.conflictResolvedDot}></span>
                    <span className={styles.conflictResolvedTitle}>
                      {item.titel}
                    </span>
                  </div>
                  <span className={styles.conflictResolvedStatus}>已收敛</span>
                </div>
              ),
            )}
          </div>
        </div>
        <div className={styles.mainItem}>
          <div className={`${styles.mainItemTitle} ${styles.toDo}`}>
            <img src={roundTableTodoIcon} className={styles.todoIcon} />
            <span> 待办移交 · 3</span>
          </div>
          <div className={styles.toDoList}>
            {toDoList.map((item) => (
              <div key={item.id + item.title} className={styles.toDoItem}>
                <div className={styles.toDoBox}></div>
                <div className={styles.toDoTitle}>{item.title}</div>
                <div className={styles.toDoMeta}>
                  <span className={styles.toDoPosition}>{item.position}</span>
                  <span className={styles.toDoDate}>{item.date}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Manager;
