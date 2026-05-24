import React, { useEffect, useState } from "react";
import styles from "./BigScreen.module.css";
import type { Screenshot, ToolCall } from "../types";

interface Props {
  screenshots: Screenshot[];
  currentTool: ToolCall | null;
}

export const BigScreen: React.FC<Props> = ({ screenshots, currentTool }) => {
  // Show most recent first. Rotate every 1.5s if >1.
  const ordered = [...screenshots].reverse();
  const [idx, setIdx] = useState(0);
  const [broken, setBroken] = useState(false);

  useEffect(() => {
    setIdx(0);
    setBroken(false);
  }, [ordered.length]);

  useEffect(() => {
    if (ordered.length <= 1) return;
    const t = setInterval(() => {
      setIdx((i) => (i + 1) % ordered.length);
      setBroken(false);
    }, 1500);
    return () => clearInterval(t);
  }, [ordered.length]);

  const active = ordered[idx];

  return (
    <div className={styles.frame}>
      <div className={styles.header}>
        <span>📍 {active ? "playwright" : "waiting"}</span>
        {active && <span className={styles.rec}>● REC</span>}
      </div>
      {active ? (
        broken ? (
          <div className={styles.broken}>🚫 截图加载失败</div>
        ) : (
          <img
            className={styles.img}
            src={active.url}
            alt="screenshot"
            onError={() => setBroken(true)}
          />
        )
      ) : (
        <div className={styles.placeholder}>🖥️ 等待截图...</div>
      )}
      {currentTool && (
        <div>
          <span className={styles.chip}>{currentTool.toolName}</span>
          <span className={styles.chipDesc}>→ {currentTool.desc}</span>
        </div>
      )}
    </div>
  );
};
