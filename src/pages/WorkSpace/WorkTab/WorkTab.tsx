import { useMemo, useRef, useEffect } from "react";
import ProjectFlowChart from "@/components/ProjectMonitoring/ProjectFlowChart";
import styles from "./WorkTab.module.css";
import type { WorkSpaceData, WorkAgentStatusType } from "../useWorkSpaceData";

const STATUS_BAR_COLOR: Record<WorkAgentStatusType, string> = {
  waiting: "#9E762F",
  working: "#2973A3",
  done: "#63BB37",
  error: "#E15858",
};

const STATUS_CLASS: Record<WorkAgentStatusType, keyof typeof styles> = {
  waiting: "statusWaiting" as keyof typeof styles,
  working: "statusWorking" as keyof typeof styles,
  done: "statusDone" as keyof typeof styles,
  error: "statusError" as keyof typeof styles,
};

interface WorkTabProps {
  data: WorkSpaceData;
}

const WorkTab = ({ data }: WorkTabProps) => {
  const ganttRef = useRef<HTMLDivElement>(null);
  const taskRef = useRef<HTMLDivElement>(null);
  const { ganttTasks, loading } = data;

  useEffect(() => {
    const manager = document.querySelector(".workspace-manager");
    const agent = document.querySelector(".workspace-agent");
    const ganttEl = ganttRef.current;
    const taskEl = taskRef.current;
    if (!manager || !agent || !ganttEl || !taskEl) return;

    // 同步设置一次高度，避免子组件在 ResizeObserver 异步回调前拿到 0 尺寸
    const managerH = manager.getBoundingClientRect().height;
    const agentH = agent.getBoundingClientRect().height;
    ganttEl.style.height = `${managerH}px`;
    taskEl.style.height = `${agentH}px`;

    const ro = new ResizeObserver(() => {
      const mH = manager.getBoundingClientRect().height;
      const aH = agent.getBoundingClientRect().height;
      ganttEl.style.height = `${mH}px`;
      taskEl.style.height = `${aH}px`;
    });

    ro.observe(manager);
    ro.observe(agent);
    return () => ro.disconnect();
  }, []);

  // Compute the visible window from the data itself so the axis stays
  // honest even if the round starts at 09:00 or 23:30. Falls back to a
  // 12:00–20:00 slot when there's nothing to plot.
  const { axisStart, axisEnd, timeSlots } = useMemo(() => {
    if (ganttTasks.length === 0) {
      return { axisStart: 12, axisEnd: 20, timeSlots: ["12:00", "14:00", "16:00", "18:00"] };
    }
    const starts = ganttTasks.map((t) => t.startHour);
    const ends = ganttTasks.map((t) => t.startHour + t.duration);
    const lo = Math.max(0, Math.floor(Math.min(...starts)));
    const hi = Math.min(24, Math.ceil(Math.max(...ends)));
    const span = Math.max(2, hi - lo);
    const step = span / 4;
    const slots = Array.from({ length: 4 }, (_, i) => {
      const h = lo + Math.round(step * i);
      return `${String(h).padStart(2, "0")}:00`;
    });
    return { axisStart: lo, axisEnd: hi, timeSlots: slots };
  }, [ganttTasks]);

  const axisSpan = Math.max(0.5, axisEnd - axisStart);

  return (
    <div className={styles.workTabContainer}>
      {/* 甘特图 */}
      <div className={styles.gantt} ref={ganttRef}>
        <div className={styles.moduleTitle}>
          <span className={styles.titleLine} />
          <span>时间线</span>
        </div>
        {/* Header */}
        <div className={styles.ganttHeader}>
          <span>负责人</span>
          <span>任务</span>
          <span>状态</span>
          {timeSlots.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <div className={styles.ganttDivider} />
        {/* Body */}
        <div className={styles.ganttBody}>
          {ganttTasks.length === 0 ? (
            <div style={{ padding: 24, color: "#8a9a9a" }}>
              {loading ? "正在加载任务…" : "本轮还没有任务"}
            </div>
          ) : (
            ganttTasks.map((task, idx) => {
              const leftPct = ((task.startHour - axisStart) / axisSpan) * 100;
              const widthPct = (task.duration / axisSpan) * 100;
              return (
                <div key={idx} className={styles.ganttRow}>
                  <span className={styles.rowOwner}>{task.ownerName}</span>
                  <span className={styles.rowTask}>{task.name}</span>
                  <span
                    className={`${styles.rowStatus} ${styles[STATUS_CLASS[task.status]] ?? ""}`}
                  >
                    {task.statusLabel}
                  </span>
                  <div className={styles.ganttRowTimeline}>
                    <div
                      className={styles.timeBar}
                      style={{
                        left: `${Math.max(0, leftPct)}%`,
                        width: `${Math.max(2, widthPct)}%`,
                        background: STATUS_BAR_COLOR[task.status],
                      }}
                    >
                      {task.name}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          {/* Current time line */}
          <div className={styles.currentTimeLine} />
        </div>
      </div>

      {/* 任务模块 */}
      <div className={styles.taskModule} ref={taskRef}>
        <div className={styles.moduleTitle}>
          <span className={styles.titleLine} />
          <span>任务图</span>
        </div>
        <ProjectFlowChart hideBg />
      </div>
    </div>
  );
};

export default WorkTab;
