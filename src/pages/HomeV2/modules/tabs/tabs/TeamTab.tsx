import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Handle,
  Position,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { Network, Users, Loader2, AlertTriangle } from "lucide-react";
import { useChatStreamStore } from "@/features/chat/chatStreamStore";
import {
  buildTeamGraph,
  computeHighlight,
  type RootNodeData,
  type ReqNodeData,
  type RoleNodeData,
} from "./teamCanvasModel";
import styles from "./TeamTab.module.css";

type WithDim<T> = T & { dimmed?: boolean };

function RootNode({ data }: { data: WithDim<RootNodeData> }) {
  return (
    <div className={`${styles.rootNode} ${data.dimmed ? styles.dimmed : ""}`}>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
      <Network size={16} strokeWidth={2.2} />
      <span>{data.label}</span>
    </div>
  );
}

function ReqNode({ data }: { data: WithDim<ReqNodeData> }) {
  return (
    <div className={`${styles.reqNode} ${data.dimmed ? styles.dimmed : ""}`}>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <div className={styles.reqOrderChip}>需求 {data.order}</div>
      <div className={styles.reqContent}>{data.content}</div>
      {data.ownerColors.length > 0 && (
        <div className={styles.reqOwners}>
          {data.ownerColors.map((c, i) => (
            <span
              key={i}
              className={styles.reqOwnerDot}
              style={{ background: c }}
            />
          ))}
        </div>
      )}
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  );
}

function RoleNode({ data }: { data: WithDim<RoleNodeData> }) {
  return (
    <div
      className={`${styles.roleNode} ${data.dimmed ? styles.dimmed : ""}`}
      style={{ ["--role-color" as string]: data.color } as CSSProperties}
    >
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <div className={styles.roleHeader}>
        <span className={styles.roleName}>{data.name}</span>
      </div>
      <div className={styles.roleBrief}>{data.brief}</div>
    </div>
  );
}

const nodeTypes = { root: RootNode, req: ReqNode, role: RoleNode };

function TeamCanvas() {
  const roles = useChatStreamStore((s) => s.teamEstimate.roles);
  const requirements = useChatStreamStore((s) => s.requirements.items);
  const explicitReqs = useMemo(
    () =>
      requirements
        .filter((r) => !r.isImplicit)
        .map((r) => ({ id: r.id, content: r.content })),
    [requirements],
  );

  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      setWidth(entries[0].contentRect.width);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { nodes: baseNodes, edges: baseEdges } = useMemo(
    () => buildTeamGraph(roles, explicitReqs, width),
    [roles, explicitReqs, width],
  );

  const hl = useMemo(
    () => computeHighlight(hoveredId, baseNodes, baseEdges),
    [hoveredId, baseNodes, baseEdges],
  );

  const dimming = hoveredId != null;

  const nodes = useMemo(
    () =>
      baseNodes.map((n) => ({
        ...n,
        data: { ...n.data, dimmed: dimming && !hl.activeNodeIds.has(n.id) },
      })),
    [baseNodes, hl, dimming],
  );

  const edges = useMemo(
    () =>
      baseEdges.map((e) => {
        const active = hl.activeEdgeIds.has(e.id);
        const faded = dimming && !active;
        const baseStroke = (e.style?.strokeWidth as number) ?? 1.6;
        return {
          ...e,
          animated: active,
          style: {
            ...e.style,
            opacity: faded ? 0.12 : 1,
            strokeWidth: active ? 2.6 : baseStroke,
          },
        };
      }),
    [baseEdges, hl, dimming],
  );

  return (
    <div className={styles.canvasWrap} ref={wrapRef}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.15 }}
        panOnDrag={false}
        nodesDraggable={false}
        nodesConnectable={false}
        zoomOnScroll={false}
        zoomOnPinch={false}
        panOnScroll={false}
        proOptions={{ hideAttribution: true }}
        onNodeMouseEnter={(_, node) => setHoveredId(node.id)}
        onNodeMouseLeave={() => setHoveredId(null)}
      >
        <Background gap={28} size={1} color="var(--color-border-default)" />
      </ReactFlow>
    </div>
  );
}

export default function TeamTab() {
  const isEstimating = useChatStreamStore((s) => s.teamEstimate.isEstimating);
  const roles = useChatStreamStore((s) => s.teamEstimate.roles);
  const error = useChatStreamStore((s) => s.teamEstimate.error);
  const requirements = useChatStreamStore((s) => s.requirements.items);
  const explicitReqs = requirements.filter((r) => !r.isImplicit);

  if (isEstimating && roles.length === 0) {
    return (
      <div className={styles.empty}>
        <Loader2 className={styles.spin} size={22} />
        <span>正在估算团队角色...</span>
      </div>
    );
  }
  if (error && roles.length === 0) {
    return (
      <div className={styles.error}>
        <AlertTriangle size={22} />
        <div>团队估算失败:{error}</div>
        <small>执行将使用通用工程师角色</small>
      </div>
    );
  }
  if (roles.length === 0 || explicitReqs.length === 0) {
    return (
      <div className={styles.empty}>
        <Users size={22} />
        <span>暂无团队估算结果</span>
      </div>
    );
  }

  return (
    <ReactFlowProvider>
      <TeamCanvas />
    </ReactFlowProvider>
  );
}
