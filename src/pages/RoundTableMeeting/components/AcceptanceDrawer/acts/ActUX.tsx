import React, { useState, useEffect } from "react";
import styles from "./ActUX.module.css";
import type { Screenshot, ToolCall } from "../types";

interface Props {
  uxStream: string;
  uxScreenshots: Screenshot[];
  currentTool: ToolCall | null;
  onComplete?: () => void;
}

const MOCK_THINKING_LIST = [
  "正在检查登录页面的表单验证逻辑，确认输入框的必填项提示和错误状态样式...",
  "正在分析页面路由跳转逻辑，验证登录成功后的重定向行为...",
  "正在校验密码输入框的掩码处理和密码强度提示组件...",
  "正在比对设计稿与实现，检查按钮圆角、间距和字体大小...",
  "正在验证响应式布局，确认移动端下的表单排列和触控区域...",
  "正在评估加载状态与错误反馈，确保用户体验一致性...",
];

const MOCK_TRACES = [
  { tool: "click", desc: "点击登录按钮" },
  { tool: "fill", desc: "输入用户名 admin" },
  { tool: "fill", desc: "输入密码 ••••••" },
  { tool: "screenshot", desc: "截取当前页面" },
];

const MOCK_SCREENSHOT = "";

export const ActUX: React.FC<Props> = ({
  uxStream,
  uxScreenshots,
  currentTool,
  onComplete,
}) => {
  const screenshots =
    uxScreenshots.length > 0
      ? uxScreenshots
      : [{ url: MOCK_SCREENSHOT, ts: 0 }];
  const active = screenshots[screenshots.length - 1];
  const traces = currentTool
    ? [{ tool: currentTool.toolName, desc: currentTool.desc }]
    : MOCK_TRACES;

  const hasRealStream = uxStream.length > 0;
  const [thinkIndex, setThinkIndex] = useState(0);
  const [fadeIn, setFadeIn] = useState(true);

  useEffect(() => {
    if (hasRealStream) return;

    const interval = setInterval(() => {
      setFadeIn(false);
      setTimeout(() => {
        setThinkIndex((prev) => {
          const next = prev + 1;
          if (next >= MOCK_THINKING_LIST.length) {
            return prev;
          }
          return next;
        });
        setFadeIn(true);
      }, 300);
    }, 2500);

    return () => clearInterval(interval);
  }, [hasRealStream]);

  useEffect(() => {
    if (hasRealStream) return;
    if (thinkIndex >= MOCK_THINKING_LIST.length - 1) {
      const timer = setTimeout(() => {
        onComplete?.();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [thinkIndex, hasRealStream, onComplete]);

  const displayedThinking = hasRealStream
    ? uxStream
    : MOCK_THINKING_LIST[thinkIndex];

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
            <div
              className={`${styles.thinkContent} ${fadeIn ? styles.thinkFadeIn : styles.thinkFadeOut}`}
            >
              {displayedThinking}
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
