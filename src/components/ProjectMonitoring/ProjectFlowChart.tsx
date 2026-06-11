import React, {
  useEffect,
  useRef,
  useState,
  useCallback,
  useMemo,
} from "react";
import { Graph, Node } from "@antv/x6";
import { register } from "@antv/x6-react-shape";
import "@antv/x6-react-shape";
import {
  FullscreenExitOutlined,
  FullscreenOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { Spin, Avatar } from "antd";
import { Steps } from "antd";
import type {
  TopologyResponse,
  TopologyNode,
  ToolEvent,
  RoundCompletedEvent,
} from "@/api/execution";
import type { TeamMember } from "@/api";
import { getExecutionTopology } from "@/api/execution";
import "./ProjectFlowChart.css";

// ─── 默认管线骨架：无 topology 数据时显示完整项目生命周期 ─────────
const FIXED_STAGES: Array<{
  id: string;
  label: string;
  defaultNode: { id: string; label: string };
}> = [
  {
    id: "env",
    label: "环境初始化",
    defaultNode: { id: "_env-init", label: "环境初始化" },
  },
  {
    id: "plan",
    label: "需求规划",
    defaultNode: { id: "_plan-main", label: "需求分析与规划" },
  },
  {
    id: "exec",
    label: "任务执行",
    defaultNode: { id: "_exec-pending", label: "等待任务分配…" },
  },
  {
    id: "accept",
    label: "验收",
    defaultNode: { id: "_accept-main", label: "验收检查" },
  },
  {
    id: "deliver",
    label: "交付",
    defaultNode: { id: "_deliver-main", label: "合并与交付" },
  },
];

interface StageCellBodyAttr {
  fill: string;
  stroke: string;
}

// 2. 定义 label 配置的类型
interface StageCellLabelAttr {
  text: string;
  fill: string;
}

interface StageCell {
  attr: <K extends "body" | "label">(
    key: K,
    value: K extends "body" ? StageCellBodyAttr : StageCellLabelAttr,
  ) => void;
  // 可补充 stageCell 其他属性/方法（如需要）
  isNode: () => boolean;
  getPosition: () => { x: number; y: number };
  getSize: () => { width: number; height: number };
  getTargetCellId?: () => string;
}

/** 确保 topology 包含所有必经阶段，缺失的阶段补充占位节点。
 *  ``tasksOnly`` 模式下完全不补占位 — 仅渲染真实的 TaskBoard 数据，
 *  没有数据时返回空 pipeline。 */
function ensureCompleteTopology(
  data: TopologyResponse | null,
  tasksOnly = false,
): TopologyResponse {
  if (tasksOnly) {
    if (!data) {
      return {
        execution_round_id: "",
        round_number: 0,
        max_rounds: 3,
        status: "waiting",
        pipeline: [],
        edges: [],
        progress: { completed_nodes: 0, total_nodes: 0, percent: 0 },
      };
    }
    return data;
  }
  if (!data) {
    // 完全没有数据时，返回全骨架
    const pipeline = FIXED_STAGES.map((s) => ({
      id: s.id,
      label: s.label,
      nodes: [
        {
          id: s.defaultNode.id,
          label: s.defaultNode.label,
          status: "waiting" as TopologyNode["status"],
        },
      ],
    }));
    return {
      execution_round_id: "",
      round_number: 0,
      max_rounds: 3,
      status: "waiting",
      pipeline,
      edges: [],
      progress: { completed_nodes: 0, total_nodes: 5, percent: 0 },
    };
  }

  // 有数据时，补全缺失阶段
  const pipeline = [...data.pipeline];
  for (const fixed of FIXED_STAGES) {
    const existing = pipeline.find((s) => s.id === fixed.id);
    if (!existing) {
      const insertIdx = FIXED_STAGES.findIndex((f) => f.id === fixed.id);
      pipeline.splice(Math.min(insertIdx, pipeline.length), 0, {
        id: fixed.id,
        label: fixed.label,
        nodes: [
          {
            id: fixed.defaultNode.id,
            label: fixed.defaultNode.label,
            status: "waiting" as TopologyNode["status"],
          },
        ],
      });
    } else if (existing.nodes.length === 0) {
      existing.nodes.push({
        id: fixed.defaultNode.id,
        label: fixed.defaultNode.label,
        status: "waiting" as TopologyNode["status"],
      });
    }
  }

  return { ...data, pipeline };
}

// ─── Branch React Shape 节点组件 ────────────────────────────────────
const AgentCardNode: React.FC<{ node: Node }> = ({ node }) => {
  const data = node?.getData() || {};
  const { name, avatar, status } = data;
  const statusColor =
    status === "running" || status === "Working"
      ? "#1890ff"
      : status === "completed" || status === "Complete"
        ? "#52c41a"
        : status === "failed" || status === "Error"
          ? "#ff4d4f"
          : "#d9d9d9";
  const statusText =
    status === "running" || status === "Working"
      ? "工作中"
      : status === "completed" || status === "Complete"
        ? "已完成"
        : status === "failed" || status === "Error"
          ? "已失败"
          : "等待中";

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 10,
        padding: "10px 14px",
        background: "#fff",
        borderRadius: 8,
        border: `1px solid ${statusColor}`,
        boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
        cursor: "pointer",
        height: "100%",
        boxSizing: "border-box",
      }}
    >
      <Avatar
        size={40}
        src={avatar}
        icon={<UserOutlined />}
        style={{ flexShrink: 0 }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 13,
            fontWeight: 600,
            color: "#333",
            overflow: "hidden",
            textOverflow: "ellipsis",
            whiteSpace: "nowrap",
          }}
        >
          {name || "Agent"}
        </div>
        <div style={{ fontSize: 11, color: statusColor, marginTop: 2 }}>
          <span
            style={{
              display: "inline-block",
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: statusColor,
              marginRight: 4,
            }}
          />
          {statusText}
        </div>
      </div>
    </div>
  );
};

const ToolLogNode: React.FC<{ node: Node }> = ({ node }) => {
  const data = node?.getData() || {};
  const { items = [], stageLabel = "执行日志" } = data;
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [items.length]);

  return (
    <div
      style={{
        background: "#fff",
        borderRadius: 8,
        border: "1px solid #d9d9d9",
        boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        height: "100%",
        boxSizing: "border-box",
      }}
    >
      <div
        style={{
          padding: "8px 12px",
          borderBottom: "1px solid #f0f0f0",
          background: "#fafafa",
          fontSize: 12,
          fontWeight: 600,
          color: "#666",
          flexShrink: 0,
        }}
      >
        {stageLabel} - 执行日志
      </div>
      <div
        ref={scrollRef}
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "6px 12px",
          fontFamily: "monospace",
          fontSize: 11,
          maxHeight: 300,
        }}
      >
        {items.length === 0 ? (
          <div style={{ color: "#bbb", textAlign: "center", padding: 20 }}>
            等待执行日志...
          </div>
        ) : (
          items.map((item: ToolEvent, i: number) => {
            const time = item.timestamp
              ? new Date(item.timestamp).toLocaleTimeString()
              : "";
            return (
              <div
                key={i}
                style={{
                  padding: "3px 0",
                  borderBottom: "1px solid #f9f9f9",
                  color: "#555",
                  lineHeight: 1.5,
                }}
              >
                {time && <span style={{ color: "#999" }}>[{time}] </span>}
                <span style={{ color: "#1890ff" }}>[{item.toolName}] </span>
                <span>{item.description || ""}</span>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

// 注册枝丫节点类型（全局一次）
const _win = window as Window & { __FLOW_BRANCH_NODES_REGISTERED__?: boolean };
if (!_win.__FLOW_BRANCH_NODES_REGISTERED__) {
  register({
    shape: "agent-card-node",
    width: 200,
    height: 70,
    component: AgentCardNode,
  });
  register({
    shape: "tool-log-node",
    width: 320,
    height: 200,
    component: ToolLogNode,
  });
  _win.__FLOW_BRANCH_NODES_REGISTERED__ = true;
}

// ─── Props ──────────────────────────────────────────────────────────
interface ProjectFlowChartProps {
  topologyData?: TopologyResponse | null;
  roundId?: string;
  toolEvents?: ToolEvent[];
  teamMembers?: TeamMember[];
  onOpenAgentDrawer?: (memberId: number) => void;
  /** SSE 轮次完成结果（验收统计） */
  roundResult?: RoundCompletedEvent | null;
  /** 是否隐藏默认背景色（用于嵌套在其他有背景色的容器中） */
  hideBg?: boolean;
  /** 仅渲染 Project TaskBoard + Agent TaskBoard 与连边；不渲染 env/plan/
   *  accept/deliver 占位骨架与底部 StepBar。用于 WorkSpace 任务 tab 等
   *  只关心任务对应关系的视图。 */
  tasksOnly?: boolean;
}

// ─── 常量 ───────────────────────────────────────────────────────────
const NODE_WIDTH = 287;
const NODE_HEIGHT = 83;
const STAGE_PADDING_X = 50;
const STAGE_GAP = 40;
const CANVAS_CENTER_X = 480;

// Non-exec stages render as compact milestone bars (no individual task nodes)
const COMPACT_STAGE_IDS = new Set(["env", "plan", "accept", "deliver"]);

// 节点状态 → 视觉样式
function getNodeStyle(status: string): {
  fill: Record<string, unknown>;
  stroke: string;
  labelColor: string;
  prefix: string;
} {
  switch (status) {
    case "completed":
    case "merged":
    case "skipped":
      return {
        fill: {
          type: "linearGradient",
          x1: 0,
          y1: 0,
          x2: 1,
          y2: 0,
          stops: [
            { offset: "0%", color: "#BAE1B2", opacity: 1 },
            { offset: "100%", color: "#D6DB98", opacity: 1 },
          ],
        },
        stroke: "#006667",
        labelColor: "#4D8A7E99",
        prefix: "✅ ",
      };
    case "running":
    case "coding":
    case "merging":
      return {
        fill: {
          type: "linearGradient",
          x1: 0,
          y1: 0,
          x2: 1,
          y2: 0,
          stops: [
            { offset: "0%", color: "#9FB6D9", opacity: 1 },
            { offset: "48%", color: "#7FBCD4", opacity: 1 },
            { offset: "100%", color: "#C2ECFF", opacity: 1 },
          ],
        },
        stroke: "#0284C7",
        labelColor: "#4D6F8A99",
        prefix: "</> ",
      };
    case "failed":
      return {
        fill: {
          type: "linearGradient",
          x1: 0,
          y1: 0,
          x2: 1,
          y2: 0,
          stops: [
            { offset: "0%", color: "#E84A5F", opacity: 1 },
            { offset: "70%", color: "#FF7A5C", opacity: 1 },
            { offset: "100%", color: "#FFC1B6", opacity: 1 },
          ],
        },
        stroke: "#9F1239",
        labelColor: "#69343499",
        prefix: "⚠️ ",
      };
    case "waiting":
    default:
      return {
        fill: {
          type: "linearGradient",
          x1: 0,
          y1: 0,
          x2: 1,
          y2: 0,
          stops: [
            { offset: "0%", color: "#F5E6C8", opacity: 1 },
            { offset: "57%", color: "#CE9D6D", opacity: 1 },
            { offset: "86%", color: "#E7B8B2", opacity: 1 },
            { offset: "100%", color: "#E7B8B2", opacity: 1 },
          ],
        },
        stroke: "#92400E",
        labelColor: "#9E762F",
        prefix: "",
      };
  }
}

// ─── 标签文本处理 ─────────────────────────────────────────────────
function truncateLabel(text: string, maxLen = 18): string {
  // 去掉 "--交付标准:" 及之后的内容
  let cleaned = text.split("--")[0].trim();
  // 去掉 "\n\n" 之后的内容
  cleaned = cleaned.split("\n\n")[0].trim();
  // 去掉 "\n" 之后的内容（只保留第一行）
  cleaned = cleaned.split("\n")[0].trim();
  // 去掉【】包裹的前缀标签，只在开头出现时
  cleaned = cleaned.replace(/^【[^】]*】/, "").trim();
  // 长度截断
  if (cleaned.length > maxLen) {
    return cleaned.slice(0, maxLen) + "…";
  }
  return cleaned;
}

// ─── 核心：将 API 数据转换为 X6 节点和边（双行二部图布局）──────────
function buildX6NodesAndEdges(
  data: TopologyResponse,
  teamMembers?: TeamMember[],
  tasksOnly = false,
) {
  const nodes: Record<string, unknown>[] = [];
  const edges: Record<string, unknown>[] = [];

  const H_GAP = 24; // 同行节点水平间距
  const ROW_GAP = 140; // 行间垂直间距
  const ROW_LABEL_H = 28; // 行标题高度
  const COMPACT_H = 44; // 紧凑里程碑高度
  const COMPACT_GAP = 16; // 紧凑里程碑间距

  // ── 收集 exec 节点 & requirement 节点 ──
  const execStage = data.pipeline.find((s) => s.id === "exec");
  const subtaskNodes = execStage?.nodes ?? [];
  const reqNodes = data.requirements ?? [];

  // 如果没有 requirement 节点，从 parent_reqs 推导（但排除与 subtask 同 ID 的条目）
  const subtaskIdSet = new Set(subtaskNodes.map((n) => n.id));
  const reqIds = new Set<string>();
  if (reqNodes.length === 0) {
    for (const n of subtaskNodes) {
      for (const rid of n.parent_reqs ?? []) {
        if (!subtaskIdSet.has(rid)) reqIds.add(rid);
      }
    }
  } else {
    for (const r of reqNodes) reqIds.add(r.id);
  }

  // ── 通过 subtask 状态反推 requirement 状态 ──
  const reqChildMap: Record<string, TopologyNode[]> = {};
  for (const n of subtaskNodes) {
    for (const rid of n.parent_reqs ?? []) {
      if (!reqChildMap[rid]) reqChildMap[rid] = [];
      reqChildMap[rid].push(n);
    }
  }
  function deriveReqStatus(rid: string): TopologyNode["status"] {
    const children = reqChildMap[rid] ?? [];
    if (children.length === 0) return "waiting";
    if (children.some((c) => c.status === "failed")) return "failed";
    if (
      children.every((c) =>
        ["completed", "merged", "skipped"].includes(c.status),
      )
    )
      return "completed";
    if (
      children.some((c) => ["running", "coding", "merging"].includes(c.status))
    )
      return "running";
    return "waiting";
  }

  // ── 计算整体尺寸 ──
  const reqCount = Math.max(reqNodes.length, reqIds.size);
  const subCount = subtaskNodes.length;
  const maxRowCount = Math.max(reqCount, subCount, 1);
  const totalWidth = maxRowCount * (NODE_WIDTH + H_GAP) - H_GAP;

  // ── 紧凑里程碑行（env + plan） ──
  let yOffset = 0;
  const preStages = tasksOnly
    ? []
    : data.pipeline.filter((s) => s.id === "env" || s.id === "plan");
  if (preStages.length > 0) {
    const compactTotalW = preStages.length * (200 + COMPACT_GAP) - COMPACT_GAP;
    let cx = CANVAS_CENTER_X - compactTotalW / 2;
    for (const stage of preStages) {
      const allDone =
        stage.nodes.length > 0 &&
        stage.nodes.every((n) =>
          ["completed", "merged", "skipped"].includes(n.status),
        );
      const hasRunning = stage.nodes.some((n) =>
        ["running", "coding", "merging"].includes(n.status),
      );
      const cStatus = allDone
        ? "completed"
        : hasRunning
          ? "running"
          : "waiting";
      const cStyle = getNodeStyle(cStatus);
      nodes.push({
        id: `stage-${stage.id}`,
        shape: "rect",
        x: cx,
        y: yOffset,
        width: 200,
        height: COMPACT_H,
        attrs: {
          body: {
            fill: cStyle.fill,
            stroke: cStyle.stroke,
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: `${cStyle.prefix}${stage.label}`,
            fill: cStyle.labelColor,
            fontSize: 13,
            fontWeight: 500,
          },
        },
        data: { isGroup: true, stageId: stage.id },
      });
      cx += 200 + COMPACT_GAP;
    }
    yOffset += COMPACT_H + STAGE_GAP;
  }

  // ── Row 1: Project TaskBoard (需求) ──
  const reqList =
    reqNodes.length > 0
      ? reqNodes
      : Array.from(reqIds).map((rid) => ({
          id: rid,
          label: rid,
          status: "waiting" as TopologyNode["status"],
        }));

  let subRowY: number;

  if (reqList.length > 0) {
    const reqRowY = yOffset;

    // 行标题
    nodes.push({
      id: "_row-label-req",
      shape: "rect",
      x: CANVAS_CENTER_X - totalWidth / 2 - 10,
      y: reqRowY,
      width: totalWidth + 20,
      height: ROW_LABEL_H,
      attrs: {
        body: { fill: "transparent", stroke: "none" },
        label: {
          text: "▎Project TaskBoard",
          fill: "#4D8A7E99",
          fontSize: 12,
          fontWeight: 600,
          textAnchor: "start",
          x: -totalWidth / 2,
        },
      },
      data: { isGroup: true },
      zIndex: -1,
    });

    const reqRowContentY = reqRowY + ROW_LABEL_H + 8;
    const reqRowWidth = reqList.length * (NODE_WIDTH + H_GAP) - H_GAP;
    let reqX = CANVAS_CENTER_X - reqRowWidth / 2;
    for (const req of reqList) {
      const status = deriveReqStatus(req.id);
      const style = getNodeStyle(status);
      nodes.push({
        id: `proj-${req.id}`,
        shape: "rect",
        x: reqX,
        y: reqRowContentY,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        attrs: {
          body: {
            fill: style.fill,
            stroke: style.stroke,
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: `${style.prefix}${truncateLabel(req.label, 22)}`,
            fill: style.labelColor,
            fontSize: 14,
            textAnchor: "middle",
            verticalAnchor: "middle",
            textWrap: { width: -STAGE_PADDING_X, height: -10, ellipsis: true },
          },
        },
        data: { isGroup: false, stageId: "req", reqId: req.id },
        draggable: false,
      });
      reqX += NODE_WIDTH + H_GAP;
    }

    subRowY = reqRowContentY + NODE_HEIGHT + ROW_GAP;
  } else {
    // 无独立需求节点时，跳过 Project TaskBoard 行
    subRowY = yOffset;
  }

  // 按 agent_name 分组（排除无 parent_reqs 的节点，如 scaffold）
  // Resolve agent ID → display name via teamMembers
  const resolveAgentName = (rawName: string): string => {
    if (!rawName || !teamMembers?.length) return rawName;
    const lower = rawName.toLowerCase();
    const member = teamMembers.find((m) => {
      const no = (m.agent.agentNo || "").toLowerCase();
      return (
        m.agent.name === rawName ||
        no === lower ||
        lower.includes(no) ||
        no.includes(lower)
      );
    });
    return member?.agent.name || rawName;
  };

  const agentGroups: Record<string, TopologyNode[]> = {};
  const agentOrder: string[] = [];
  for (const node of subtaskNodes) {
    // Skip nodes without parent_reqs (e.g. ``scaffold``) when the graph
    // also renders Project TaskBoard — otherwise an orphan node breaks
    // the bipartite layout. In tasksOnly mode there is no Project
    // TaskBoard row, so every exec node belongs in some Agent group,
    // regardless of whether it has requirement links.
    if (!tasksOnly && !node.parent_reqs?.length) continue;
    const key = resolveAgentName(node.agent_name || "_unassigned");
    if (!agentGroups[key]) {
      agentGroups[key] = [];
      agentOrder.push(key);
    }
    agentGroups[key].push(node);
  }

  const GROUP_PAD_X = 12;
  const GROUP_PAD_TOP = 32; // 留空给 agent 名称标签
  const GROUP_PAD_BOTTOM = 12;
  const GROUP_GAP = 24; // 分组间水平间距
  const INNER_GAP = 10; // 组内节点垂直间距

  // 计算每个分组的宽度和高度
  const groupMetas = agentOrder.map((agentName) => {
    const items = agentGroups[agentName];
    const w = NODE_WIDTH + GROUP_PAD_X * 2;
    const h =
      GROUP_PAD_TOP +
      items.length * NODE_HEIGHT +
      (items.length - 1) * INNER_GAP +
      GROUP_PAD_BOTTOM;
    return { agentName, items, w, h };
  });

  const maxGroupH = groupMetas.reduce(
    (mx, g) => Math.max(mx, g.h),
    NODE_HEIGHT + GROUP_PAD_TOP + GROUP_PAD_BOTTOM,
  );
  const subTotalWidth =
    groupMetas.reduce((sum, g) => sum + g.w, 0) +
    (groupMetas.length - 1) * GROUP_GAP;

  // 行标题宽度取两行中较宽的
  const rowLabelWidth = Math.max(totalWidth, subTotalWidth);

  nodes.push({
    id: "_row-label-sub",
    shape: "rect",
    x: CANVAS_CENTER_X - rowLabelWidth / 2 - 10,
    y: subRowY,
    width: rowLabelWidth + 20,
    height: ROW_LABEL_H,
    attrs: {
      body: { fill: "transparent", stroke: "none" },
      label: {
        text: "▎Agent TaskBoard",
        fill: "#1B7BAB99",
        fontSize: 12,
        fontWeight: 600,
        textAnchor: "start",
        x: -rowLabelWidth / 2,
      },
    },
    data: { isGroup: true },
    zIndex: -1,
  });

  const subRowContentY = subRowY + ROW_LABEL_H + 8;
  let groupX = CANVAS_CENTER_X - subTotalWidth / 2;
  for (const gm of groupMetas) {
    // Agent 分组容器
    nodes.push({
      id: `agent-group-${gm.agentName}`,
      shape: "rect",
      x: groupX,
      y: subRowContentY,
      width: gm.w,
      height: maxGroupH,
      attrs: {
        body: {
          fill: "rgba(24, 144, 255, 0.04)",
          stroke: "#1890ff33",
          strokeWidth: 1,
          rx: 8,
          ry: 8,
          strokeDasharray: "6 3",
        },
        label: {
          text: truncateLabel(gm.agentName, 16),
          fill: "#1B7BAB99",
          fontSize: 11,
          fontWeight: 600,
          x: -gm.w / 2 + 12,
          y: -maxGroupH / 2 + 14,
          textAnchor: "start",
        },
      },
      data: { isGroup: true, agentName: gm.agentName },
      zIndex: -1,
    });

    // 组内子任务节点（竖向排列）
    let nodeY = subRowContentY + GROUP_PAD_TOP;
    for (const node of gm.items) {
      const style = getNodeStyle(node.status);
      const displayLabel = `${style.prefix}${truncateLabel(node.label)}`;
      nodes.push({
        id: node.id,
        shape: "rect",
        x: groupX + GROUP_PAD_X,
        y: nodeY,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        attrs: {
          body: {
            fill: style.fill,
            stroke: style.stroke,
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: displayLabel,
            fill: style.labelColor,
            fontSize: 14,
            textAnchor: "middle",
            verticalAnchor: "middle",
            textWrap: { width: -STAGE_PADDING_X, height: -10, ellipsis: true },
          },
        },
        data: {
          stageId: "exec",
          agentName: node.agent_name,
          startedAt: node.started_at,
          completedAt: node.completed_at,
        },
        draggable: false,
      });
      nodeY += NODE_HEIGHT + INNER_GAP;
    }

    groupX += gm.w + GROUP_GAP;
  }

  // ── 紧凑里程碑行（accept + deliver） ──
  const postY = subRowContentY + maxGroupH + STAGE_GAP;
  const postStages = tasksOnly
    ? []
    : data.pipeline.filter((s) => s.id === "accept" || s.id === "deliver");
  if (postStages.length > 0) {
    const compactTotalW = postStages.length * (200 + COMPACT_GAP) - COMPACT_GAP;
    let cx = CANVAS_CENTER_X - compactTotalW / 2;
    for (const stage of postStages) {
      const allDone =
        stage.nodes.length > 0 &&
        stage.nodes.every((n) =>
          ["completed", "merged", "skipped"].includes(n.status),
        );
      const hasRunning = stage.nodes.some((n) =>
        ["running", "coding", "merging"].includes(n.status),
      );
      const cStatus = allDone
        ? "completed"
        : hasRunning
          ? "running"
          : "waiting";
      const cStyle = getNodeStyle(cStatus);
      nodes.push({
        id: `stage-${stage.id}`,
        shape: "rect",
        x: cx,
        y: postY,
        width: 200,
        height: COMPACT_H,
        attrs: {
          body: {
            fill: cStyle.fill,
            stroke: cStyle.stroke,
            strokeWidth: 1,
            rx: 6,
            ry: 6,
          },
          label: {
            text: `${cStyle.prefix}${stage.label}`,
            fill: cStyle.labelColor,
            fontSize: 13,
            fontWeight: 500,
          },
        },
        data: { isGroup: true, stageId: stage.id },
      });
      cx += 200 + COMPACT_GAP;
    }
  }

  // ── 边：Req → Subtask（多对多） ──
  const reqIdSet = new Set(reqList.map((r) => r.id));
  for (const edge of data.edges) {
    // Only render req→subtask edges (bipartite connections)
    if (reqIdSet.has(edge.from) && subtaskIdSet.has(edge.to)) {
      // Derive color from subtask status
      const subtask = subtaskNodes.find((n) => n.id === edge.to);
      const isActive =
        subtask && ["running", "coding", "merging"].includes(subtask.status);
      const isDone =
        subtask && ["completed", "merged", "skipped"].includes(subtask.status);
      edges.push({
        source: { cell: `proj-${edge.from}`, anchor: { name: "bottom" } },
        target: { cell: edge.to, anchor: { name: "top" } },
        attrs: {
          line: {
            stroke: isActive ? "#1890ff" : isDone ? "#52c41a" : "#d9d9d9",
            strokeWidth: isActive ? 2.5 : 1.5,
            strokeDasharray: isActive ? "" : isDone ? "" : "6 4",
            targetMarker: { name: "classic", size: 5 },
          },
        },
        connector: { name: "smooth" },
      });
    }
  }

  return { nodes, edges };
}

// ─── StepBar 组件 ──────────────────────────────────────────────────
const StepBar: React.FC<{
  steps: Array<{
    key: string;
    title: string;
    description: string;
    status: "completed" | "inProgress" | "waiting";
  }>;
  currentStep: number;
  isFullscreen: boolean;
  hideBg?: boolean;
}> = ({ steps, isFullscreen, hideBg = false }) => {
  return (
    <div
      className={isFullscreen ? "step-bar-container" : "step-bar-containerB"}
    >
      <div
        className="step-bar-content"
        style={{ background: hideBg ? "transparent" : "var(--v-work-demand-bg-color)" }}
      >
        <div style={{ marginTop: "20px" }}>
          <Steps
            current={steps.findIndex((s) => s.status === "inProgress")}
            items={steps.map((step) => ({
              title: step.title,
              description: step.description,
            }))}
          />
        </div>
        <div className="step-bar-right">
          <div className="status-legend">
            <div className="legend-item">
              <span
                className="legend-dot error"
                style={{ backgroundColor: "#7B2222" }}
              ></span>
              <span style={{ color: "#C31D1D99" }}>报错</span>
            </div>
            <div className="legend-item">
              <span
                className="legend-dot working"
                style={{ backgroundColor: "#4D6F8A" }}
              ></span>
              <span style={{ color: "#4D6F8A99" }}>工作中</span>
            </div>
            <div className="legend-item">
              <span
                className="legend-dot completed"
                style={{ backgroundColor: "#487A2F" }}
              ></span>
              <span style={{ color: "#487A2F99" }}>已完成</span>
            </div>
            <div className="legend-item">
              <span
                className="legend-dot waiting"
                style={{ backgroundColor: "#9E762F" }}
              ></span>
              <span style={{ color: "#9E762F99" }}>等待中</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── 让流程图居中显示 ───────────────────────────────────
const centerGraphInContainer = (
  graph: Graph,
  container: HTMLElement,
  options?: { maxScale?: number },
) => {
  if (!graph || !container) return;
  // 先重置缩放为 1，否则 zoomToFit 会基于当前 scale 计算，导致结果错误
  graph.zoomTo(1);
  graph.zoomToFit({
    padding: 40,
    maxScale: options?.maxScale ?? 1,
    minScale: 0.3,
  });
};

// ─── 主组件 ────────────────────────────────────────────────────────
const ProjectFlowChart: React.FC<ProjectFlowChartProps> = ({
  topologyData: propsTopologyData,
  roundId,
  toolEvents = [],
  teamMembers = [],
  onOpenAgentDrawer,
  roundResult,
  hideBg = false,
  tasksOnly = false,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Graph | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [, setIsExitingFullscreen] = useState(false);
  const [localTopologyData, setLocalTopologyData] =
    useState<TopologyResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [expandedNodeId, setExpandedNodeId] = useState<string | null>(null);

  // 已渲染的拓扑指纹，用于区分全量重建 vs 增量更新。
  // 仅比较 execution_round_id 不够——同一轮执行中图扩展会
  // 发第二个 topology_init（带 parent_reqs），结构变化必须触发重建。
  const renderedTopologyIdRef = useRef<string | null>(null);
  const renderedFingerprintRef = useRef<string>("");

  // Refs for latest values in click handlers (avoid stale closures)
  const toolEventsRef = useRef(toolEvents);
  const teamMembersRef = useRef(teamMembers);
  const onOpenAgentDrawerRef = useRef(onOpenAgentDrawer);
  const branchCellIdsRef = useRef<string[]>([]);

  useEffect(() => {
    toolEventsRef.current = toolEvents;
  }, [toolEvents]);
  useEffect(() => {
    teamMembersRef.current = teamMembers;
  }, [teamMembers]);
  useEffect(() => {
    onOpenAgentDrawerRef.current = onOpenAgentDrawer;
  }, [onOpenAgentDrawer]);

  // 优先用 SSE 推送的 topologyData，否则使用 REST 获取的
  const rawTopologyData = propsTopologyData || localTopologyData;
  // 确保所有必经阶段（env/plan/exec/accept/deliver）始终可见;
  // tasksOnly 模式跳过补齐，只展示真实任务节点。
  const topologyData = useMemo(
    () => ensureCompleteTopology(rawTopologyData, tasksOnly),
    [rawTopologyData, tasksOnly],
  );

  // REST fallback：SSE 没有推送 topology_init 时，主动调 API
  useEffect(() => {
    if (rawTopologyData || !roundId) return;
    let cancelled = false;
    (() => {
      setLoading(true);
    })();
    getExecutionTopology(roundId)
      .then((data) => {
        if (!cancelled) setLocalTopologyData(data);
      })
      .catch((err) => {
        console.warn("[ProjectFlowChart] REST topology fallback failed:", err);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [roundId, rawTopologyData]);

  // 从 topologyData + roundResult 计算 StepBar 步骤
  const steps = useMemo(() => {
    if (!topologyData) {
      return [
        {
          key: "1",
          title: "等待",
          description: "阶段1 - 项目初始化",
          status: "waiting" as const,
        },
        {
          key: "2",
          title: "等待",
          description: "阶段2 - 执行与验收",
          status: "waiting" as const,
        },
        {
          key: "3",
          title: "等待",
          description: "阶段3 - 交付",
          status: "waiting" as const,
        },
      ];
    }

    const stageLabels: Record<string, { desc: string; group: number }> = {
      env: { desc: "项目初始化", group: 1 },
      plan: { desc: "项目初始化", group: 1 },
      exec: { desc: "执行与验收", group: 2 },
      accept: { desc: "执行与验收", group: 2 },
      deliver: { desc: "交付", group: 3 },
    };

    // 按 group 聚合状态
    const groupStatus: Record<number, string> = {};
    for (const stage of topologyData.pipeline) {
      const group = stageLabels[stage.id]?.group || 2;
      const allCompleted =
        stage.nodes.length > 0 &&
        stage.nodes.every((n) =>
          ["completed", "merged", "skipped"].includes(n.status),
        );
      const hasRunning = stage.nodes.some((n) =>
        ["running", "coding", "merging"].includes(n.status),
      );

      if (allCompleted) {
        if (!groupStatus[group] || groupStatus[group] === "waiting") {
          groupStatus[group] = "completed";
        }
      } else if (hasRunning) {
        groupStatus[group] = "inProgress";
      } else if (!groupStatus[group]) {
        groupStatus[group] = "waiting";
      }
    }

    const toStatus = (
      s: string | undefined,
    ): "completed" | "inProgress" | "waiting" => {
      if (s === "completed") return "completed";
      if (s === "inProgress") return "inProgress";
      return "waiting";
    };

    const statusLabel = (s: "completed" | "inProgress" | "waiting") => {
      if (s === "completed") return "完成";
      if (s === "inProgress") return "进行中";
      return "等待";
    };

    const s1 = toStatus(groupStatus[1]);
    const s2 = toStatus(groupStatus[2]);
    const s3 = toStatus(groupStatus[3]);

    // 阶段2 描述：结合 roundResult 显示验收统计
    let stage2Desc =
      topologyData.round_number > 1
        ? `阶段2 - 第${topologyData.round_number}/${topologyData.max_rounds}轮重试中`
        : `阶段2 - 执行与验收`;
    if (roundResult) {
      stage2Desc =
        roundResult.status === "completed"
          ? `验收通过 (${roundResult.passedRequirements}/${roundResult.totalRequirements})`
          : `验收未通过 (${roundResult.passedRequirements}/${roundResult.totalRequirements})`;
    }

    return [
      {
        key: "1",
        title: statusLabel(s1),
        description: "阶段1 - 项目初始化",
        status: s1,
      },
      { key: "2", title: statusLabel(s2), description: stage2Desc, status: s2 },
      {
        key: "3",
        title: statusLabel(s3),
        description: "阶段3 - 交付",
        status: s3,
      },
    ];
  }, [topologyData, roundResult]);

  const currentStep = useMemo(() => {
    const idx = steps.findIndex((s) => s.status === "inProgress");
    return idx >= 0 ? idx : 0;
  }, [steps]);

  // 全屏切换
  const toggleFullscreen = useCallback(() => {
    if (!isFullscreen) {
      const docEl = document.documentElement;
      // 用具体类型断言替代 any
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen();
      } else if (
        (docEl as HTMLElement & { webkitRequestFullscreen: () => void })
          .webkitRequestFullscreen
      ) {
        (
          docEl as HTMLElement & { webkitRequestFullscreen: () => void }
        ).webkitRequestFullscreen();
      } else if (
        (docEl as HTMLElement & { msRequestFullscreen: () => void })
          .msRequestFullscreen
      ) {
        (
          docEl as HTMLElement & { msRequestFullscreen: () => void }
        ).msRequestFullscreen();
      }
      setIsExitingFullscreen(true);
    } else {
      const doc = document;
      if (doc.exitFullscreen) {
        doc.exitFullscreen();
      } else if (
        (doc as Document & { webkitExitFullscreen: () => void })
          .webkitExitFullscreen
      ) {
        (
          doc as Document & { webkitExitFullscreen: () => void }
        ).webkitExitFullscreen();
      } else if (
        (doc as Document & { msExitFullscreen: () => void }).msExitFullscreen
      ) {
        (doc as Document & { msExitFullscreen: () => void }).msExitFullscreen();
      }
      setIsExitingFullscreen(false);
    }
  }, [isFullscreen]);

  // 监听ESC键退出全屏
  useEffect(() => {
    const handleEscKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isFullscreen) {
        toggleFullscreen(); // 触发退出全屏逻辑
      }
    };
    window.addEventListener("keydown", handleEscKey);
    return () => {
      window.removeEventListener("keydown", handleEscKey);
    };
  }, [isFullscreen, toggleFullscreen]);

  // 监听全屏状态 & 退出后居中图表
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        (document as Document & { webkitFullscreenElement?: Element | null })
          .webkitFullscreenElement ||
        (document as Document & { msFullscreenElement?: Element | null })
          .msFullscreenElement
      );
      setIsFullscreen(isCurrentlyFullscreen);
      setIsExitingFullscreen(false);

      if (isCurrentlyFullscreen) {
        document.body.style.overflow = "hidden";
        document.documentElement.style.overflow = "hidden";
      } else {
        document.body.style.overflow = "";
        document.documentElement.style.overflow = "";
      }

    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("msfullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener(
        "webkitfullscreenchange",
        handleFullscreenChange,
      );
      document.removeEventListener(
        "msfullscreenchange",
        handleFullscreenChange,
      );
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, []);

  // 监听容器尺寸变化，在容器获得有效尺寸后自动 resize 并居中
  useEffect(() => {
    if (!containerRef.current) return;
    const container = containerRef.current;

    const ro = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      const graph = graphRef.current;
      if (!graph || width === 0 || height === 0) return;
      graph.resize(width, height);
      container.style.width = "100%";
      container.style.height = "100%";
      centerGraphInContainer(graph, container);
    });

    ro.observe(container);
    return () => ro.disconnect();
  }, []);

  // 全屏状态变化后 resize 并居中：轮询等待容器尺寸稳定后再执行
  useEffect(() => {
    if (!graphRef.current || !containerRef.current) return;
    const graph = graphRef.current;
    const container = containerRef.current;

    let lastW = -1;
    let lastH = -1;
    let stableFrames = 0;
    let rafId = 0;

    const check = () => {
      const w = isFullscreen
        ? document.documentElement.clientWidth
        : container.clientWidth;
      const h = isFullscreen
        ? document.documentElement.clientHeight
        : container.clientHeight;

      if (w === lastW && h === lastH && w > 0 && h > 0) {
        stableFrames++;
        if (stableFrames >= 3) {
          graph.resize(w, h);
          container.style.width = "100%";
          container.style.height = "100%";
          centerGraphInContainer(graph, container, {
            maxScale: isFullscreen ? 1.2 : 1,
          });
          return;
        }
      } else {
        stableFrames = 0;
        lastW = w;
        lastH = h;
      }

      rafId = requestAnimationFrame(check);
    };

    const timer = setTimeout(() => {
      rafId = requestAnimationFrame(check);
    }, 100);

    return () => {
      clearTimeout(timer);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [isFullscreen]);

  // 组件卸载时销毁 Graph 实例
  useEffect(() => {
    return () => {
      if (graphRef.current) {
        graphRef.current.dispose();
        graphRef.current = null;
      }
    };
  }, []);

  // 拓扑数据渲染：区分全量重建 vs 增量更新
  // topologyData 由 ensureCompleteTopology 保证非 null
  useEffect(() => {
    if (!containerRef.current) return;

    const currentId = topologyData.execution_round_id || "__default__";
    // Structural fingerprint: detect when exec nodes gain parent_reqs
    // (graph expansion emits a second topology_init with the same round ID).
    const execStage = topologyData.pipeline.find((s) => s.id === "exec");
    const fingerprint = (execStage?.nodes ?? [])
      .map((n) => `${n.id}:${n.parent_reqs?.length ?? 0}`)
      .join(",");
    const needsFullRebuild =
      !graphRef.current ||
      renderedTopologyIdRef.current !== currentId ||
      renderedFingerprintRef.current !== fingerprint;

    if (needsFullRebuild) {
      // ── 全量重建：新拓扑或首次渲染 ──
      queueMicrotask(() => {
        setExpandedNodeId(null);
      });
      branchCellIdsRef.current = [];

      if (graphRef.current) {
        graphRef.current.dispose();
        graphRef.current = null;
      }

      const container = containerRef.current;
      const initW = Math.max(container.clientWidth, 1);
      const initH = Math.max(container.clientHeight, 1);
      const graph = new Graph({
        container,
        width: initW,
        height: initH,
        panning: true,
        mousewheel: true,
        interacting: () => ({ nodeMovable: false }),
      });
      graphRef.current = graph;

      // 注册节点点击事件
      graph.on("node:click", ({ node }) => {
        const data = node.getData();
        if (data?.isGroup) return;
        if (data?.isBranch) {
          if (data.memberId != null && onOpenAgentDrawerRef.current) {
            onOpenAgentDrawerRef.current(data.memberId);
          }
          return;
        }

        setExpandedNodeId((prev) => (prev === node.id ? null : node.id));
      });

      const { nodes, edges } = buildX6NodesAndEdges(
        topologyData,
        teamMembers,
        tasksOnly,
      );
      graph.addNodes(nodes);
      graph.addEdges(edges);
      renderedTopologyIdRef.current = currentId;
      renderedFingerprintRef.current = fingerprint;

      // 首次渲染后延迟 resize 并居中：给 React shape 节点和容器布局充足时间
      setTimeout(() => {
        const container = containerRef.current;
        if (!container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w > 0 && h > 0) {
          graph.resize(w, h);
          container.style.width = "100%";
          container.style.height = "100%";
          centerGraphInContainer(graph, container);
        }
      }, 300);
    } else if (graphRef.current) {
      const graph = graphRef.current;
      const execStage = topologyData.pipeline.find((s) => s.id === "exec");
      const subtaskNodes = execStage?.nodes ?? [];

      // Build req → children mapping for status derivation
      const reqChildMap: Record<string, typeof subtaskNodes> = {};
      for (const n of subtaskNodes) {
        for (const rid of n.parent_reqs ?? []) {
          if (!reqChildMap[rid]) reqChildMap[rid] = [];
          reqChildMap[rid].push(n);
        }
      }
      function deriveReqStatus(rid: string): TopologyNode["status"] {
        const children = reqChildMap[rid] ?? [];
        if (children.length === 0) return "waiting";
        if (children.some((c) => c.status === "failed")) return "failed";
        if (
          children.every((c) =>
            ["completed", "merged", "skipped"].includes(c.status),
          )
        )
          return "completed";
        if (
          children.some((c) =>
            ["running", "coding", "merging"].includes(c.status),
          )
        )
          return "running";
        return "waiting";
      }

      // Update compact milestone stages
      for (const stage of topologyData.pipeline) {
        if (COMPACT_STAGE_IDS.has(stage.id)) {
          const stageCell = graph.getCellById(`stage-${stage.id}`);
          if (!stageCell?.isNode()) continue;
          const allDone =
            stage.nodes.length > 0 &&
            stage.nodes.every((n) =>
              ["completed", "merged", "skipped"].includes(n.status),
            );
          const hasRunning = stage.nodes.some((n) =>
            ["running", "coding", "merging"].includes(n.status),
          );
          const cStatus = allDone
            ? "completed"
            : hasRunning
              ? "running"
              : "waiting";
          const cStyle = getNodeStyle(cStatus);
          (stageCell as StageCell).attr("body", {
            fill: cStyle.fill as unknown as string,
            stroke: cStyle.stroke as unknown as string,
          });

          (stageCell as StageCell).attr("label", {
            text: `${cStyle.prefix}${stage.label}`,
            fill: cStyle.labelColor,
          });
        }
      }

      // Update subtask nodes
      for (const node of subtaskNodes) {
        const cell = graph.getCellById(node.id);
        if (!cell?.isNode()) continue;
        const style = getNodeStyle(node.status);
        const displayLabel = `${style.prefix}${truncateLabel(node.label)}`;
        cell.attr("body/fill", style.fill as unknown as string);
        cell.attr("body/stroke", style.stroke);
        cell.attr("label/text", displayLabel);
        cell.attr("label/fill", style.labelColor);
        cell.setData(
          { startedAt: node.started_at, completedAt: node.completed_at },
          { overwrite: false },
        );
      }

      // Update requirement nodes (derive status from subtask children)
      const reqList = topologyData.requirements ?? [];
      const reqIds =
        reqList.length > 0
          ? reqList.map((r) => r.id)
          : Object.keys(reqChildMap);
      for (const rid of reqIds) {
        const cell = graph.getCellById(`proj-${rid}`);
        if (!cell?.isNode()) continue;
        const status = deriveReqStatus(rid);
        const style = getNodeStyle(status);
        const reqNode = reqList.find((r) => r.id === rid);
        const label = reqNode?.label ?? rid;
        cell.attr("body/fill", style.fill as unknown as string);
        cell.attr("body/stroke", style.stroke);
        cell.attr("label/text", `${style.prefix}${truncateLabel(label, 22)}`);
        cell.attr("label/fill", style.labelColor);
      }

      // Update edge colors based on subtask status
      for (const edge of graph.getEdges()) {
        const targetId =
          typeof edge.getTargetCellId === "function"
            ? edge.getTargetCellId()
            : "";
        if (!targetId) continue;
        const subtask = subtaskNodes.find((n) => n.id === targetId);
        if (!subtask) continue;
        const isActive = ["running", "coding", "merging"].includes(
          subtask.status,
        );
        const isDone = ["completed", "merged", "skipped"].includes(
          subtask.status,
        );
        edge.attr("line", {
          stroke: isActive ? "#1890ff" : isDone ? "#52c41a" : "#d9d9d9",
          strokeWidth: isActive ? 2.5 : 1.5,
          strokeDasharray: isActive ? "" : isDone ? "" : "6 4",
        });
      }
    }
  }, [topologyData, tasksOnly]);

  // ─── 展开/收起枝丫 ───────────────────────────────────────────────
  useEffect(() => {
    const graph = graphRef.current;
    if (!graph) return;

    // 移除旧的枝丫节点和边
    if (branchCellIdsRef.current.length > 0) {
      const oldCells = branchCellIdsRef.current
        .map((id) => graph.getCellById(id))
        .filter(Boolean);
      if (oldCells.length > 0) {
        graph.removeCells(oldCells);
      }
      branchCellIdsRef.current = [];
    }

    // 重置所有节点的边框
    graph.getNodes().forEach((n) => {
      const d = n.getData();
      if (!d?.isGroup && !d?.isBranch) {
        n.attr("body/strokeWidth", 1);
      }
    });

    if (!expandedNodeId) return;

    const sourceCell = graph.getCellById(expandedNodeId);
    if (!sourceCell?.isNode()) return;
    const sourceNode = sourceCell as Node;

    // 高亮源节点
    sourceNode.attr("body/strokeWidth", 3);

    const nodeData = sourceNode.getData() || {};
    const stageId = nodeData.stageId;
    const isExecStage = stageId === "exec";

    const pos = sourceNode.getPosition();
    const size = sourceNode.getSize();
    const newCellIds: string[] = [];

    // 对于 exec 并行节点，找同行最右侧节点的右边缘作为枝丫起点
    let branchX = pos.x + size.width + 60;
    if (isExecStage) {
      const sameRowNodes = graph.getNodes().filter((n) => {
        const d = n.getData();
        if (d?.isGroup || d?.isBranch) return false;
        if (d?.stageId !== "exec") return false;
        // 同一行：Y 坐标相同
        return Math.abs(n.getPosition().y - pos.y) < 5;
      });
      if (sameRowNodes.length > 1) {
        const maxRight = Math.max(
          ...sameRowNodes.map((n) => n.getPosition().x + n.getSize().width),
        );
        branchX = maxRight + 60;
      }
    }

    if (isExecStage) {
      // Exec 阶段：展开 Agent 名片
      const agentName = nodeData.agentName;
      let members = teamMembersRef.current.filter(
        (m) => m.agent.name === agentName || m.agent.agentNo === agentName,
      );

      // 模糊匹配
      if (members.length === 0 && agentName) {
        const lowerName = agentName.toLowerCase();
        members = teamMembersRef.current.filter(
          (m) =>
            m.agent.name.toLowerCase().includes(lowerName) ||
            lowerName.includes(m.agent.name.toLowerCase()),
        );
      }

      const CARD_HEIGHT = 70;
      const CARD_GAP = 10;

      if (members.length > 0) {
        const totalHeight =
          members.length * (CARD_HEIGHT + CARD_GAP) - CARD_GAP;
        const startY = pos.y + (size.height - totalHeight) / 2;

        members.forEach((member, i) => {
          const cardId = `branch-card-${expandedNodeId}-${member.id}`;
          const edgeId = `branch-edge-${cardId}`;
          const cardY = startY + i * (CARD_HEIGHT + CARD_GAP);

          graph.addNode({
            id: cardId,
            shape: "agent-card-node",
            x: branchX,
            y: cardY,
            width: 200,
            height: CARD_HEIGHT,
            data: {
              isBranch: true,
              memberId: member.id,
              name: member.agent.name,
              avatar: member.agent.avatar,
              status: member.status,
            },
          });
          graph.addEdge({
            id: edgeId,
            source: { cell: expandedNodeId, anchor: { name: "right" } },
            target: { cell: cardId, anchor: { name: "left" } },
            attrs: {
              line: {
                stroke: "#d9d9d9",
                strokeWidth: 1,
                strokeDasharray: "5 5",
                targetMarker: null,
              },
            },
            connector: { name: "smooth" },
          });
          newCellIds.push(cardId, edgeId);
        });
      } else {
        // 无匹配 Agent，显示空状态名片
        const cardId = `branch-card-${expandedNodeId}-empty`;
        const edgeId = `branch-edge-${cardId}`;
        graph.addNode({
          id: cardId,
          shape: "agent-card-node",
          x: branchX,
          y: pos.y + (size.height - CARD_HEIGHT) / 2,
          width: 200,
          height: CARD_HEIGHT,
          data: {
            isBranch: true,
            name: agentName || "未分配",
            status: "waiting",
          },
        });
        graph.addEdge({
          id: edgeId,
          source: { cell: expandedNodeId, anchor: { name: "right" } },
          target: { cell: cardId, anchor: { name: "left" } },
          attrs: {
            line: {
              stroke: "#d9d9d9",
              strokeWidth: 1,
              strokeDasharray: "5 5",
              targetMarker: null,
            },
          },
          connector: { name: "smooth" },
        });
        newCellIds.push(cardId, edgeId);
      }
    } else {
      // 非 exec 阶段：展开日志面板
      const agentName = nodeData.agentName;
      const startedAt = nodeData.startedAt;
      const completedAt = nodeData.completedAt;

      let filteredEvents = toolEventsRef.current;

      if (startedAt) {
        const start = new Date(startedAt).getTime();
        const end = completedAt ? new Date(completedAt).getTime() : Date.now();
        filteredEvents = filteredEvents.filter((e) => {
          if (!e.timestamp) return false;
          const t = new Date(e.timestamp).getTime();
          return t >= start && t <= end;
        });
      } else if (agentName) {
        const stageKeywords: Record<string, string[]> = {
          env: ["env", "setup", "init"],
          plan: ["plan", "strategy", "spec"],
          accept: ["accept", "review", "qa"],
          deliver: ["deliver", "merge"],
        };
        const keywords = stageKeywords[stageId] || [];
        const lowerAgent = agentName?.toLowerCase() || "";
        filteredEvents = filteredEvents.filter((e) => {
          const name = e.agentName?.toLowerCase() || "";
          return (
            keywords.some((kw) => name.includes(kw)) ||
            (lowerAgent && name.includes(lowerAgent))
          );
        });
      }

      const stageLabels: Record<string, string> = {
        env: "环境初始化",
        plan: "需求规划",
        accept: "验收检查",
        deliver: "交付合并",
      };

      const LOG_HEIGHT = Math.min(200 + filteredEvents.length * 5, 350);
      const logId = `branch-log-${expandedNodeId}`;
      const edgeId = `branch-edge-${logId}`;

      graph.addNode({
        id: logId,
        shape: "tool-log-node",
        x: branchX,
        y: pos.y - 20,
        width: 320,
        height: LOG_HEIGHT,
        data: {
          isBranch: true,
          items: filteredEvents,
          stageLabel: stageLabels[stageId] || stageId,
        },
      });
      graph.addEdge({
        id: edgeId,
        source: { cell: expandedNodeId, anchor: { name: "right" } },
        target: { cell: logId, anchor: { name: "left" } },
        attrs: {
          line: {
            stroke: "#d9d9d9",
            strokeWidth: 1,
            strokeDasharray: "5 5",
            targetMarker: null,
          },
        },
        connector: { name: "smooth" },
      });
      newCellIds.push(logId, edgeId);
    }

    branchCellIdsRef.current = newCellIds;

    // 确保枝丫可见
    setTimeout(() => {
      graph.zoomToFit({ padding: 40, maxScale: 1, minScale: 0.3 });
    }, 100);
    // setTimeout(() => {}, 100);
  }, [expandedNodeId]);

  // ─── 实时更新非 exec 阶段的日志内容 ─────────────────────────────
  useEffect(() => {
    const graph = graphRef.current;
    if (!graph || !expandedNodeId) return;

    const sourceCell = graph.getCellById(expandedNodeId);
    if (!sourceCell?.isNode()) return;

    const nodeData = sourceCell.getData() || {};
    const stageId = nodeData.stageId;
    if (stageId === "exec") return; // exec 阶段不需要日志更新

    const logCell = graph.getCellById(`branch-log-${expandedNodeId}`);
    if (!logCell?.isNode()) return;

    const agentName = nodeData.agentName;
    const startedAt = nodeData.startedAt;
    const completedAt = nodeData.completedAt;

    let filteredEvents = toolEvents;

    if (startedAt) {
      const start = new Date(startedAt).getTime();
      const end = completedAt ? new Date(completedAt).getTime() : Date.now();
      filteredEvents = filteredEvents.filter((e) => {
        if (!e.timestamp) return false;
        const t = new Date(e.timestamp).getTime();
        return t >= start && t <= end;
      });
    } else if (agentName) {
      const stageKeywords: Record<string, string[]> = {
        env: ["env", "setup", "init"],
        plan: ["plan", "strategy", "spec"],
        accept: ["accept", "review", "qa"],
        deliver: ["deliver", "merge"],
      };
      const keywords = stageKeywords[stageId] || [];
      const lowerAgent = agentName?.toLowerCase() || "";
      filteredEvents = filteredEvents.filter((e) => {
        const name = e.agentName?.toLowerCase() || "";
        return (
          keywords.some((kw) => name.includes(kw)) ||
          (lowerAgent && name.includes(lowerAgent))
        );
      });
    }

    logCell.setData({ items: filteredEvents }, { overwrite: false });
  }, [toolEvents, expandedNodeId]);

  // Loading / 空状态（rawTopologyData 为 null 表示还没收到真实数据）
  if (loading && !rawTopologyData) {
    return (
      <div
        className="flowchart-root"
        style={{
          position: "relative",
          width: "100%",
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <Spin size="large" tip="加载拓扑数据..." />
      </div>
    );
  }

  return (
    <div
      className="flowchart-root"
      style={{
        position: "relative",
        width: "100%",
        height: "100vh",
        overflow: "hidden",
      }}
    >
      {/* 全屏按钮 */}
      <button
        onClick={toggleFullscreen}
        style={{
          position: "absolute",
          top: "10px",
          right: isFullscreen ? "60px" : "10px",
          zIndex: 9999,
          padding: "8px 12px",
          borderRadius: "4px",
          cursor: "pointer",
          fontSize: "16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: "40px",
          height: "40px",
          boxShadow: isFullscreen
            ? "0 2px 8px rgba(24, 144, 255, 0.3)"
            : "0 2px 8px rgba(0,0,0,0.1)",
          transition: "all 0.3s ease",
          border: "none",
          background: "transparent",
        }}
        title={isFullscreen ? "退出全屏" : "进入全屏"}
      >
        {isFullscreen ? (
          <FullscreenExitOutlined
            style={{
              fontSize: "28px",
              color: "var(--v-work-header-card-progress-bg-color)",
            }}
          />
        ) : (
          <FullscreenOutlined
            style={{
              fontSize: "28px",
              color: "var(--v-work-header-card-progress-bg-color)",
            }}
          />
        )}
      </button>

      {/* 全屏退出按钮 */}
      {isFullscreen && (
        <button
          onClick={toggleFullscreen}
          style={{
            position: "fixed",
            top: "30px",
            right: "30px",
            zIndex: 10000,
            padding: "10px 20px",
            background: "none",
            border: "none",
            borderRadius: "6px",
            cursor: "pointer",
            fontSize: "16px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
            color: "white",
            transition: "all 0.3s ease",
            boxShadow: "0 2px 8px rgba(24, 144, 255, 0.3)",
          }}
          title="退出全屏"
        >
          <FullscreenExitOutlined
            style={{
              color: "var(--v-work-header-card-progress-bg-color)",
              fontSize: "28px",
            }}
          />
        </button>
      )}

      {/* 画布容器 */}
      <div
        className={`flowchart-container ${isFullscreen ? "fullscreen" : ""}`}
        style={{
          width: "100%",
          height: "calc(57vh - 80px)",
          border: isFullscreen
            ? "none"
            : hideBg
              ? "none"
              : "1px solid var(--v-work-demand-bg-color)",
          borderRadius: isFullscreen ? 0 : "8px",
          position: "relative",
          overflowY: "auto",
          overflowX: "hidden",
        }}
      >
        <div
          ref={containerRef}
          style={{
            width: "100%",
            height: "100%",
            position: "relative",
            background: hideBg ? "transparent" : "var(--v-work-demand-bg-color)",
          }}
        />
        {isFullscreen && (
          <StepBar
            steps={steps}
            isFullscreen={isFullscreen}
            currentStep={currentStep}
            hideBg={hideBg}
          />
        )}
      </div>

      {/* 底部步骤条 — tasksOnly 模式下不渲染（只展示任务关系图）。 */}
      {!tasksOnly && (
        <StepBar
          steps={steps}
          isFullscreen={false}
          currentStep={currentStep}
          hideBg={hideBg}
        />
      )}

      {/* 调试信息 */}
      {import.meta.env.DEV && rawTopologyData && (
        <div
          style={{
            position: "absolute",
            bottom: "10px",
            left: "10px",
            background: "rgba(0,0,0,0.7)",
            color: "white",
            padding: "5px 10px",
            borderRadius: "4px",
            fontSize: "12px",
            zIndex: 5,
          }}
        >
          轮次: {topologyData.round_number}/{topologyData.max_rounds} | 进度:{" "}
          {topologyData.progress.completed_nodes}/
          {topologyData.progress.total_nodes} ({topologyData.progress.percent}%)
          {isFullscreen ? " - 全屏模式" : ""}
        </div>
      )}
    </div>
  );
};

export default ProjectFlowChart;
