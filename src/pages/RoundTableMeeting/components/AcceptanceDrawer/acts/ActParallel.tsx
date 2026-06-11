import React, { useState, useEffect, useRef, useCallback } from "react";
import { TypewriterStream } from "../shared/TypewriterStream";
import styles from "./ActParallel.module.css";

interface Props {
  codeStream: string;
  apiStream: string;
  onComplete?: () => void;
}

function formatSize(text: string): string {
  const bytes = new TextEncoder().encode(text).length;
  if (bytes === 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  return `${(bytes / 1024).toFixed(1)} KB`;
}

// Real acceptance streams only (acceptance_code / acceptance_api phases via
// useAcceptanceData). No mock fallback: until a stream arrives the
// TypewriterStream shows its placeholder and never fires onComplete, so the
// phase-driven displayAct carries the drawer forward instead of a fake demo.
export const ActParallel: React.FC<Props> = ({
  codeStream,
  apiStream,
  onComplete,
}) => {
  const codeText = codeStream;
  const apiText = apiStream;

  const codeDoneRef = useRef(false);
  const apiDoneRef = useRef(false);
  const [bothDone, setBothDone] = useState(false);

  const handleCodeDone = useCallback(() => {
    if (!codeDoneRef.current) {
      codeDoneRef.current = true;
      if (apiDoneRef.current) setBothDone(true);
    }
  }, []);

  const handleApiDone = useCallback(() => {
    if (!apiDoneRef.current) {
      apiDoneRef.current = true;
      if (codeDoneRef.current) setBothDone(true);
    }
  }, []);

  useEffect(() => {
    if (bothDone) {
      const timer = setTimeout(() => {
        onComplete?.();
      }, 500);
      return () => clearTimeout(timer);
    }
  }, [bothDone, onComplete]);

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.actBadge}>ACT2</span>
        <span className={styles.actTitle}>双线作战 · Code &amp; API</span>
      </div>
      <div className={styles.grid}>
        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <div className={styles.panelHeaderLeft}>
              <div className={`${styles.iconBox} ${styles.iconCode}`}>{"{}"}</div>
              <span className={styles.panelTitle}>代码审查</span>
            </div>
          </div>
          <div className={styles.panelBody}>
            <TypewriterStream
              key="code"
              text={codeText}
              placeholder="等待代码审查启动..."
              markdown
              onComplete={handleCodeDone}
            />
          </div>
        </div>

        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <div className={styles.panelHeaderLeft}>
              <div className={`${styles.iconBox} ${styles.iconApi}`}>⚡</div>
              <span className={styles.panelTitle}>API测试</span>
            </div>
            <span className={styles.sizeTag}>{formatSize(apiText)}</span>
          </div>
          <div className={styles.panelBody}>
            <TypewriterStream
              key="api"
              text={apiText}
              placeholder="等待 API 测试启动..."
              markdown
              onComplete={handleApiDone}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
