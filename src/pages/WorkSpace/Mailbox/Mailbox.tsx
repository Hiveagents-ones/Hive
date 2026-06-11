import { useState } from "react";
import { Avatar, Button } from "antd";
import { UserOutlined, CloseOutlined, InboxOutlined } from "@ant-design/icons";
import styles from "./Mailbox.module.css";
import type { WorkMailItem } from "../useWorkSpaceData";

interface MailboxAgent {
  id: string;
  name: string;
}

interface MailboxProps {
  open: boolean;
  onClose: () => void;
  agents: MailboxAgent[];
  inbox: Record<string, WorkMailItem[]>;
  outbox: Record<string, WorkMailItem[]>;
  initialAgentId?: string;
}

const Mailbox = ({
  open,
  onClose,
  agents,
  inbox,
  outbox,
  initialAgentId,
}: MailboxProps) => {
  const [selectedAgentId, setSelectedAgentId] = useState<string>(
    initialAgentId || agents[0]?.id || "",
  );
  const [activeBox, setActiveBox] = useState<"inbox" | "outbox">("inbox");
  const [selectedMailId, setSelectedMailId] = useState<string | null>(null);
  // React-recommended "reset state when a prop changes" pattern: track
  // the prop's previous value and re-derive state during render. Avoids
  // an effect + cascading render.
  const [prevInitial, setPrevInitial] = useState<string>(initialAgentId || "");
  if ((initialAgentId || "") !== prevInitial) {
    setPrevInitial(initialAgentId || "");
    setSelectedAgentId(initialAgentId || agents[0]?.id || "");
    setSelectedMailId(null);
  }

  const currentInbox = inbox[selectedAgentId] || [];
  const currentOutbox = outbox[selectedAgentId] || [];
  const currentMails = activeBox === "inbox" ? currentInbox : currentOutbox;

  const selectedMail =
    currentMails.find((m) => m.id === selectedMailId) || null;

  if (!open) return null;

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.dialog} onClick={(e) => e.stopPropagation()}>
        {/* Left: Avatar list */}
        <div className={styles.avatarSidebar}>
          {agents.length === 0 ? (
            <div style={{ padding: 12, color: "#8a9a9a", fontSize: 12 }}>
              暂无 Agent
            </div>
          ) : (
            agents.map((agent) => (
              <div
                key={agent.id || agent.name}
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
            ))
          )}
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
            {currentInbox.length === 0 ? (
              <div style={{ padding: 12, color: "#8a9a9a", fontSize: 12 }}>
                收件箱为空
              </div>
            ) : (
              currentInbox.map((mail) => (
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
              ))
            )}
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
            {currentOutbox.length === 0 ? (
              <div style={{ padding: 12, color: "#8a9a9a", fontSize: 12 }}>
                发件箱为空
              </div>
            ) : (
              currentOutbox.map((mail) => (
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
              ))
            )}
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
