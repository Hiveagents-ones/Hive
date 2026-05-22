import { useEffect, useMemo, useRef, useState } from "react";
import { Button } from "antd";
import ProjectFlowChart from "@/components/ProjectMonitoring/ProjectFlowChart";
import type { TeamMember as ApiTeamMember } from "@/api";
import styles from "./WorkTab.module.css";
import type {
  WorkSpaceData,
  WorkAgentStatusType,
  WorkGanttTask,
} from "../useWorkSpaceData";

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

const STATUS_CLASS: Record<WorkAgentStatusType, string> = {
  waiting: styles.statusWaiting ?? "",
  working: styles.statusWorking ?? "",
  done: styles.statusDone ?? "",
  error: styles.statusError ?? "",
};

const MIN_PX_PER_MIN = 1;
const MAX_PX_PER_MIN = 60;
const DEFAULT_PX_PER_MIN = 6;
const ROW_HEIGHT = 28;
/** Padding before earliest start / after now, in minutes. */
const TIMELINE_PAD_MIN = 2;
/** Owner / task label sub-column widths. */
const OWNER_COL_WIDTH = 90;
const TASK_COL_WIDTH = 200;
const LABEL_COL_WIDTH = OWNER_COL_WIDTH + TASK_COL_WIDTH;
const NOW_TICK_INTERVAL_MS = 1000;

function formatClock(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;
}

function formatTick(ms: number): string {
  const d = new Date(ms);
  return `${String(d.getHours()).padStart(2, "0")}:${String(
    d.getMinutes(),
  ).padStart(2, "0")}`;
}

interface GanttCanvasProps {
  tasks: WorkGanttTask[];
  loading: boolean;
}

/** Choose ruler tick interval(min) based on px/min so labels never overlap. */
function pickTickInterval(pxPerMin: number): number {
  // Aim for ticks ≥ 60 px apart for readability.
  const minPxBetween = 60;
  const candidates = [1, 2, 5, 10, 15, 30, 60, 120];
  for (const c of candidates) {
    if (c * pxPerMin >= minPxBetween) return c;
  }
  return 120;
}

function GanttCanvas({ tasks, loading }: GanttCanvasProps) {
  const [pxPerMin, setPxPerMin] = useState<number>(DEFAULT_PX_PER_MIN);
  const [now, setNow] = useState<number>(() => Date.now());
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Tick to push the "now" indicator forward and grow working bars in
  // real time. 1s cadence keeps the bar visibly alive without flooding
  // re-renders.
  useEffect(() => {
    const h = setInterval(
      () => setNow(Date.now()),
      NOW_TICK_INTERVAL_MS,
    );
    return () => clearInterval(h);
  }, []);

  // Timeline window — anchored to data + now.
  const { tMin, tMax } = useMemo(() => {
    if (tasks.length === 0) {
      const t = now;
      return { tMin: t - 5 * 60_000, tMax: t + 5 * 60_000 };
    }
    const starts = tasks.map((t) => t.startedAtMs);
    const ends = tasks.map((t) => t.completedAtMs ?? now);
    const lo = Math.min(...starts) - TIMELINE_PAD_MIN * 60_000;
    const hi = Math.max(now, ...ends) + TIMELINE_PAD_MIN * 60_000;
    return { tMin: lo, tMax: hi };
  }, [tasks, now]);

  const totalMin = Math.max(1, (tMax - tMin) / 60_000);
  const canvasPx = Math.max(200, totalMin * pxPerMin);

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    // Ctrl/Shift + wheel could be reserved for browser zoom; we intercept
    // the plain wheel to scale time. Wheeling without modifier still
    // produces deltaY (vertical) — translate to scale factor.
    e.preventDefault();
    const dir = e.deltaY > 0 ? -1 : 1; // up = zoom in
    const factor = dir > 0 ? 1.1 : 1 / 1.1;
    setPxPerMin((p) => {
      const next = Math.min(MAX_PX_PER_MIN, Math.max(MIN_PX_PER_MIN, p * factor));
      return next;
    });
  };

  // Group consecutive same-owner tasks so the "负责人" column can
  // visually span an agent's block (rowspan-style). useWorkSpaceData
  // pre-sorts by owner so groups are always contiguous.
  const ownerGroups = useMemo(() => {
    const groups: { ownerName: string; startIdx: number; count: number }[] = [];
    for (let i = 0; i < tasks.length; i++) {
      const last = groups[groups.length - 1];
      if (last && last.ownerName === tasks[i].ownerName) {
        last.count += 1;
      } else {
        groups.push({ ownerName: tasks[i].ownerName, startIdx: i, count: 1 });
      }
    }
    return groups;
  }, [tasks]);

  const tickIntervalMin = pickTickInterval(pxPerMin);

  // Generate ruler tick positions.
  const ticks = useMemo(() => {
    const out: { ms: number; label: string; leftPx: number }[] = [];
    const intervalMs = tickIntervalMin * 60_000;
    // Round tMin up to next interval boundary so ticks align with clock.
    const firstTick = Math.ceil(tMin / intervalMs) * intervalMs;
    for (let t = firstTick; t <= tMax; t += intervalMs) {
      out.push({
        ms: t,
        label: formatTick(t),
        leftPx: ((t - tMin) / 60_000) * pxPerMin,
      });
    }
    return out;
  }, [tMin, tMax, tickIntervalMin, pxPerMin]);

  const nowLeftPx = ((now - tMin) / 60_000) * pxPerMin;

  if (tasks.length === 0) {
    return (
      <div className={styles.ganttEmpty}>
        {loading ? "正在加载任务…" : "暂无已开始的任务"}
      </div>
    );
  }

  return (
    <div className={styles.ganttWrapper}>
      {/* Left label column — fixed, doesn't scroll horizontally.
          Two sub-columns: owner (spans an agent's block) + task (one row). */}
      <div
        className={styles.ganttLabelCol}
        style={{ width: LABEL_COL_WIDTH }}
      >
        {/* Header row spanning both sub-cols. */}
        <div className={styles.ganttLabelHeaderRow} style={{ height: 24 }}>
          <div
            className={styles.ganttLabelHeader}
            style={{ width: OWNER_COL_WIDTH }}
          >
            负责人
          </div>
          <div
            className={styles.ganttLabelHeader}
            style={{ width: TASK_COL_WIDTH }}
          >
            任务
          </div>
        </div>

        {/* Body: owner & task columns are absolutely positioned so owner
            can span multiple task rows. */}
        <div
          className={styles.ganttLabelBody}
          style={{ height: tasks.length * ROW_HEIGHT }}
        >
          {ownerGroups.map((g) => (
            <div
              key={`o-${g.startIdx}`}
              className={styles.ganttOwnerCell}
              style={{
                top: g.startIdx * ROW_HEIGHT,
                width: OWNER_COL_WIDTH,
                height: g.count * ROW_HEIGHT,
              }}
              title={g.ownerName}
            >
              {g.ownerName}
            </div>
          ))}
          {tasks.map((t, idx) => (
            <div
              key={`t-${t.id}`}
              className={styles.ganttTaskCell}
              style={{
                top: idx * ROW_HEIGHT,
                left: OWNER_COL_WIDTH,
                width: TASK_COL_WIDTH,
                height: ROW_HEIGHT,
              }}
              title={`${t.name} · ${t.statusLabel}`}
            >
              {t.name}
            </div>
          ))}
        </div>
      </div>

      {/* Right scrollable canvas. */}
      <div
        ref={scrollRef}
        className={styles.ganttScroll}
        onWheel={handleWheel}
      >
        <div
          className={styles.ganttCanvas}
          style={{
            width: canvasPx,
            height: 24 + tasks.length * ROW_HEIGHT,
          }}
        >
          {/* Ruler */}
          <div className={styles.ganttRuler} style={{ height: 24 }}>
            {ticks.map((tk) => (
              <div
                key={tk.ms}
                className={styles.ganttTick}
                style={{ left: tk.leftPx }}
              >
                <div className={styles.ganttTickLine} />
                <div className={styles.ganttTickLabel}>{tk.label}</div>
              </div>
            ))}
          </div>

          {/* Task rows */}
          {tasks.map((t, idx) => {
            const endMs = t.completedAtMs ?? now;
            const left = ((t.startedAtMs - tMin) / 60_000) * pxPerMin;
            const width = Math.max(
              2,
              ((endMs - t.startedAtMs) / 60_000) * pxPerMin,
            );
            return (
              <div
                key={t.id}
                className={styles.ganttRow}
                style={{
                  top: 24 + idx * ROW_HEIGHT,
                  height: ROW_HEIGHT,
                }}
              >
                <div
                  className={styles.ganttBar}
                  style={{
                    left,
                    width,
                    background: STATUS_BAR_COLOR[t.status],
                  }}
                  title={`${t.name} · ${formatClock(t.startedAtMs)}${
                    t.completedAtMs
                      ? ` → ${formatClock(t.completedAtMs)}`
                      : ` → 进行中`
                  }`}
                >
                  <span className={styles.ganttBarLabel}>{t.statusLabel}</span>
                </div>
              </div>
            );
          })}

          {/* Now indicator — vertical line anchored to current time. */}
          <div
            className={styles.ganttNowLine}
            style={{
              left: nowLeftPx,
              height: 24 + tasks.length * ROW_HEIGHT,
            }}
          >
            <div className={styles.ganttNowLabel}>{formatClock(now)}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

interface WorkTabProps {
  data: WorkSpaceData;
}

const WorkTab = ({ data }: WorkTabProps) => {
  const [activeTab, setActiveTab] = useState("gantt");
  const { ganttTasks, loading } = data;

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
        <GanttCanvas tasks={ganttTasks} loading={loading} />
      )}

      {activeTab === "task" && (
        <div className={styles.taskModule}>
          <ProjectFlowChart
            hideBg
            tasksOnly
            roundId={data.roundId ?? undefined}
            topologyData={data.topologyData}
            teamMembers={
              // Runtime payload is the same DRF serializer that supplies
              // ApiTeamMember in Monitoring; useRoundTableData's local
              // interface is just narrower. Cast to satisfy the structural
              // typecheck without copying every field through.
              data.teamMembersRaw as unknown as ApiTeamMember[]
            }
          />
        </div>
      )}
    </div>
  );
};

// Re-export the unused status class map to silence "declared but not used"
// warnings — it ships alongside the component for future row-class theming.
void STATUS_CLASS;

export default WorkTab;
