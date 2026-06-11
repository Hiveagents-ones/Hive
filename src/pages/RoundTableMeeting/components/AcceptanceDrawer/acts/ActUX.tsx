import React from "react";
import styles from "./ActUX.module.css";
import type { Screenshot, ToolCall } from "../types";
import { MarkdownText } from "@/components/MarkdownText/MarkdownText";

interface Props {
  uxStream: string;
  uxScreenshots: Screenshot[];
  currentTool: ToolCall | null;
  onComplete?: () => void;
}

// All data is real, streamed from the backend acceptance UX phase
// (uxStream = agent thinking deltas, uxScreenshots = screenshot_captured,
// currentTool = tool_called). No mock fallback: empty screenshot list →
// placeholder, no current tool → empty trace list, no stream → neutral
// "thinking" placeholder. The phase-driven displayAct (acceptance_scoring)
// carries the drawer to Act 4, so an empty Act 3 never silently skips.
export const ActUX: React.FC<Props> = ({
  uxStream,
  uxScreenshots,
  currentTool,
}) => {
  const active = uxScreenshots[uxScreenshots.length - 1];
  const traces = currentTool
    ? [{ tool: currentTool.toolName, desc: currentTool.desc }]
    : [];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.actBadge}>ACT3</span>
        <span className={styles.actTitle}>UX真人秀</span>
      </div>
      <div className={styles.grid}>
        <div className={`${styles.panel} ${styles.left}`}>
          <div className={styles.screenshotBox}>
            {active && active.url ? (
              <img
                src={active.url}
                alt="screenshot"
                className={styles.screenshotImg}
              />
            ) : (
              <div className={styles.screenshotPlaceholder}>等待截图...</div>
            )}
          </div>
          <div className={styles.infoCard}>
            <div className={styles.icon}>🔧</div>
            <div className={styles.infoText}>
              <div className={styles.infoTitle}>UX 验证</div>
              <div className={styles.infoDesc}>Playwright 自动化测试执行中</div>
            </div>
          </div>
        </div>

        <div className={styles.right}>
          <div className={`${styles.panel} ${styles.thinkPanel}`}>
            <div className={styles.thinkTitle}>🤖 UX 验证 Agent 正在思考...</div>
            <div className={styles.thinkContent}>
              {uxStream.trim() ? (
                <MarkdownText text={uxStream} />
              ) : (
                "等待 UX 验证 Agent 输出…"
              )}
            </div>
          </div>
          <div className={`${styles.panel} ${styles.tracePanel}`}>
            <div className={styles.traceTitle}>📊 操作轨迹</div>
            <div className={styles.traceList}>
              {traces.length > 0 ? (
                traces.map((t, i) => (
                  <div key={i} className={styles.traceItem}>
                    {String.fromCharCode(0x2460 + i)} {t.tool} → {t.desc}
                  </div>
                ))
              ) : (
                <div
                  className={styles.traceItem}
                  data-testid="trace-empty"
                  style={{ opacity: 0.6 }}
                >
                  暂无操作轨迹
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
