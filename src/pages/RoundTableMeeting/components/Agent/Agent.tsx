import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import roundTableFrontEndIcon from "@/assets/roundTable_front_end_icon.png";
import roundTableQAIcon from "@/assets/roundTable_QA_icon.png";
import roundTableUiIcon from "@/assets/roundTable_ui_icon.png";
import roundTableBackendIcon from "@/assets/roundTable_backend_icon.png";
import styles from "./Agent.module.css";

const agentList = [
  {
    id: 1,
    name: "前端智能体",
    color: "#A7D9B844",
    icon: roundTableFrontEndIcon,
    skills: "Next.js · TypeScript",
    status: "聆听",
    list: [
      {
        id: 1,
        type: "想法",
        content:
          "我建议把会议室拆分成 Whiteboard / Boards / Agenda 三个独立模块。",
        time: "10:42",
      },
      {
        id: 2,
        type: "提问",
        content: "对接 @后端 的 SSE 流，每条消息打一个 agentId 标签即可分发。",
        time: "10:43",
        target: "后端",
      },
      {
        id: 3,
        type: "产出",
        content: "已生成 useStreamingChat hook，先 mock 数据走通链路。",
        time: "10:45",
      },
    ],
  },
  {
    id: 2,
    name: "后端智能体",
    color: "#E8B07A44",
    icon: roundTableBackendIcon,
    skills: "Node · PostgreSQL",
    status: "发言中",
    speakingContent:
      "@QA 我把 mock 数据放在 fixtures/agents.json，可以直接喂给回放工具。",
    list: [
      {
        id: 1,
        type: "产出",
        content: "POST /sessions/:id/messages 已经支持 server-sent events。",
        time: "10:40",
      },
      {
        id: 2,
        type: "想法",
        content:
          "字段建议：role / content / phase / refs[]，方便前端按 phase 高亮。",
        time: "10:42",
      },
      {
        id: 3,
        type: "提问",
        content:
          "@QA 我把 mock 数据放在 fixtures/agents.json，可以直接喂给回放工具。",
        time: "10:44",
        target: "QA",
      },
    ],
  },
  {
    id: 3,
    name: "UI 设计智能体",
    icon: roundTableUiIcon,
    color: "#C9A7E844",
    skills: "Figma · 设计系统",
    status: "聆听",
    list: [
      {
        id: 1,
        type: "决策",
        content:
          "深色模式下气泡背景请使用 surface/raised（#142222），分隔线用 white/4%。",
        time: "10:38",
      },
      {
        id: 2,
        type: "想法",
        content: "智能体头像使用渐变描边，speaking 状态加 12px 的青色辉光。",
        time: "10:41",
      },
      {
        id: 3,
        type: "产出",
        content: "需要一组 16px 的角色图标（前端/后端/设计/QA）我来出。",
        time: "10:43",
      },
    ],
  },
  {
    id: 4,
    name: "QA 测试智能体",
    color: "#7AD0C244",
    icon: roundTableQAIcon,
    skills: "Playwright · 用例集",
    status: "聆听",
    list: [
      {
        id: 1,
        type: "产出",
        content: "已经覆盖了流式断线、重连、消息乱序三类边界用例。",
        time: "10:39",
      },
      {
        id: 2,
        type: "提问",
        content:
          "@前端 简报模式下气泡淡出动画建议加一个 prefers-reduced-motion 兜底。",
        time: "10:42",
        target: "前端",
      },
      {
        id: 3,
        type: "想法",
        content: "回归通过，等冲突解决后再跑一次完整 e2e。",
        time: "10:44",
      },
    ],
  },
];

const Agent = () => {
  return (
    <div className={styles.agentWrapper}>
      {agentList.map((agent, index) =>
        agent.status === "发言中" && agent.speakingContent ? (
          <div
            key={`speak-${agent.id}`}
            className={`${styles.speakingOverlay} ${
              index % 2 === 0
                ? styles.speakingOverlayLeft
                : styles.speakingOverlayRight
            }`}
            style={{
              bottom: `calc(100% - ${Math.floor(index / 2) * 312 - 8}px)`,
            }}
          >
            {agent.speakingContent}
          </div>
        ) : null,
      )}
      <div className={styles.agentGrid}>
        {agentList.map((agent) => (
          <div key={agent.id} className={styles.agentItemWrapper}>
            <div
              className={`${styles.container} ${
                agent.status === "发言中" ? styles.speaking : ""
              }`}
            >
              <div className={styles.header}>
                <div className={styles.agentDetail}>
                  <div className={styles.avatarWrapper}>
                    <Avatar
                      icon={<UserOutlined style={{ color: "#ffffff" }} />}
                      size={40}
                      shape="circle"
                      style={{
                        background: agent.color,
                      }}
                    />
                    {agent.status === "发言中" && (
                      <div className={styles.onlineDot} />
                    )}
                  </div>
                  <div className={styles.agentInfo}>
                    <div className={styles.agentName}>
                      <span>{agent.name}</span>
                      <img
                        src={agent.icon}
                        alt="agent-icon"
                        className={styles.agentIcon}
                      />
                    </div>
                    <div className={styles.agentSkills}>{agent.skills}</div>
                  </div>
                </div>
                <div className={styles.agentStatus}>{agent.status}</div>
              </div>
              <div className={styles.agentContent}>
                <div className={styles.agentList}>
                  {agent.list.map((item) => {
                    const typeClass =
                      item.type === "提问"
                        ? styles.agentMessageQuestion
                        : item.type === "产出"
                          ? styles.agentMessageOutput
                          : item.type === "决策"
                            ? styles.agentMessageDecision
                            : "";
                    return (
                      <div
                        key={item.id}
                        className={`${styles.agentMessageItem} ${typeClass}`}
                      >
                        <div className={styles.agentMessageHeader}>
                          <div className={styles.agentMessageTypeWrapper}>
                            <span className={styles.agentMessageType}>
                              {item.type}
                            </span>
                            {item.type === "提问" && item.target && (
                              <span className={styles.agentMessageTarget}>
                                → @{item.target}
                              </span>
                            )}
                          </div>
                          <span className={styles.agentMessageTime}>
                            {item.time}
                          </span>
                        </div>
                        <div className={styles.agentMessageContent}>
                          {item.content}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default Agent;
