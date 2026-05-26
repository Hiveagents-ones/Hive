import { useState } from "react";
import styles from "./Delivery.module.css";

interface Report {
  id: number;
  round: number;
  title: string;
  content: string;
}

const reports: Report[] = [
  {
    id: 1,
    round: 1,
    title: "第一次会议报告",
    content:
      "本次会议围绕项目整体需求进行了充分讨论，各 Agent 就仓库结构、技术选型、目录划分、接口设计、端口分配及子任务拆分等六个议题发表了初步意见。 Manager 对各方观点进行了归纳，识别出若干共识点与待澄清分歧，为下一轮深入讨论奠定了基础。",
  },
  {
    id: 2,
    round: 2,
    title: "第二次会议报告",
    content:
      "本轮会议在首轮讨论基础上，针对识别出的冲突点进行了投票收敛。各 Agent 就架构方案、API 设计、技术栈及依赖关系达成了 4 项固化决策。随后各 Agent 根据共识结果拆分了各自的待办子任务，并提交了带依赖关系的执行计划，Manager 最后通过 DFS 检测并清除了潜在的循环依赖。",
  },
];

const toChinese = (n: number) =>
  ["零", "一", "二", "三", "四", "五", "六", "七", "八", "九", "十"][n] ??
  String(n);

const Delivery = () => {
  const [activeRound, setActiveRound] = useState<number>(reports[0].id);
  const activeReport = reports.find((r) => r.id === activeRound);

  return (
    <div className={styles.container}>
      <div className={styles.left} />
      <div className={styles.right}>
        <div className={styles.tabs}>
          {reports.map((r) => {
            const label = `第${toChinese(r.round)}次会议报告`;
            return (
              <div
                key={r.id}
                className={
                  activeRound === r.id ? styles.tabActive : styles.tab
                }
                onClick={() => setActiveRound(r.id)}
              >
                {label}
              </div>
            );
          })}
        </div>
        <div className={styles.reportBody}>
          {activeReport && (
            <>
              <div className={styles.reportTitle}>{activeReport.title}</div>
              <div className={styles.reportContent}>
                {activeReport.content}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Delivery;
