import { useState, useCallback } from "react";
import { FullscreenOutlined, FullscreenExitOutlined } from "@ant-design/icons";
import { TeamFormTree } from "@/components/TeamFormTree/TeamFormTree";
import styles from "./TeamTab.module.css";

export default function TeamTab() {
  const [isExpanded, setIsExpanded] = useState(false);
  const toggle = useCallback(() => setIsExpanded((v) => !v), []);

  return (
    <div
      className={
        isExpanded ? styles.teamContainerExpanded : styles.teamContainer
      }
    >
      <button className={styles.expandBtn} onClick={toggle}>
        {isExpanded ? <FullscreenExitOutlined /> : <FullscreenOutlined />}
      </button>
      <div className={styles.teamContent}>
        <TeamFormTree hideBottomToolbar />
      </div>
    </div>
  );
}
