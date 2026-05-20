import { useState } from "react";
import { Button } from "antd";
import ProjectFlowChart from "@/components/ProjectMonitoring/ProjectFlowChart";
import styles from "./WorkTab.module.css";

const tabs = [
  { key: "gantt", label: "甘特图" },
  { key: "task", label: "任务" },
];

const timeSlots = ["12:00", "14:00", "16:00", "18:00"];

const ganttTasks = [
  {
    owner: "Agent-Alpha",
    name: "需求分析",
    status: "工作中",
    statusType: "working" as const,
    startHour: 12,
    duration: 2,
    barColor: "#3AC1B3",
  },
  {
    owner: "Agent-Beta",
    name: "接口设计",
    status: "等待中",
    statusType: "waiting" as const,
    startHour: 13,
    duration: 3,
    barColor: "#E85D8A",
  },
  {
    owner: "Agent-Gamma",
    name: "代码编写",
    status: "已完成",
    statusType: "done" as const,
    startHour: 14,
    duration: 2,
    barColor: "#F0B040",
  },
  {
    owner: "Agent-Alpha",
    name: "单元测试",
    status: "工作中",
    statusType: "working" as const,
    startHour: 15,
    duration: 1,
    barColor: "#3AC1B3",
  },
  {
    owner: "Agent-Beta",
    name: "集成测试",
    status: "报错",
    statusType: "error" as const,
    startHour: 12,
    duration: 4,
    barColor: "#E15858",
  },
  {
    owner: "Agent-Gamma",
    name: "文档编写",
    status: "等待中",
    statusType: "waiting" as const,
    startHour: 16,
    duration: 2,
    barColor: "#9E762F",
  },
  {
    owner: "Agent-Alpha",
    name: "部署上线",
    status: "已完成",
    statusType: "done" as const,
    startHour: 17,
    duration: 2,
    barColor: "#63BB37",
  },
  {
    owner: "Agent-Beta",
    name: "代码审查",
    status: "工作中",
    statusType: "working" as const,
    startHour: 12.5,
    duration: 1.5,
    barColor: "#2973A3",
  },
];

const WorkTab = () => {
  const [activeTab, setActiveTab] = useState("gantt");

  const getStatusClass = (type: string) => {
    if (type === "waiting") return styles.statusWaiting;
    if (type === "working") return styles.statusWorking;
    if (type === "done") return styles.statusDone;
    return styles.statusError;
  };

  const getStatusColor = (type: string) => {
    if (type === "waiting") return "#9E762F";
    if (type === "working") return "#2973A3";
    if (type === "done") return "#63BB37";
    return "#E15858";
  };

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
            {ganttTasks.map((task, idx) => (
              <div key={idx} className={styles.ganttRow}>
                <span className={styles.rowOwner}>{task.owner}</span>
                <span className={styles.rowTask}>{task.name}</span>
                <span
                  className={`${styles.rowStatus} ${getStatusClass(
                    task.statusType,
                  )}`}
                >
                  {task.status}
                </span>
                <div className={styles.ganttRowTimeline}>
                  <div
                    className={`${styles.timeBar} ${styles[`timeBar${task.statusType.charAt(0).toUpperCase() + task.statusType.slice(1)}`]}`}
                    style={{
                      left: `${((task.startHour - 12) / 8) * 100}%`,
                      width: `${(task.duration / 8) * 100}%`,
                      background: getStatusColor(task.statusType),
                    }}
                  >
                    {task.name}
                    {task.duration}h
                  </div>
                </div>
              </div>
            ))}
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
