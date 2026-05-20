import { useState, useEffect, useRef } from "react";
import { DoubleRightOutlined, LoadingOutlined } from "@ant-design/icons";
import styles from "./Loading.module.css";

const defaultSteps = [
  "[阶段 2] 类别识别：基于对话意图进行 7 大类自动归类...",
  "[阶段 3] 材料解析：文档转 knowledge，脚本提 tools，语料定 persona...",
  "[阶段 4] 草稿生成：填入 Schema (templates, hooks, halt, priority)...",
  "[阶段 5] 代码检查：静态分析、依赖校验、安全漏洞扫描...",
  "[阶段 6] 构建打包：压缩资源、生成 manifest、输出部署包...",
];

type LoadingProps = {
  title?: string;
  steps?: string[];
  channel?: string;
  token?: string;
  onComplete?: () => void;
};

// channel and token are reserved for Task 9 (Centrifugo subscription)
const Loading = ({ title, steps, onComplete }: LoadingProps) => {
  const loadingSteps = steps ?? defaultSteps;
  const loadingTitle = title ?? "正在初始化统一工作台...";
  const [visibleCount, setVisibleCount] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let index = 0;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const scheduleNext = () => {
      if (index < loadingSteps.length) {
        const timer = setTimeout(() => {
          setVisibleCount((prev) => prev + 1);
          index++;
          scheduleNext();
        }, 800);
        timers.push(timer);
      } else {
        const timer = setTimeout(() => {
          onComplete?.();
        }, 800);
        timers.push(timer);
      }
    };

    scheduleNext();

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [loadingSteps, onComplete]);

  useEffect(() => {
    if (listRef.current) {
      requestAnimationFrame(() => {
        listRef.current?.scrollTo({
          top: listRef.current.scrollHeight,
          behavior: "smooth",
        });
      });
    }
  }, [visibleCount]);

  return (
    <div className={styles.container}>
      <div className={styles.loader}>
        <LoadingOutlined className={styles.loadingIcon} />
        <div className={styles.loadingTitle}>{loadingTitle}</div>
        <div className={styles.loadingList} ref={listRef}>
          {loadingSteps.slice(0, visibleCount).map((text, index) => {
            const isCurrent = index === visibleCount - 1;
            const color = isCurrent ? "#05df72" : "#3ac1b3";
            return (
              <div key={index} className={styles.loadingItem}>
                <DoubleRightOutlined
                  className={styles.loadingItemIcon}
                  style={{ color }}
                />
                <span
                  className={styles.loadingItemText}
                  style={{ color }}
                >
                  {text}
                </span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default Loading;
