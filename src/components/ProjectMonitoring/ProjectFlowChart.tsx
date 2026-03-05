import React, { useEffect, useRef, useState, useCallback, useMemo } from "react";
import { Graph } from "@antv/x6";
import { FullscreenExitOutlined, FullscreenOutlined } from "@ant-design/icons";
import { Spin } from "antd";
import { Steps } from "antd";
import type { TopologyResponse } from "@/api/execution";
import { getExecutionTopology } from "@/api/execution";
import "./ProjectFlowChart.css";

// ─── Props ──────────────────────────────────────────────────────────
interface ProjectFlowChartProps {
  topologyData?: TopologyResponse | null;
  roundId?: string;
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

// ─── 核心：将 API 数据转换为 X6 节点和边 ───────────────────────────
function buildX6NodesAndEdges(data: TopologyResponse) {
  const nodes: Record<string, unknown>[] = [];
  const edges: Record<string, unknown>[] = [];

  // nodeId -> { x, y } 位置映射，供边的 source/target 使用
  const nodePositions: Record<string, { x: number; y: number }> = {};

  let yOffset = 0;

  for (const stage of data.pipeline) {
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

    // 计算阶段高度
    let contentHeight = 0;
    const serialHeight = serialNodes.length * (NODE_HEIGHT + NODE_GAP) - (serialNodes.length > 0 ? NODE_GAP : 0);
    const parallelRowHeight = parallelGroups.length > 0 ? NODE_HEIGHT + NODE_GAP : 0;
    contentHeight = serialHeight + parallelRowHeight;

    const stageHeight = STAGE_PADDING_TOP + contentHeight + STAGE_PADDING_BOTTOM;
    const stageWidth = parallelGroups.some((g) => g.length > 1)
      ? Math.max(NODE_WIDTH + STAGE_PADDING_X * 2, (NODE_WIDTH + 30) * 2 + STAGE_PADDING_X * 2)
      : NODE_WIDTH + STAGE_PADDING_X * 2;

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
            text: `${style.prefix}${node.label}`,
            fill: style.labelColor,
            fontSize: 16,
            textAnchor: "middle",
            verticalAnchor: "middle",
          },
        },
        draggable: false,
      });
      nodePositions[node.id] = { x: nodeX, y: localY };
      localY += NODE_HEIGHT + NODE_GAP;
    }

    // 然后放 parallel 组
    for (const group of parallelGroups) {
      const groupWidth = (NODE_WIDTH + 30) * group.length - 30;
      let groupStartX = CANVAS_CENTER_X - groupWidth / 2;

      for (const nodeId of group) {
        const node = stage.nodes.find((n) => n.id === nodeId);
        if (!node) continue;
        const style = getNodeStyle(node.status);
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
              text: `${style.prefix}${node.label}`,
              fill: style.labelColor,
              fontSize: 16,
              textAnchor: "middle",
              verticalAnchor: "middle",
            },
          },
          draggable: false,
        });
        nodePositions[node.id] = { x: groupStartX, y: localY };
        groupStartX += NODE_WIDTH + 30;
      }
      localY += NODE_HEIGHT + NODE_GAP;
    }

    yOffset += stageHeight + STAGE_GAP;
  }

  // 转换边
  for (const edge of data.edges) {
    edges.push({
      source: edge.from,
      target: edge.to,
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

  // retry 边
  if (data.retry_edge) {
    edges.push({
      source: data.retry_edge.from,
      target: data.retry_edge.to,
      attrs: {
        line: {
          stroke: "#E84A5F99",
          strokeWidth: 2,
          strokeDasharray: "5 5",
          targetMarker: { name: "classic", size: 6 },
        },
      },
      connector: { name: "rounded" },
      ...(data.retry_edge.label ? {
        labels: [{ attrs: { text: { text: data.retry_edge.label, fill: "#E84A5F", fontSize: 10 } } }],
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
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Graph | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [, setIsExitingFullscreen] = useState(false);
  const [localTopologyData, setLocalTopologyData] = useState<TopologyResponse | null>(null);
  const [loading, setLoading] = useState(false);

  // 优先用 SSE 推送的 topologyData，否则使用 REST 获取的
  const topologyData = propsTopologyData || localTopologyData;

  // REST fallback：SSE 没有推送 topology_init 时，主动调 API
  useEffect(() => {
    if (propsTopologyData || !roundId) return;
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
  }, [roundId, propsTopologyData]);

  // 从 topologyData 计算 StepBar 步骤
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

    return [
      { key: "1", title: statusLabel(s1), description: "阶段1 - 项目初始化", status: s1 },
      { key: "2", title: statusLabel(s2), description: `阶段2 - 第${topologyData.round_number}轮验收`, status: s2 },
      { key: "3", title: statusLabel(s3), description: "阶段3 - 交付", status: s3 },
    ];
  }, [topologyData]);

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

  // 初始化 Graph + 渲染数据
  useEffect(() => {
    if (!containerRef.current) return;

    // 销毁旧的 graph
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
      interacting: () => false,
    });
    graphRef.current = graph;

    if (!topologyData) {
      return () => {
        if (graphRef.current) {
          graphRef.current.dispose();
          graphRef.current = null;
        }
      };
    }

    const { nodes, edges } = buildX6NodesAndEdges(topologyData);
    graph.addNodes(nodes as any[]);
    graph.addEdges(edges as any[]);

    setTimeout(() => {
      graph.zoomToFit({ padding: 40, maxScale: 1, minScale: 0.3 });
    }, 100);

    return () => {
      if (graphRef.current) {
        graphRef.current.dispose();
        graphRef.current = null;
      }
    };
  }, [topologyData]);

  // Loading / 空状态
  if (loading && !topologyData) {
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
      {import.meta.env.DEV && topologyData && (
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
