import React from "react";
import styles from "./ActUX.module.css";
import type { Screenshot, ToolCall } from "../types";

interface Props {
  uxStream: string;
  uxScreenshots: Screenshot[];
  currentTool: ToolCall | null;
}

const MOCK_THINKING =
  "正在检查登录页面的表单验证逻辑，确认输入框的必填项提示和错误状态样式...";

const MOCK_TRACES = [
  { tool: "click", desc: "点击登录按钮" },
  { tool: "fill", desc: "输入用户名 admin" },
  { tool: "fill", desc: "输入密码 ••••••" },
  { tool: "screenshot", desc: "截取当前页面" },
];

const MOCK_SCREENSHOT =
  "https://via.placeholder.com/800x600/121e1e/3ac1b3?text=Screenshot";

export const ActUX: React.FC<Props> = ({
  uxStream,
  uxScreenshots,
  currentTool,
}) => {
  const screenshots =
    uxScreenshots.length > 0 ? uxScreenshots : [{ url: MOCK_SCREENSHOT, ts: 0 }];
  const active = screenshots[screenshots.length - 1];
  const traces = currentTool
    ? [{ tool: currentTool.toolName, desc: currentTool.desc }]
    : MOCK_TRACES;

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.actBadge}>ACT3</span>
        <span className={styles.actTitle}>UX真人秀</span>
      </div>
      <div className={styles.grid}>
        <div className={`${styles.panel} ${styles.left}`}>
          <div className={styles.screenshotBox}>
            {active ? (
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
            <div className={styles.thinkTitle}>
              🤖 UX 验证 Agent 正在思考...
            </div>
            <div className={styles.thinkContent}>
              {uxStream || MOCK_THINKING}
            </div>
          </div>
          <div className={`${styles.panel} ${styles.tracePanel}`}>
            <div className={styles.traceTitle}>📊 操作轨迹</div>
            <div className={styles.traceList}>
              {traces.map((t, i) => (
                <div key={i} className={styles.traceItem}>
                  {String.fromCharCode(0x2460 + i)} {t.tool} → {t.desc}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
