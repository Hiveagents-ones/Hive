import { useMemo, useState } from "react";
import { Button } from "antd";
import ProjectFlowChart from "@/components/ProjectMonitoring/ProjectFlowChart";
import styles from "./WorkTab.module.css";
import type { WorkSpaceData, WorkAgentStatusType } from "../useWorkSpaceData";

const tabs = [
  { key: "gantt", label: "甘特图" },
  { key: "task", label: "任务" },
];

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
  const [activeTab, setActiveTab] = useState("gantt");
  const { ganttTasks, loading } = data;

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
      <div className={styles.switch}>
        {tabs.map((tab) => (
          <Button
            key={tab.key}
            type="text"
            className={`${styles.switchItem} ${
              activeTab === tab.key ? styles.switchItemActive : ""
            }`}
            onClick={() => setActiveTab(tab.key)}
          >
            {tab.label}
          </Button>
        ))}
      </div>

      {activeTab === "gantt" && (
        <div className={styles.gantt}>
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
              <div style={{ padding: 24, opacity: 0.6 }}>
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
      )}

      {activeTab === "task" && (
        <div className={styles.taskModule}>
          <ProjectFlowChart hideBg />
        </div>
      )}
    </div>
  );
};

export default WorkTab;
