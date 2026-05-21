import { useEffect, useState, useRef } from "react";
import { DoubleRightOutlined, LoadingOutlined } from "@ant-design/icons";
import styles from "./Loading.module.css";
import { getRealtimeClient, subscribeToChannel } from "@/api/realtime";

const defaultSteps = [
  "[阶段 2] 类别识别：基于对话意图进行 7 大类自动归类...",
  "[阶段 3] 材料解析：文档转 knowledge，脚本提 tools，语料定 persona...",
  "[阶段 4] 草稿生成：填入 Schema (templates, hooks, halt, priority)...",
  "[阶段 5] 代码检查：静态分析、依赖校验、安全漏洞扫描...",
  "[阶段 6] 构建打包：压缩资源、生成 manifest、输出部署包...",
];

/** Ordered stage names published by unified_skill_pipeline. */
const STAGE_ORDER = [
  "drafting_evals",
  "running_with_skill",
  "running_baseline",
  "grading",
  "aggregating",
  "rendering_viewer",
  "uploading",
  "done",
];

const STAGE_LABEL: Record<string, string> = {
  drafting_evals: "起草评估测试",
  running_with_skill: "运行 with-skill",
  running_baseline: "运行 baseline",
  grading: "评分中",
  aggregating: "聚合结果",
  rendering_viewer: "生成报告页",
  uploading: "上传产物",
  done: "完成",
};

type LoadingProps = {
  title?: string;
  steps?: string[];
  /** Centrifugo channel (e.g. "wizard-preview:<session_id>"). When provided,
   *  real progress events replace the setTimeout fallback. */
  channel?: string;
  /** Reserved for future per-channel auth; currently unused since the
   *  Centrifugo client authenticates at connection level via JWT. */
  token?: string;
  onComplete?: () => void;
};

const Loading = ({ title, steps, channel, onComplete }: LoadingProps) => {
  // ── Centrifugo mode state ────────────────────────────────────────────────
  const [stage, setStage] = useState<string>(STAGE_ORDER[0]);
  const [percent, setPercent] = useState(0);

  // ── Fallback (no channel) mode state ────────────────────────────────────
  const loadingSteps = steps ?? defaultSteps;
  const loadingTitle = title ?? "正在初始化统一工作台...";
  const [visibleCount, setVisibleCount] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);

  // ── Effect: Centrifugo subscription OR setTimeout fallback ──────────────
  useEffect(() => {
    if (!channel) {
      // Fallback: no channel → simulate steps with setTimeout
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
      return () => timers.forEach(clearTimeout);
    }

    // Centrifugo mode: subscribe to the preview channel
    let cleanup: (() => void) | undefined;
    (async () => {
      try {
        const client = await getRealtimeClient();
        const sub = subscribeToChannel(
          client,
          channel,
          (data: Record<string, unknown>) => {
            // Backend publishes { stage: "running_with_skill", ... } or
            // { type: "running_with_skill", ... } — handle both forms.
            const stageName =
              (data.stage as string | undefined) ||
              (data.type as string | undefined);
            if (typeof stageName === "string") {
              const idx = STAGE_ORDER.indexOf(stageName);
              if (idx >= 0) {
                setStage(stageName);
                setPercent(
                  Math.round(((idx + 1) / STAGE_ORDER.length) * 100),
                );
              }
              if (stageName === "done") {
                setTimeout(() => onComplete?.(), 300);
              }
            }
          },
        );
        cleanup = sub.cleanup;
      } catch (err) {
        console.error("[Loading] Centrifugo subscribe failed, falling back:", err);
        // Fallback on connection error
        const t = setTimeout(() => onComplete?.(), 800);
        cleanup = () => clearTimeout(t);
      }
    })();

    return () => cleanup?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [channel]);

  // ── Effect: scroll fallback list ─────────────────────────────────────────
  useEffect(() => {
    if (!channel && listRef.current) {
      requestAnimationFrame(() => {
        listRef.current?.scrollTo({
          top: listRef.current.scrollHeight,
          behavior: "smooth",
        });
      });
    }
  }, [channel, visibleCount]);

  // ── Render: Centrifugo mode (progress bar) ───────────────────────────────
  if (channel) {
    return (
      <div className={styles.container}>
        <div className={styles.loader}>
          <LoadingOutlined className={styles.loadingIcon} />
          <div className={styles.loadingTitle}>{loadingTitle}</div>
          <div className={styles.loadingBar}>
            <div
              className={styles.loadingBarFill}
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className={styles.loadingStage}>
            {STAGE_LABEL[stage] || stage}
          </div>
        </div>
      </div>
    );
  }

  // ── Render: fallback mode (step list) ────────────────────────────────────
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
                <span className={styles.loadingItemText} style={{ color }}>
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
