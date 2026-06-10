import React from "react";
import { Card, Typography, Empty, Tag } from "antd";
import {
  FileTextOutlined,
  DownloadOutlined,
  LinkOutlined,
  ProfileOutlined,
  EyeOutlined,
} from "@ant-design/icons";
import type {
  DeliveryManifest,
  DeliveryItemEntry,
  DeliveryItemType,
} from "@/api/execution";
import styles from "./DeliverableCards.module.css";

const { Title, Paragraph, Text } = Typography;

const TYPE_META: Record<
  DeliveryItemType,
  { icon: React.ReactNode; tag: string; color: string }
> = {
  preview: { icon: <EyeOutlined />, tag: "预览", color: "blue" },
  document: { icon: <FileTextOutlined />, tag: "文档", color: "geekblue" },
  download: { icon: <DownloadOutlined />, tag: "下载", color: "purple" },
  link: { icon: <LinkOutlined />, tag: "链接", color: "cyan" },
  summary: { icon: <ProfileOutlined />, tag: "摘要", color: "gold" },
};

interface DeliverableItemProps {
  item: DeliveryItemEntry;
}

const DeliverableItem: React.FC<DeliverableItemProps> = ({ item }) => {
  const meta = TYPE_META[item.type] ?? TYPE_META.document;

  if (item.type === "summary" && item.content) {
    return (
      <div className={styles.itemRow}>
        <Tag color={meta.color} icon={meta.icon}>
          {meta.tag}
        </Tag>
        <Paragraph
          className={styles.summaryText}
          style={{ whiteSpace: "pre-wrap", marginBottom: 0 }}
        >
          {item.content}
        </Paragraph>
      </div>
    );
  }

  if (item.url) {
    return (
      <div className={styles.itemRow}>
        <Tag color={meta.color} icon={meta.icon}>
          {meta.tag}
        </Tag>
        <a
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.itemLink}
        >
          {item.label || item.url}
        </a>
      </div>
    );
  }

  // Fallback for items without url or content
  return (
    <div className={styles.itemRow}>
      <Tag color={meta.color} icon={meta.icon}>
        {meta.tag}
      </Tag>
      <Text type="secondary">{item.label || "(无内容)"}</Text>
    </div>
  );
};

interface DeliverableCardsProps {
  manifest: DeliveryManifest | null;
  projectName?: string;
}

const DeliverableCards: React.FC<DeliverableCardsProps> = ({
  manifest,
  projectName,
}) => {
  if (!manifest || !manifest.deliverables || manifest.deliverables.length === 0) {
    return (
      <div className={styles.empty}>
        <Empty description="暂无交付内容" />
      </div>
    );
  }

  return (
    <div className={styles.container}>
      {projectName && (
        <Title level={4} className={styles.heading}>
          {projectName}
        </Title>
      )}
      {manifest.deliverables
        .slice()
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((d) => (
          <Card key={d.id} className={styles.card} bordered>
            <Title level={5} style={{ marginTop: 0 }}>
              {d.title}
            </Title>
            {d.description && (
              <Paragraph type="secondary" className={styles.description}>
                {d.description}
              </Paragraph>
            )}
            <div className={styles.items}>
              {(d.items || []).map((item, idx) => (
                <DeliverableItem key={idx} item={item} />
              ))}
            </div>
          </Card>
        ))}
    </div>
  );
};

export default DeliverableCards;
