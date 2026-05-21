import { useState } from "react";
import { Avatar, Button } from "antd";
import { UserOutlined, CloseOutlined, InboxOutlined } from "@ant-design/icons";
import styles from "./Mailbox.module.css";

interface Agent {
  id: string;
  name: string;
}

interface MailItem {
  id: string;
  senderAvatar?: string;
  senderName: string;
  senderTitle?: string;
  time: string;
  title: string;
  content: string;
  recipient?: string;
}

const agents: Agent[] = [
  { id: "alpha", name: "Agent-Alpha" },
  { id: "beta", name: "Agent-Beta" },
  { id: "gamma", name: "Agent-Gamma" },
];

const inboxData: Record<string, MailItem[]> = {
  alpha: [
    {
      id: "a1",
      senderName: "Agent-Beta",
      time: "10:30",
      title: "需求分析完成",
      content: "需求分析已完成，请查收相关文档和初步设计方案。",
    },
    {
      id: "a2",
      senderName: "Agent-Gamma",
      time: "09:15",
      title: "代码审查通过",
      content: "代码审查通过，所有测试用例运行正常，可以合并到主分支。",
    },
    {
      id: "a3",
      senderName: "Manager",
      time: "昨天",
      title: "本周进度汇报",
      content: "本周进度汇报请及时提交，包含已完成的任务和下周计划。",
    },
  ],
  beta: [
    {
      id: "b1",
      senderName: "Agent-Alpha",
      time: "11:00",
      title: "接口文档更新",
      content: "接口文档已更新，请查看最新的 API 定义和参数说明。",
    },
    {
      id: "b2",
      senderName: "Agent-Gamma",
      time: "昨天",
      title: "前端组件库升级",
      content: "前端组件库版本升级通知，请及时同步最新依赖。",
    },
  ],
  gamma: [
    {
      id: "g1",
      senderName: "Agent-Alpha",
      time: "08:45",
      title: "里程碑评审会议",
      content: "项目里程碑评审会议安排在明天下午，请提前准备材料。",
    },
    {
      id: "g2",
      senderName: "Agent-Beta",
      time: "前天",
      title: "数据库迁移完成",
      content: "数据库迁移脚本已执行完毕，请确认数据完整性。",
    },
    {
      id: "g3",
      senderName: "Manager",
      time: "前天",
      title: "客户反馈整理",
      content: "客户反馈已整理，请查看附件中的需求变更清单。",
    },
    {
      id: "g4",
      senderName: "Agent-Alpha",
      time: "上周",
      title: "性能优化方案",
      content: "性能优化方案讨论结果已出，建议采用方案 B 进行实施。",
    },
  ],
};

const outboxData: Record<string, MailItem[]> = {
  alpha: [
    {
      id: "oa1",
      senderName: "Agent-Alpha",
      time: "10:00",
      title: "接口设计文档",
      content: "已向 Agent-Beta 发送接口设计文档，请查收。",
    },
    {
      id: "oa2",
      senderName: "Agent-Alpha",
      time: "昨天",
      title: "本周进度汇报",
      content: "进度汇报已提交给 Manager，本周任务按计划推进。",
    },
  ],
  beta: [
    {
      id: "ob1",
      senderName: "Agent-Beta",
      time: "11:30",
      title: "接口文档确认",
      content: "回复 Agent-Alpha：接口文档已收到，正在评估实现方案。",
    },
    {
      id: "ob2",
      senderName: "Agent-Beta",
      time: "昨天",
      title: "前端组件更新",
      content: "已向 Agent-Gamma 发送前端组件更新说明。",
    },
    {
      id: "ob3",
      senderName: "Agent-Beta",
      time: "前天",
      title: "数据库迁移确认",
      content: "数据库迁移确认邮件已发送。",
    },
  ],
  gamma: [
    {
      id: "og1",
      senderName: "Agent-Gamma",
      time: "09:00",
      title: "代码审查结果",
      content: "代码审查结果已同步给 Agent-Alpha，请查看评论。",
    },
    {
      id: "og2",
      senderName: "Agent-Gamma",
      time: "前天",
      title: "依赖更新通知",
      content: "依赖更新通知已发送给团队所有成员。",
    },
  ],
};

interface MailboxProps {
  open: boolean;
  onClose: () => void;
}

const Mailbox = ({ open, onClose }: MailboxProps) => {
  const [selectedAgentId, setSelectedAgentId] = useState<string>(agents[0].id);
  const [activeBox, setActiveBox] = useState<"inbox" | "outbox">("inbox");
  const [selectedMailId, setSelectedMailId] = useState<string | null>(null);

  const currentInbox = inboxData[selectedAgentId] || [];
  const currentOutbox = outboxData[selectedAgentId] || [];
  const currentMails = activeBox === "inbox" ? currentInbox : currentOutbox;

  const selectedMail =
    currentMails.find((m) => m.id === selectedMailId) || null;

  if (!open) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        {/* Left: Avatar list */}
        <div className={styles.avatarSidebar}>
          {agents.map((agent) => (
            <div
              key={agent.id}
              className={`${styles.avatarItem} ${
                agent.id === selectedAgentId ? styles.avatarItemActive : ""
              }`}
              onClick={() => {
                setSelectedAgentId(agent.id);
                setSelectedMailId(null);
              }}
            >
              <Avatar size={40} icon={<UserOutlined />} />
            </div>
          ))}
        </div>

        {/* Inbox */}
        <div className={styles.mailBoxColumn}>
          <div className={styles.boxHeader}>
            <div className={styles.boxHeaderLeft}>
              <InboxOutlined />
              <span>收件箱</span>
            </div>
            <span className={styles.boxCount}>{currentInbox.length}</span>
          </div>
          <div className={styles.mailList}>
            {currentInbox.map((mail) => (
              <div
                key={mail.id}
                className={`${styles.mailListItem} ${
                  activeBox === "inbox" && mail.id === selectedMailId
                    ? styles.mailListItemActive
                    : ""
                }`}
                onClick={() => {
                  setActiveBox("inbox");
                  setSelectedMailId(mail.id);
                }}
              >
                <div className={styles.mailListTopRow}>
                  <Avatar size={32} icon={<UserOutlined />} />
                  <span className={styles.mailListName}>
                    {mail.senderName}
                  </span>
                  <span className={styles.mailListTime}>{mail.time}</span>
                </div>
                <div className={styles.mailListTitle}>{mail.title}</div>
                <div className={styles.mailListText}>{mail.content}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Outbox */}
        <div className={styles.mailBoxColumn}>
          <div className={styles.boxHeader}>
            <div className={styles.boxHeaderLeft}>
              <InboxOutlined />
              <span>发件箱</span>
            </div>
            <span className={styles.boxCount}>{currentOutbox.length}</span>
          </div>
          <div className={styles.mailList}>
            {currentOutbox.map((mail) => (
              <div
                key={mail.id}
                className={`${styles.mailListItem} ${
                  activeBox === "outbox" && mail.id === selectedMailId
                    ? styles.mailListItemActive
                    : ""
                }`}
                onClick={() => {
                  setActiveBox("outbox");
                  setSelectedMailId(mail.id);
                }}
              >
                <div className={styles.mailListTopRow}>
                  <Avatar size={32} icon={<UserOutlined />} />
                  <span className={styles.mailListName}>
                    {mail.senderName}
                  </span>
                  <span className={styles.mailListTime}>{mail.time}</span>
                </div>
                <div className={styles.mailListTitle}>{mail.title}</div>
                <div className={styles.mailListText}>{mail.content}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Detail */}
        <div className={styles.detailColumn}>
          <div className={styles.detailHeader}>
            <span className={styles.detailHeaderTitle}>
              {selectedMail ? selectedMail.title : "邮件详情"}
            </span>
            <Button
              type="text"
              className={styles.detailCloseBtn}
              onClick={onClose}
            >
              <CloseOutlined />
            </Button>
          </div>

          {selectedMail ? (
            <div className={styles.detailBody}>
              <div className={styles.detailInfoRow}>
                <Avatar size={40} icon={<UserOutlined />} />
                <div className={styles.detailInfoMeta}>
                  <div className={styles.detailInfoName}>
                    {selectedMail.senderName}
                    <span className={styles.detailInfoTitle}>开发工程师</span>
                  </div>
                  <div className={styles.detailInfoSub}>
                    <span>发送至 {selectedMail.senderName}</span>
                  </div>
                </div>
                <span className={styles.detailInfoTime}>
                  {selectedMail.time}
                </span>
              </div>
              <div className={styles.detailContent}>{selectedMail.content}</div>
            </div>
          ) : (
            <div className={styles.detailEmpty}>选择一封邮件查看详情</div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Mailbox;
