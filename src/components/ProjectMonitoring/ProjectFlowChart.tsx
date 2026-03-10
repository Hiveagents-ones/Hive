import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { Graph, Node } from "@antv/x6";
import { register } from "@antv/x6-react-shape";
import "@antv/x6-react-shape";
import { FullscreenExitOutlined, FullscreenOutlined, UserOutlined } from "@ant-design/icons";
import { Spin, Avatar } from "antd";
import { Steps } from "antd";
import type { TopologyResponse, TopologyNode, ToolEvent, RoundCompletedEvent } from "@/api/execution";
import type { TeamMember } from "@/api";
import { getExecutionTopology } from "@/api/execution";
import "./ProjectFlowChart.css";

// ─── 默认管线骨架：无 topology 数据时显示完整项目生命周期 ─────────
const FIXED_STAGES: Array<{ id: string; label: string; defaultNode: { id: string; label: string } }> = [
  { id: "env",     label: "环境初始化", defaultNode: { id: "_env-init",     label: "环境初始化" } },
  { id: "plan",    label: "需求规划",   defaultNode: { id: "_plan-main",    label: "需求分析与规划" } },
  { id: "exec",    label: "任务执行",   defaultNode: { id: "_exec-pending", label: "等待任务分配…" } },
  { id: "accept",  label: "验收",       defaultNode: { id: "_accept-main",  label: "验收检查" } },
  { id: "deliver", label: "交付",       defaultNode: { id: "_deliver-main", label: "合并与交付" } },
];

/** 确保 topology 包含所有必经阶段，缺失的阶段补充占位节点 */
function ensureCompleteTopology(data: TopologyResponse | null): TopologyResponse {
  if (!data) {
    // 完全没有数据时，返回全骨架
    const pipeline = FIXED_STAGES.map((s) => ({
      id: s.id,
      label: s.label,
      nodes: [{ id: s.defaultNode.id, label: s.defaultNode.label, status: "waiting" as TopologyNode["status"] }],
    }));
    const edges = FIXED_STAGES.slice(0, -1).map((s, i) => ({
      from: s.defaultNode.id,
      to: FIXED_STAGES[i + 1].defaultNode.id,
    }));
    return {
      execution_round_id: "",
      round_number: 0,
      max_rounds: 3,
      status: "waiting",
      pipeline,
      edges,
      retry_edge: { from: "_accept-main", to: "_exec-pending", label: "重试" },
      progress: { completed_nodes: 0, total_nodes: 5, percent: 0 },
    };
  }

  // 有数据时，补全缺失 / 空节点的阶段
  const pipeline = [...data.pipeline];

  for (const fixed of FIXED_STAGES) {
    const existing = pipeline.find((s) => s.id === fixed.id);
    if (!existing) {
      // 阶段完全缺失，插入到正确位置
      const insertIdx = FIXED_STAGES.findIndex((f) => f.id === fixed.id);
      pipeline.splice(
        Math.min(insertIdx, pipeline.length),
        0,
        {
          id: fixed.id,
          label: fixed.label,
          nodes: [{ id: fixed.defaultNode.id, label: fixed.defaultNode.label, status: "waiting" as TopologyNode["status"] }],
        },
      );
    } else if (existing.nodes.length === 0) {
      // 阶段存在但节点为空，补充占位节点
      existing.nodes.push({
        id: fixed.defaultNode.id,
        label: fixed.defaultNode.label,
        status: "waiting" as TopologyNode["status"],
      });
    }
  }

  // 确保边覆盖相邻阶段（占位节点之间）
  const edges = [...data.edges];
  const edgeSet = new Set(edges.map((e) => `${e.from}->${e.to}`));
  for (let i = 0; i < pipeline.length - 1; i++) {
    const fromStage = pipeline[i];
    const toStage = pipeline[i + 1];
    // 如果相邻阶段之间完全没有边，补一条：最后一个节点 → 下一阶段第一个节点
    const fromNode = fromStage.nodes[fromStage.nodes.length - 1];
    const toNode = toStage.nodes[0];
    if (fromNode && toNode) {
      const key = `${fromNode.id}->${toNode.id}`;
      // 也检查是否有任何 from 在 fromStage 且 to 在 toStage 的边
      const hasConnection = edges.some(
        (e) =>
          fromStage.nodes.some((n) => n.id === e.from) &&
          toStage.nodes.some((n) => n.id === e.to),
      );
      if (!hasConnection && !edgeSet.has(key)) {
        edges.push({ from: fromNode.id, to: toNode.id });
        edgeSet.add(key);
      }
    }
  }

  return { ...data, pipeline, edges };
}

// ─── Branch React Shape 节点组件 ────────────────────────────────────

const AgentCardNode: React.FC<{ node: Node }> = ({ node }) => {
  const data = node?.getData() || {};
  const { name, avatar, status } = data;
  const statusColor =
    status === "running" || status === "Working" ? "#1890ff"
    : status === "completed" || status === "Complete" ? "#52c41a"
    : status === "failed" || status === "Error" ? "#ff4d4f"
    : "#d9d9d9";
  const statusText =
    status === "running" || status === "Working" ? "工作中"
    : status === "completed" || status === "Complete" ? "已完成"
    : status === "failed" || status === "Error" ? "已失败"
    : "等待中";

  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 10, padding: "10px 14px",
      background: "#fff", borderRadius: 8, border: `1px solid ${statusColor}`,
      boxShadow: "0 2px 8px rgba(0,0,0,0.08)", cursor: "pointer",
      height: "100%", boxSizing: "border-box",
    }}>
      <Avatar size={40} src={avatar} icon={<UserOutlined />} style={{ flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 13, fontWeight: 600, color: "#333",
          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
        }}>{name || "Agent"}</div>
        <div style={{ fontSize: 11, color: statusColor, marginTop: 2 }}>
          <span style={{
            display: "inline-block", width: 6, height: 6,
            borderRadius: "50%", background: statusColor, marginRight: 4,
          }} />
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
    <div style={{
      background: "#fff", borderRadius: 8, border: "1px solid #d9d9d9",
      boxShadow: "0 2px 8px rgba(0,0,0,0.08)", overflow: "hidden",
      display: "flex", flexDirection: "column", height: "100%", boxSizing: "border-box",
    }}>
      <div style={{
        padding: "8px 12px", borderBottom: "1px solid #f0f0f0",
        background: "#fafafa", fontSize: 12, fontWeight: 600, color: "#666", flexShrink: 0,
      }}>
        {stageLabel} - 执行日志
      </div>
      <div ref={scrollRef} style={{
        flex: 1, overflowY: "auto", padding: "6px 12px",
        fontFamily: "monospace", fontSize: 11, maxHeight: 300,
      }}>
        {items.length === 0 ? (
          <div style={{ color: "#bbb", textAlign: "center", padding: 20 }}>等待执行日志...</div>
        ) : (
          items.map((item: ToolEvent, i: number) => {
            const time = item.timestamp ? new Date(item.timestamp).toLocaleTimeString() : "";
            return (
              <div key={i} style={{
                padding: "3px 0", borderBottom: "1px solid #f9f9f9",
                color: "#555", lineHeight: 1.5,
              }}>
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
}

// ─── 常量 ───────────────────────────────────────────────────────────
const NODE_WIDTH = 287;
const NODE_HEIGHT = 83;
const NODE_GAP = 30;
const STAGE_PADDING_X = 50;
const STAGE_PADDING_TOP = 60;
const STAGE_PADDING_BOTTOM = 30;
const STAGE_GAP = 40;
const CANVAS_CENTER_X = 480;

// Stage 颜色配置
const STAGE_STYLES: Record<string, {
  fill: string;
  stroke: string;
  labelColor: string;
}> = {
  env:     { fill: "rgba(102, 255, 102, 0.1)", stroke: "#BAE1B2", labelColor: "#4D8A7E99" },
  plan:    { fill: "rgba(102, 255, 102, 0.1)", stroke: "#BAE1B2", labelColor: "#4D8A7E99" },
  exec:    { fill: "rgba(24, 144, 255, 0.05)", stroke: "#1890ff", labelColor: "#1B7BAB99" },
  accept:  { fill: "rgba(250, 173, 20, 0.05)", stroke: "#E1CFB2", labelColor: "#AB801B99" },
  deliver: { fill: "rgba(250, 173, 20, 0.05)", stroke: "#E1CFB2", labelColor: "#AB801B99" },
};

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
          type: "linearGradient", x1: 0, y1: 0, x2: 1, y2: 0,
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
          type: "linearGradient", x1: 0, y1: 0, x2: 1, y2: 0,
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
          type: "linearGradient", x1: 0, y1: 0, x2: 1, y2: 0,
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
          type: "linearGradient", x1: 0, y1: 0, x2: 1, y2: 0,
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

// ─── 核心：将 API 数据转换为 X6 节点和边 ───────────────────────────
function buildX6NodesAndEdges(data: TopologyResponse) {
  const nodes: Record<string, unknown>[] = [];
  const edges: Record<string, unknown>[] = [];

  // nodeId -> { x, y } 位置映射，供边的 source/target 使用
  const nodePositions: Record<string, { x: number; y: number }> = {};

  // Collect non-exec stage node IDs for edge remapping → stage container IDs
  const fixedNodeRemap: Record<string, string> = {};
  for (const stage of data.pipeline) {
    if (COMPACT_STAGE_IDS.has(stage.id)) {
      for (const node of stage.nodes) {
        fixedNodeRemap[node.id] = `stage-${stage.id}`;
      }
    }
  }

  let yOffset = 0;
  const singleColWidth = NODE_WIDTH + STAGE_PADDING_X * 2;

  for (const stage of data.pipeline) {
    // ── Compact milestone stage (env / plan / accept / deliver) ──
    if (COMPACT_STAGE_IDS.has(stage.id)) {
      const allDone = stage.nodes.length > 0 && stage.nodes.every(
        (n) => ["completed", "merged", "skipped"].includes(n.status),
      );
      const hasRunning = stage.nodes.some(
        (n) => ["running", "coding", "merging"].includes(n.status),
      );
      const hasFailed = stage.nodes.some((n) => n.status === "failed");
      const cStatus = hasFailed ? "failed" : allDone ? "completed" : hasRunning ? "running" : "waiting";
      const cStyle = getNodeStyle(cStatus);

      nodes.push({
        id: `stage-${stage.id}`,
        shape: "rect",
        x: CANVAS_CENTER_X - singleColWidth / 2,
        y: yOffset,
        width: singleColWidth,
        height: 50,
        attrs: {
          body: { fill: cStyle.fill, stroke: cStyle.stroke, strokeWidth: 1, rx: 8, ry: 8 },
          label: {
            text: `${cStyle.prefix}${stage.label}`,
            fill: cStyle.labelColor,
            fontSize: 14,
            fontWeight: 500,
          },
        },
        data: { isGroup: true, stageId: stage.id },
        zIndex: 0,
      });

      yOffset += 50 + STAGE_GAP;
      continue;
    }

    // ── Full stage (exec) ──
    const stageStyle = STAGE_STYLES[stage.id] || STAGE_STYLES.exec;
    const stageNodeCount = stage.nodes.length;

    if (stageNodeCount === 0) {
      // 空阶段仍然显示一个区域
      const stageHeight = STAGE_PADDING_TOP + NODE_HEIGHT + STAGE_PADDING_BOTTOM;
      nodes.push({
        id: `stage-${stage.id}`,
        shape: "rect",
        x: CANVAS_CENTER_X - (NODE_WIDTH + STAGE_PADDING_X * 2) / 2,
        y: yOffset,
        width: NODE_WIDTH + STAGE_PADDING_X * 2,
        height: stageHeight,
        attrs: {
          body: { fill: stageStyle.fill, stroke: stageStyle.stroke, strokeWidth: 1, rx: 8, ry: 8 },
          label: {
            text: stage.label,
            fill: stageStyle.labelColor,
            fontSize: 16,
            fontWeight: 500,
            x: -(NODE_WIDTH + STAGE_PADDING_X * 2) / 2 + 30,
            y: -(stageHeight / 2) + 20,
            textAnchor: "left",
          },
        },
        data: { isGroup: true },
        zIndex: -1,
      });
      yOffset += stageHeight + STAGE_GAP;
      continue;
    }

    // 检查 exec 阶段是否有并行节点（通过边判断 fork/join）
    const isExecStage = stage.id === "exec";
    let parallelGroups: string[][] = [];

    if (isExecStage && stageNodeCount > 1) {
      // 分析并行关系：找到共同的 source 节点（fork）
      const nodeIds = new Set(stage.nodes.map((n) => n.id));
      const incomingEdges: Record<string, string[]> = {};
      const outgoingEdges: Record<string, string[]> = {};

      for (const edge of data.edges) {
        if (nodeIds.has(edge.to)) {
          if (!incomingEdges[edge.from]) incomingEdges[edge.from] = [];
          incomingEdges[edge.from].push(edge.to);
        }
        if (nodeIds.has(edge.from)) {
          if (!outgoingEdges[edge.from]) outgoingEdges[edge.from] = [];
          outgoingEdges[edge.from].push(edge.to);
        }
      }

      // fork 节点 = 某个 source 有多个 exec 阶段目标
      for (const [, targets] of Object.entries(incomingEdges)) {
        if (targets.length > 1) {
          parallelGroups.push(targets);
        }
      }
    }

    // 构建 exec 阶段内的并行集合
    const parallelSet = new Set(parallelGroups.flat());
    const serialNodes = stage.nodes.filter((n) => !parallelSet.has(n.id));

    const PARALLEL_NODE_GAP = 20;

    // 找出最大并行数量
    const maxParallelCount = parallelGroups.reduce((max, g) => Math.max(max, g.length), 0);

    // 计算阶段高度
    const serialHeight = serialNodes.length * (NODE_HEIGHT + NODE_GAP) - (serialNodes.length > 0 ? NODE_GAP : 0);
    const parallelRowCount = parallelGroups.length;
    const parallelHeight = parallelRowCount > 0
      ? parallelRowCount * (NODE_HEIGHT + NODE_GAP)
      : 0;
    const contentHeight = serialHeight + parallelHeight;

    const stageHeight = STAGE_PADDING_TOP + contentHeight + STAGE_PADDING_BOTTOM;

    // 阶段宽度根据实际并行节点数自适应（所有并行节点同一行）
    const parallelRowWidth = maxParallelCount > 1
      ? (NODE_WIDTH + PARALLEL_NODE_GAP) * maxParallelCount - PARALLEL_NODE_GAP + STAGE_PADDING_X * 2
      : singleColWidth;
    const stageWidth = Math.max(singleColWidth, parallelRowWidth);

    // 分组矩形
    nodes.push({
      id: `stage-${stage.id}`,
      shape: "rect",
      x: CANVAS_CENTER_X - stageWidth / 2,
      y: yOffset,
      width: stageWidth,
      height: stageHeight,
      attrs: {
        body: { fill: stageStyle.fill, stroke: stageStyle.stroke, strokeWidth: 1, rx: 8, ry: 8 },
        label: {
          text: stage.label,
          fill: stageStyle.labelColor,
          fontSize: 16,
          fontWeight: 500,
          x: -stageWidth / 2 + 30,
          y: -stageHeight / 2 + 20,
          textAnchor: "left",
        },
      },
      data: { isGroup: true },
      zIndex: -1,
    });

    let localY = yOffset + STAGE_PADDING_TOP;

    // 先放 serial 节点
    for (const node of serialNodes) {
      const style = getNodeStyle(node.status);
      const nodeX = CANVAS_CENTER_X - NODE_WIDTH / 2;
      let reqTag = "";
      if (node.parent_reqs?.length) {
        const short = node.parent_reqs.map((r: string) => {
          const m = r.match(/(\d+)/);
          return m ? `#${parseInt(m[1])}` : r;
        });
        reqTag = `[${short.join(",")}] `;
      }
      const displayLabel = `${style.prefix}${reqTag}${truncateLabel(node.label)}`;
      nodes.push({
        id: node.id,
        shape: "rect",
        x: nodeX,
        y: localY,
        width: NODE_WIDTH,
        height: NODE_HEIGHT,
        attrs: {
          body: { fill: style.fill, stroke: style.stroke, strokeWidth: 1, rx: 6, ry: 6 },
          label: {
            text: displayLabel,
            fill: style.labelColor,
            fontSize: 14,
            textAnchor: "middle",
            verticalAnchor: "middle",
            textWrap: {
              width: -(STAGE_PADDING_X),
              height: -10,
              ellipsis: true,
            },
          },
        },
        data: {
          stageId: stage.id,
          agentName: node.agent_name,
          startedAt: node.started_at,
          completedAt: node.completed_at,
        },
        draggable: false,
      });
      nodePositions[node.id] = { x: nodeX, y: localY };
      localY += NODE_HEIGHT + NODE_GAP;
    }

    // 然后放 parallel 组（同组节点同一行，保持并行语义）
    for (const group of parallelGroups) {
      const groupWidth = (NODE_WIDTH + PARALLEL_NODE_GAP) * group.length - PARALLEL_NODE_GAP;
      let groupStartX = CANVAS_CENTER_X - groupWidth / 2;

      for (const nodeId of group) {
        const node = stage.nodes.find((n) => n.id === nodeId);
        if (!node) continue;
        const style = getNodeStyle(node.status);
        let reqTag = "";
        if (node.parent_reqs?.length) {
          const short = node.parent_reqs.map((r: string) => {
            const m = r.match(/(\d+)/);
            return m ? `#${parseInt(m[1])}` : r;
          });
          reqTag = `[${short.join(",")}] `;
        }
        const displayLabel = `${style.prefix}${reqTag}${truncateLabel(node.label)}`;
        nodes.push({
          id: node.id,
          shape: "rect",
          x: groupStartX,
          y: localY,
          width: NODE_WIDTH,
          height: NODE_HEIGHT,
          attrs: {
            body: { fill: style.fill, stroke: style.stroke, strokeWidth: 1, rx: 6, ry: 6 },
            label: {
              text: displayLabel,
              fill: style.labelColor,
              fontSize: 14,
              textAnchor: "middle",
              verticalAnchor: "middle",
              textWrap: {
                width: -(STAGE_PADDING_X),
                height: -10,
                ellipsis: true,
              },
            },
          },
          data: {
            stageId: stage.id,
            agentName: node.agent_name,
            startedAt: node.started_at,
            completedAt: node.completed_at,
          },
          draggable: false,
        });
        nodePositions[node.id] = { x: groupStartX, y: localY };
        groupStartX += NODE_WIDTH + PARALLEL_NODE_GAP;
      }
      localY += NODE_HEIGHT + NODE_GAP;
    }

    yOffset += stageHeight + STAGE_GAP;
  }

  // 转换边（将固定节点 ID 重映射为阶段容器 ID）
  for (const edge of data.edges) {
    const sourceId = fixedNodeRemap[edge.from] || edge.from;
    const targetId = fixedNodeRemap[edge.to] || edge.to;

    edges.push({
      source: sourceId.startsWith("stage-")
        ? { cell: sourceId, anchor: { name: "bottom" } }
        : sourceId,
      target: targetId.startsWith("stage-")
        ? { cell: targetId, anchor: { name: "top" } }
        : targetId,
      attrs: {
        line: {
          stroke: "#4D8A7E99",
          strokeWidth: 2,
          targetMarker: { name: "classic", size: 6 },
        },
      },
      connector: { name: "rounded" },
      ...(edge.label ? {
        labels: [{ attrs: { text: { text: edge.label, fill: "#666", fontSize: 10 } } }],
      } : {}),
    });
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
}> = ({ steps, isFullscreen }) => {
  return (
    <div className={isFullscreen ? "step-bar-container" : "step-bar-containerB"}>
      <div className="step-bar-content" style={{ background: "var(--v-work-demand-bg-color)" }}>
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
              <span className="legend-dot error" style={{ backgroundColor: "#7B2222" }}></span>
              <span style={{ color: "#C31D1D99" }}>报错</span>
            </div>
            <div className="legend-item">
              <span className="legend-dot working" style={{ backgroundColor: "#4D6F8A" }}></span>
              <span style={{ color: "#4D6F8A99" }}>工作中</span>
            </div>
            <div className="legend-item">
              <span className="legend-dot completed" style={{ backgroundColor: "#487A2F" }}></span>
              <span style={{ color: "#487A2F99" }}>已完成</span>
            </div>
            <div className="legend-item">
              <span className="legend-dot waiting" style={{ backgroundColor: "#9E762F" }}></span>
              <span style={{ color: "#9E762F99" }}>等待中</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── 主组件 ────────────────────────────────────────────────────────
const ProjectFlowChart: React.FC<ProjectFlowChartProps> = ({
  topologyData: propsTopologyData,
  roundId,
  toolEvents = [],
  teamMembers = [],
  onOpenAgentDrawer,
  roundResult,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Graph | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [, setIsExitingFullscreen] = useState(false);
  const [localTopologyData, setLocalTopologyData] = useState<TopologyResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [expandedNodeId, setExpandedNodeId] = useState<string | null>(null);

  // 已渲染的 topology ID，用于区分全量重建 vs 增量更新
  const renderedTopologyIdRef = useRef<string | null>(null);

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
  // 确保所有必经阶段（env/plan/exec/accept/deliver）始终可见
  const topologyData = useMemo(
    () => ensureCompleteTopology(rawTopologyData),
    [rawTopologyData],
  );

  // REST fallback：SSE 没有推送 topology_init 时，主动调 API
  useEffect(() => {
    if (rawTopologyData || !roundId) return;
    let cancelled = false;
    setLoading(true);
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
    return () => { cancelled = true; };
  }, [roundId, rawTopologyData]);

  // 从 topologyData + roundResult 计算 StepBar 步骤
  const steps = useMemo(() => {
    if (!topologyData) {
      return [
        { key: "1", title: "等待", description: "阶段1 - 项目初始化", status: "waiting" as const },
        { key: "2", title: "等待", description: "阶段2 - 执行与验收", status: "waiting" as const },
        { key: "3", title: "等待", description: "阶段3 - 交付", status: "waiting" as const },
      ];
    }

    const stageLabels: Record<string, { desc: string; group: number }> = {
      env:     { desc: "项目初始化", group: 1 },
      plan:    { desc: "项目初始化", group: 1 },
      exec:    { desc: "执行与验收", group: 2 },
      accept:  { desc: "执行与验收", group: 2 },
      deliver: { desc: "交付",       group: 3 },
    };

    // 按 group 聚合状态
    const groupStatus: Record<number, string> = {};
    for (const stage of topologyData.pipeline) {
      const group = stageLabels[stage.id]?.group || 2;
      const allCompleted = stage.nodes.length > 0 && stage.nodes.every(
        (n) => ["completed", "merged", "skipped"].includes(n.status),
      );
      const hasRunning = stage.nodes.some(
        (n) => ["running", "coding", "merging"].includes(n.status),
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

    const toStatus = (s: string | undefined): "completed" | "inProgress" | "waiting" => {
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
    let stage2Desc = topologyData.round_number > 1
      ? `阶段2 - 第${topologyData.round_number}/${topologyData.max_rounds}轮重试中`
      : `阶段2 - 执行与验收`;
    if (roundResult) {
      stage2Desc = roundResult.status === "completed"
        ? `验收通过 (${roundResult.passedRequirements}/${roundResult.totalRequirements})`
        : `验收未通过 (${roundResult.passedRequirements}/${roundResult.totalRequirements})`;
    }

    return [
      { key: "1", title: statusLabel(s1), description: "阶段1 - 项目初始化", status: s1 },
      { key: "2", title: statusLabel(s2), description: stage2Desc, status: s2 },
      { key: "3", title: statusLabel(s3), description: "阶段3 - 交付", status: s3 },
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
      if (docEl.requestFullscreen) {
        docEl.requestFullscreen();
      } else if ((docEl as any).webkitRequestFullscreen) {
        (docEl as any).webkitRequestFullscreen();
      } else if ((docEl as any).msRequestFullscreen) {
        (docEl as any).msRequestFullscreen();
      }
      setIsExitingFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen();
      } else if ((document as any).webkitExitFullscreen) {
        (document as any).webkitExitFullscreen();
      } else if ((document as any).msExitFullscreen) {
        (document as any).msExitFullscreen();
      }
      setIsExitingFullscreen(false);
    }
  }, [isFullscreen]);

  // 监听全屏状态
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!(
        document.fullscreenElement ||
        (document as any).webkitFullscreenElement ||
        (document as any).msFullscreenElement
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

      setTimeout(() => {
        if (graphRef.current && containerRef.current) {
          const graph = graphRef.current;
          if (isCurrentlyFullscreen) {
            const width = document.documentElement.clientWidth;
            const height = document.documentElement.clientHeight;
            graph.resize(width, height);
          } else {
            const width = containerRef.current.clientWidth;
            const height = containerRef.current.clientHeight;
            graph.resize(width, height);
          }
          graph.centerContent();
          graph.zoomToFit({
            padding: 40,
            maxScale: isCurrentlyFullscreen ? 1.2 : 1,
            minScale: 0.3,
          });
        }
      }, 150);
    };

    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("msfullscreenchange", handleFullscreenChange);

    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("msfullscreenchange", handleFullscreenChange);
      document.body.style.overflow = "";
      document.documentElement.style.overflow = "";
    };
  }, []);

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
    const needsFullRebuild =
      !graphRef.current || renderedTopologyIdRef.current !== currentId;

    if (needsFullRebuild) {
      // ── 全量重建：新拓扑或首次渲染 ──
      setExpandedNodeId(null);
      branchCellIdsRef.current = [];

      if (graphRef.current) {
        graphRef.current.dispose();
        graphRef.current = null;
      }

      const graph = new Graph({
        container: containerRef.current,
        width: containerRef.current.clientWidth,
        height: containerRef.current.clientHeight,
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

      const { nodes, edges } = buildX6NodesAndEdges(topologyData);
      graph.addNodes(nodes as any[]);
      graph.addEdges(edges as any[]);
      renderedTopologyIdRef.current = currentId;

      setTimeout(() => {
        graph.zoomToFit({ padding: 40, maxScale: 1, minScale: 0.3 });
      }, 100);
    } else if (graphRef.current) {
      // ── 增量更新：仅更新变化节点的视觉属性 ──
      const graph = graphRef.current;
      for (const stage of topologyData.pipeline) {
        if (COMPACT_STAGE_IDS.has(stage.id)) {
          // Update compact stage container status
          const stageCell = graph.getCellById(`stage-${stage.id}`);
          if (!stageCell?.isNode()) continue;
          const allDone = stage.nodes.length > 0 && stage.nodes.every(
            (n) => ["completed", "merged", "skipped"].includes(n.status),
          );
          const hasRunning = stage.nodes.some(
            (n) => ["running", "coding", "merging"].includes(n.status),
          );
          const hasFailed = stage.nodes.some((n) => n.status === "failed");
          const status = hasFailed ? "failed" : allDone ? "completed" : hasRunning ? "running" : "waiting";
          const style = getNodeStyle(status);
          (stageCell as any).attr("body", { fill: style.fill, stroke: style.stroke });
          (stageCell as any).attr("label", {
            text: `${style.prefix}${stage.label}`,
            fill: style.labelColor,
          });
          continue;
        }
        for (const node of stage.nodes) {
          const cell = graph.getCellById(node.id);
          if (!cell?.isNode()) continue;
          const style = getNodeStyle(node.status);
          let reqTag = "";
          if (node.parent_reqs?.length) {
            const short = node.parent_reqs.map((r: string) => {
              const m = r.match(/(\d+)/);
              return m ? `#${parseInt(m[1])}` : r;
            });
            reqTag = `[${short.join(",")}] `;
          }
          const displayLabel = `${style.prefix}${reqTag}${truncateLabel(node.label)}`;
          (cell as any).attr("body", { fill: style.fill, stroke: style.stroke });
          (cell as any).attr("label", { text: displayLabel, fill: style.labelColor });
          // 更新 data 供枝丫展开时使用
          cell.setData(
            { startedAt: node.started_at, completedAt: node.completed_at },
            { overwrite: false },
          );
        }
      }
    }
  }, [topologyData]);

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
        const totalHeight = members.length * (CARD_HEIGHT + CARD_GAP) - CARD_GAP;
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
          return keywords.some((kw) => name.includes(kw)) || (lowerAgent && name.includes(lowerAgent));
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
        return keywords.some((kw) => name.includes(kw)) || (lowerAgent && name.includes(lowerAgent));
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
            style={{ fontSize: "28px", color: "var(--v-work-header-card-progress-bg-color)" }}
          />
        ) : (
          <FullscreenOutlined
            style={{ fontSize: "28px", color: "var(--v-work-header-card-progress-bg-color)" }}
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
            style={{ color: "var(--v-work-header-card-progress-bg-color)", fontSize: "28px" }}
          />
        </button>
      )}

      {/* 画布容器 */}
      <div
        className={`flowchart-container ${isFullscreen ? "fullscreen" : ""}`}
        style={{
          width: "100%",
          height: "calc(57vh - 80px)",
          border: isFullscreen ? "none" : "1px solid var(--v-work-demand-bg-color)",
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
            background: "var(--v-work-demand-bg-color)",
          }}
        />
        {isFullscreen && (
          <StepBar steps={steps} isFullscreen={isFullscreen} currentStep={currentStep} />
        )}
      </div>

      {/* 底部步骤条 */}
      <StepBar steps={steps} isFullscreen={false} currentStep={currentStep} />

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
          轮次: {topologyData.round_number}/{topologyData.max_rounds} |
          进度: {topologyData.progress.completed_nodes}/{topologyData.progress.total_nodes} ({topologyData.progress.percent}%)
          {isFullscreen ? " - 全屏模式" : ""}
        </div>
      )}
    </div>
  );
};

export default ProjectFlowChart;
