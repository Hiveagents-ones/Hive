import { useState } from "react";
import { List, Typography, Tabs, Button, Empty, Spin } from "antd";
import {
  CheckOutlined,
  DeleteOutlined,
  BellOutlined,
  SoundOutlined,
  ThunderboltOutlined,
  DollarOutlined,
  InfoCircleOutlined,
} from "@ant-design/icons";
import { useNavigate } from "react-router-dom";
import type { Notification } from "@/api/notification";
import dayjs from "dayjs";
import relativeTime from "dayjs/plugin/relativeTime";
import "dayjs/locale/zh-cn";
import "./NotificationPanel.css";

dayjs.extend(relativeTime);
dayjs.locale("zh-cn");

const { Text } = Typography;

const typeIcons: Record<string, React.ReactNode> = {
  system: <InfoCircleOutlined style={{ color: "var(--color-brand-primary)" }} />,
  execution: <ThunderboltOutlined style={{ color: "#faad14" }} />,
  payment: <DollarOutlined style={{ color: "#52c41a" }} />,
  announcement: <SoundOutlined style={{ color: "#1677ff" }} />,
};

interface NotificationPanelProps {
  notifications: Notification[];
  unreadCount: number;
  loading: boolean;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onDelete: (id: string) => void;
  onClose?: () => void;
}

export function NotificationPanel({
  notifications,
  unreadCount,
  loading,
  onMarkAsRead,
  onMarkAllAsRead,
  onDelete,
  onClose,
}: NotificationPanelProps) {
  const navigate = useNavigate();
  const [tab, setTab] = useState<"all" | "unread">("all");

  const filtered =
    tab === "unread"
      ? notifications.filter((n) => !n.isRead)
      : notifications;

  const handleClick = (notif: Notification) => {
    if (!notif.isRead) {
      onMarkAsRead(notif.id);
    }
    if (notif.link) {
      navigate(notif.link);
      onClose?.();
    }
  };

  return (
    <div className="notification-panel">
      <div className="notification-panel-header">
        <Text strong style={{ fontSize: 16 }}>
          <BellOutlined style={{ marginRight: 6 }} />
          通知
        </Text>
        {unreadCount > 0 && (
          <Button
            type="link"
            size="small"
            icon={<CheckOutlined />}
            onClick={onMarkAllAsRead}
          >
            全部已读
          </Button>
        )}
      </div>

      <Tabs
        activeKey={tab}
        onChange={(key) => setTab(key as "all" | "unread")}
        size="small"
        className="notification-panel-tabs"
        items={[
          { key: "all", label: "全部" },
          {
            key: "unread",
            label: `未读${unreadCount > 0 ? ` (${unreadCount})` : ""}`,
          },
        ]}
      />

      {loading ? (
        <div style={{ textAlign: "center", padding: "24px 0" }}>
          <Spin size="small" />
        </div>
      ) : filtered.length === 0 ? (
        <Empty
          image={Empty.PRESENTED_IMAGE_SIMPLE}
          description={tab === "unread" ? "没有未读通知" : "暂无通知"}
          style={{ padding: "24px 0" }}
        />
      ) : (
        <List
          className="notification-panel-list"
          dataSource={filtered}
          renderItem={(item) => (
            <List.Item
              className={`notification-item ${!item.isRead ? "notification-item--unread" : ""}`}
              onClick={() => handleClick(item)}
              actions={[
                <Button
                  key="delete"
                  type="text"
                  size="small"
                  icon={<DeleteOutlined />}
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete(item.id);
                  }}
                />,
              ]}
            >
              <List.Item.Meta
                avatar={
                  <div className="notification-icon">
                    {typeIcons[item.notificationType] || typeIcons.system}
                  </div>
                }
                title={
                  <div className="notification-title-row">
                    <Text
                      strong={!item.isRead}
                      ellipsis
                      style={{ flex: 1 }}
                    >
                      {item.title}
                    </Text>
                    {!item.isRead && <span className="notification-dot" />}
                  </div>
                }
                description={
                  <div>
                    {item.content && (
                      <Text
                        type="secondary"
                        ellipsis={{ rows: 2 } as never}
                        className="notification-content"
                      >
                        {item.content}
                      </Text>
                    )}
                    <Text type="secondary" className="notification-time">
                      {dayjs(item.createdAt).fromNow()}
                    </Text>
                  </div>
                }
              />
            </List.Item>
          )}
        />
      )}
    </div>
  );
}

export default NotificationPanel;
