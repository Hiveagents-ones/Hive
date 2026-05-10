import { useMemo } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Handle,
  Position,
  type Node,
  type Edge,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useChatStreamStore } from "../../../store/chatStreamStore";
import styles from "./TeamTab.module.css";

const LAYOUT = {
  rootY: 0,
  reqY: 140,
  roleY: 320,
  reqSpacing: 220,
  roleSpacing: 240,
  centerX: 400,
};

function RootNode({ data }: { data: { label: string } }) {
  return (
    <div className={styles.rootNode}>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
      <span>{data.label}</span>
    </div>
  );
}

function ReqNode({ data }: { data: { content: string; reqId: string } }) {
  return (
    <div className={styles.reqNode}>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <div className={styles.reqIdChip}>{data.reqId}</div>
      <div className={styles.reqContent}>{data.content}</div>
      <Handle type="source" position={Position.Bottom} isConnectable={false} />
    </div>
  );
}

function RoleNode({ data }: { data: { name: string; brief: string } }) {
  return (
    <div className={styles.roleNode}>
      <Handle type="target" position={Position.Top} isConnectable={false} />
      <div className={styles.roleAvatar}>👤</div>
      <div className={styles.roleName}>{data.name}</div>
      <div className={styles.roleBrief}>{data.brief}</div>
    </div>
  );
}

const nodeTypes = { root: RootNode, req: ReqNode, role: RoleNode };

export default function TeamTab() {
  const isEstimating = useChatStreamStore((s) => s.teamEstimate.isEstimating);
  const roles = useChatStreamStore((s) => s.teamEstimate.roles);
  const error = useChatStreamStore((s) => s.teamEstimate.error);
  const requirements = useChatStreamStore((s) => s.requirements.items);

  const explicitReqs = useMemo(
    () => requirements.filter((r) => !r.isImplicit),
    [requirements],
  );

  const { nodes, edges } = useMemo(() => {
    if (roles.length === 0 || explicitReqs.length === 0) {
      return { nodes: [] as Node[], edges: [] as Edge[] };
    }
    const ns: Node[] = [];
    const es: Edge[] = [];

    ns.push({
      id: "root",
      type: "root",
      position: { x: LAYOUT.centerX, y: LAYOUT.rootY },
      data: { label: "您的需求" },
    });

    const reqStartX =
      LAYOUT.centerX - ((explicitReqs.length - 1) * LAYOUT.reqSpacing) / 2;
    explicitReqs.forEach((req, i) => {
      const id = `req-${req.id}`;
      ns.push({
        id,
        type: "req",
        position: {
          x: reqStartX + i * LAYOUT.reqSpacing,
          y: LAYOUT.reqY,
        },
        data: { content: req.content, reqId: req.id },
      });
      es.push({
        id: `root-${id}`,
        source: "root",
        target: id,
        type: "smoothstep",
      });
    });

    const roleStartX =
      LAYOUT.centerX - ((roles.length - 1) * LAYOUT.roleSpacing) / 2;
    roles.forEach((role, i) => {
      const roleId = `role-${i}`;
      ns.push({
        id: roleId,
        type: "role",
        position: {
          x: roleStartX + i * LAYOUT.roleSpacing,
          y: LAYOUT.roleY,
        },
        data: { name: role.name, brief: role.brief },
      });
      role.assignedRequirementIds.forEach((reqId) => {
        const tgt = `req-${reqId}`;
        if (ns.some((n) => n.id === tgt)) {
          es.push({
            id: `${tgt}-${roleId}`,
            source: tgt,
            target: roleId,
            type: "smoothstep",
          });
        }
      });
    });

    return { nodes: ns, edges: es };
  }, [roles, explicitReqs]);

  if (isEstimating && roles.length === 0) {
    return <div className={styles.empty}>正在估算团队角色...</div>;
  }
  if (error && roles.length === 0) {
    return (
      <div className={styles.error}>
        <div>团队估算失败:{error}</div>
        <small>执行将使用通用工程师角色</small>
      </div>
    );
  }
  if (roles.length === 0 || explicitReqs.length === 0) {
    return <div className={styles.empty}>暂无团队估算结果</div>;
  }

  return (
    <div className={styles.canvasWrap}>
      <ReactFlowProvider>
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          fitView
          fitViewOptions={{ padding: 0.2 }}
          panOnDrag={false}
          nodesDraggable={false}
          nodesConnectable={false}
          zoomOnScroll={false}
          zoomOnPinch={false}
          panOnScroll={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={20} size={1} />
        </ReactFlow>
      </ReactFlowProvider>
    </div>
  );
}
