import { useState } from "react";
import { FileOutlined, DownOutlined } from "@ant-design/icons";
import { useChatStreamStore } from "../../../store/chatStreamStore";
import styles from "./FilesTab.module.css";

const MOCK_FILES = [
  { name: "需求文档", format: "pdf", description: "产品需求说明" },
  { name: "设计稿", format: "fig", description: "UI 设计稿" },
  { name: "接口文档", format: "md", description: "API 接口定义" },
];

export default function FilesTab() {
  const deliverables = useChatStreamStore((s) => s.blueprint.deliverables);
  const items = deliverables.length > 0 ? deliverables : MOCK_FILES;
  const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

  const toggle = (i: number) => {
    console.log("toggle", i);
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  return (
    <ul className={styles.list}>
      {items.map((d, i) => {
        const isExpanded = expandedIds.has(i);
        return (
          <li key={i} className={styles.itemWrapper}>
            <div className={styles.item} onClick={() => toggle(i)}>
              <div className={styles.itemLeft}>
                <FileOutlined className={styles.itemIcon} />
                {d.name}
              </div>
              <DownOutlined
                className={
                  isExpanded
                    ? `${styles.itemArrow} ${styles.itemArrowExpanded}`
                    : styles.itemArrow
                }
              />
            </div>
            {isExpanded && (
              <div className={styles.itemDesc}>{d.description}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
