import React, { useState, useEffect, useRef } from "react";
import styles from "./TypewriterStream.module.css";
import { MarkdownText } from "@/components/MarkdownText/MarkdownText";

interface Props {
  text: string;
  placeholder?: string;
  animated?: boolean;
  /**
   * Render the accumulated text as markdown (GFM) instead of char-by-char raw
   * text. Used for acceptance streams (code review / API / UX / scoring) whose
   * content is markdown — char-typing + per-char re-parse is skipped; the
   * formatted text grows as SSE chunks arrive.
   */
  markdown?: boolean;
  onComplete?: () => void;
}

export const TypewriterStream: React.FC<Props> = ({
  text,
  placeholder,
  animated = true,
  markdown = false,
  onComplete,
}) => {
  const [displayed, setDisplayed] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onCompleteRef = useRef(onComplete);
  const displayedRef = useRef(displayed);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    displayedRef.current = displayed;
  }, [displayed]);

  useEffect(() => {
    // 清理旧 timer
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    // markdown 模式不走逐字打字机(避免每字符重新解析 md);直接渲染累积 text。
    if (markdown) return;

    if (!animated) {
      queueMicrotask(() => {
        setDisplayed(text);
        setIsTyping(false);
      });
      return;
    }

    if (!text) {
      queueMicrotask(() => {
        setDisplayed("");
        setIsTyping(false);
      });
      return;
    }

    const current = displayedRef.current;

    // 如果当前已经完整显示且与 text 相同，无需动画
    if (current === text) {
      queueMicrotask(() => setIsTyping(false));
      return;
    }

    // 判断是追加还是重启
    const isAppend = text.startsWith(current) && current.length > 0;
    const startIndex = isAppend ? current.length : 0;

    if (!isAppend) {
      queueMicrotask(() => setDisplayed(""));
    }
    queueMicrotask(() => setIsTyping(true));

    let i = startIndex;
    timerRef.current = setInterval(() => {
      i += 1;
      if (i >= text.length) {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setDisplayed(text);
        setIsTyping(false);
        onCompleteRef.current?.();
      } else {
        setDisplayed(text.slice(0, i));
      }
    }, 18);

    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [text, animated, markdown]);

  // Markdown 模式:直接渲染累积 text(空时占位)。
  if (markdown) {
    if (!text) {
      return (
        <div className={styles.box}>
          <span className={styles.placeholder}>{placeholder || "等待..."}</span>
          <span className={styles.cursor} data-testid="typewriter-cursor">
            ▍
          </span>
        </div>
      );
    }
    return (
      <div className={styles.box}>
        <MarkdownText text={text} />
      </div>
    );
  }

  const showCursor = isTyping || !displayed;

  if (!displayed) {
    return (
      <div className={styles.box}>
        <span className={styles.placeholder}>{placeholder || "等待..."}</span>
        {showCursor && (
          <span className={styles.cursor} data-testid="typewriter-cursor">
            ▍
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={styles.box}>
      {displayed}
      {showCursor && (
        <span className={styles.cursor} data-testid="typewriter-cursor">
          ▍
        </span>
      )}
    </div>
  );
};
