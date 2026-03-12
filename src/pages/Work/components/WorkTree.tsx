import { useCallback, useMemo, useState, useEffect, useRef } from "react";
import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import {
  ReactFlow,
  useNodesState,
  useEdgesState,
  addEdge,
  Handle,
  Position,
  type Edge,
  type Connection,
  type NodeTypes,
  type NodeProps,
  useUpdateNodeInternals,
  ReactFlowProvider,
  useReactFlow,
  type Node,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import styles from "./WorkTree.module.css";

// ========== 节点尺寸常量（仅宽度固定，高度动态） ==========
const NODE_WIDTHS = {
  AgentTitleNode: 116,
  ThinkHistoryNode: 300,
  OperationHistoryNode: 300,
  CollaborationHistoryNode: 300,
  CollaborationSideNode: 300,
};

// ========== 间距常量 ==========
const VERTICAL_SPACING = 40;
const HORIZONTAL_SPACING = 80;

// ========== 节点组件定义 ==========
const AgentTitleNode = ({ id }: NodeProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const updateNodeInternals = useUpdateNodeInternals();

  useEffect(() => {
    if (containerRef.current) {
      updateNodeInternals(id);
    }
  }, [id, updateNodeInternals]);

  return (
    <div className={styles.titleNodeContainer} ref={containerRef}>
      <div className={styles.nodeTitle}>产品经理</div>
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        style={{ visibility: "hidden" }}
      />
    </div>
  );
};

const ThinkHistoryNode = ({ id }: NodeProps) => {
  const contentRef = useRef<HTMLDivElement>(null);
  const updateNodeInternals = useUpdateNodeInternals();

  useEffect(() => {
    if (contentRef.current) {
      updateNodeInternals(id);
    }
  }, [id, updateNodeInternals]);

  return (
    <div className={styles.thinkHistoryContainer} ref={contentRef}>
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        style={{ visibility: "hidden" }}
      />
      <div className={styles.thinkHistoryTitle}>思考历史</div>
      <div className={`${styles.nodeList} ${styles.thinkHistoryBorder}`}>
        <div className={styles.nodeItem}>
          <div className={styles.nodeItemDot}></div>
          <div className={styles.nodeItemContent}>
            崇明岛年会团建活动策划方案已创建完成!** ##策划方案概览 **文件位置:**
            WORKSPACECHONGMING TEAM BUILDING PLAN.### ◎核心信息 -**参与人数:**
            50人-MD`**总预算:**25,808元(人均500元)
          </div>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        style={{ visibility: "hidden" }}
      />
    </div>
  );
};

const OperationHistoryNode = ({ id }: NodeProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const updateNodeInternals = useUpdateNodeInternals();

  useEffect(() => {
    if (containerRef.current) {
      updateNodeInternals(id);
    }
  }, [id, updateNodeInternals]);

  return (
    <div className={styles.operationHistoryContainer} ref={containerRef}>
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        style={{ visibility: "hidden" }}
      />
      <div className={styles.operationHistoryTitle}>操作历史</div>
      <div className={`${styles.nodeList} ${styles.operationHistoryBorder}`}>
        <div className={styles.nodeItem}>
          <div className={styles.nodeItemDot}></div>
          <div className={styles.nodeItemContent}>[CLAUDE_CODE_EDIT] 调用</div>
        </div>
        <div className={styles.nodeItem}>
          <div className={styles.nodeItemDot}></div>
          <div className={styles.nodeItemContent}>
            CLAUDE_CODE_EDIT13 :26 :29
          </div>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        style={{ visibility: "hidden" }}
      />
    </div>
  );
};

interface CollaborationHistoryNodeProps extends NodeProps {
  onClick?: () => void;
  isExpanded?: boolean;
}

const CollaborationHistoryNode = ({
  id,
  onClick,
  isExpanded = false,
}: CollaborationHistoryNodeProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const updateNodeInternals = useUpdateNodeInternals();

  useEffect(() => {
    if (containerRef.current) {
      updateNodeInternals(id);
    }
  }, [id, updateNodeInternals]);

  return (
    <div
      className={`${styles.collaborationHistoryContainer} ${
        isExpanded ? styles.expanded : ""
      }`}
      ref={containerRef}
      onClick={onClick}
      style={{ cursor: "pointer" }}
    >
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        style={{ visibility: "hidden" }}
      />
      <Handle
        type="target"
        position={Position.Left}
        id="left"
        style={{ visibility: "hidden" }}
      />
      <Handle
        type="target"
        position={Position.Right}
        id="right"
        style={{ visibility: "hidden" }}
      />
      <Handle
        type="source"
        position={Position.Left}
        id="left-source"
        style={{ visibility: "hidden" }}
      />
      <Handle
        type="source"
        position={Position.Right}
        id="right-source"
        style={{ visibility: "hidden" }}
      />
      <div className={styles.collaborationHistoryHeader}>
        <div className={styles.collaborationHistoryTitle}>协作历史</div>
        <div className={styles.collaborationHistoryAvatarList}>
          <Avatar size={25} icon={<UserOutlined />} />
          <Avatar size={25} icon={<UserOutlined />} />
          <Avatar size={25} icon={<UserOutlined />} />
        </div>
      </div>
      <div
        className={`${styles.nodeList} ${styles.collaborationHistoryBorder}`}
      >
        <div className={styles.nodeItem}>
          <div className={styles.nodeItemDot}></div>
          <div className={styles.nodeItemContent}>[CLAUDE_CODE_EDIT] 调用</div>
        </div>
      </div>
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        style={{ visibility: "hidden" }}
      />
    </div>
  );
};

const CollaborationSideNode = ({
  id,
  isVisible = true,
}: NodeProps & { isVisible?: boolean }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const updateNodeInternals = useUpdateNodeInternals();

  useEffect(() => {
    if (containerRef.current) {
      updateNodeInternals(id);
    }
  }, [id, updateNodeInternals]);

  if (!isVisible) return null;

  return (
    <div
      className={`${styles.collaborationSideContainer} ${styles.collaborationHistoryContainer}`}
      ref={containerRef}
    >
      <Handle
        type="source"
        position={Position.Bottom}
        id="bottom"
        style={{ visibility: "hidden" }}
      />
      <Handle
        type="target"
        position={Position.Top}
        id="top"
        style={{ visibility: "hidden" }}
      />
      <div className={styles.collaborationHistoryHeader}>
        <div className={styles.collaborationHistoryTitle}>协作历史</div>
        <div className={styles.collaborationHistoryAvatarList}>
          <Avatar size={25} icon={<UserOutlined />} />
          <Avatar size={25} icon={<UserOutlined />} />
          <Avatar size={25} icon={<UserOutlined />} />
        </div>
      </div>
      <div
        className={`${styles.nodeList} ${styles.collaborationHistoryBorder}`}
      >
        <div className={styles.nodeItem}>
          <div className={styles.nodeItemDot}></div>
          <div className={styles.nodeItemContent}>[CLAUDE_CODE_EDIT] 调用</div>
        </div>
      </div>
    </div>
  );
};

// ========== 节点类型定义 ==========
const nodeTypes: NodeTypes = {
  AgentTitleNode,
  ThinkHistoryNode,
  OperationHistoryNode,
  CollaborationHistoryNode,
  CollaborationSideNode,
};

// ========== 动态计算节点位置 ==========
const calculateNodePositions = (
  nodeElements: Map<string, number>,
  showSideNodes: boolean = false,
) => {
  const positions = new Map();

  // 计算画布中心点
  const canvasWidth = 2000;
  const centerX = canvasWidth / 2;

  // 1. 主流程节点 - 垂直排列
  let currentY = 50;

  // n1: AgentTitleNode
  const n1Width = NODE_WIDTHS.AgentTitleNode;
  const n1X = centerX - n1Width / 2;
  positions.set("n1", { x: n1X, y: currentY });

  const n1Height = nodeElements.get("n1") || 40;
  currentY += n1Height + VERTICAL_SPACING;

  // n2: ThinkHistoryNode
  const n2Width = NODE_WIDTHS.ThinkHistoryNode;
  const n2X = centerX - n2Width / 2;
  positions.set("n2", { x: n2X, y: currentY });

  const n2Height = nodeElements.get("n2") || 180;
  currentY += n2Height + VERTICAL_SPACING;

  // n3: OperationHistoryNode
  const n3Width = NODE_WIDTHS.OperationHistoryNode;
  const n3X = centerX - n3Width / 2;
  positions.set("n3", { x: n3X, y: currentY });

  const n3Height = nodeElements.get("n3") || 120;
  currentY += n3Height + VERTICAL_SPACING;

  // n4: CollaborationHistoryNode
  const n4Width = NODE_WIDTHS.CollaborationHistoryNode;
  const n4X = centerX - n4Width / 2;
  positions.set("n4", { x: n4X, y: currentY });
  const n4Height = nodeElements.get("n4") || 120;

  // 2. 侧边节点（只在展开时显示）
  if (showSideNodes) {
    const sideNodeWidth = NODE_WIDTHS.CollaborationSideNode;
    const sideNodeHeight = nodeElements.get("left-top") || 120;

    // 左侧节点
    const leftX = n4X - sideNodeWidth - HORIZONTAL_SPACING;

    positions.set("left-top", {
      x: leftX,
      y: positions.get("n4").y + (n4Height - sideNodeHeight) / 2 - 100,
    });

    positions.set("left-bottom", {
      x: leftX,
      y: positions.get("n4").y + n4Height + VERTICAL_SPACING,
    });

    // 右侧节点
    const rightX = n4X + n4Width + HORIZONTAL_SPACING;

    positions.set("right-top", {
      x: rightX,
      y: positions.get("n4").y + (n4Height - sideNodeHeight) / 2 - 100,
    });

    positions.set("right-bottom", {
      x: rightX,
      y: positions.get("left-bottom").y,
    });
  }

  return positions;
};

// ========== 获取初始节点数据 ==========
const getInitialNodes = (showSideNodes: boolean = false) => {
  const defaultHeights = new Map([
    ["n1", 40],
    ["n2", 180],
    ["n3", 120],
    ["n4", 120],
    ["left-top", 120],
    ["left-bottom", 120],
    ["right-top", 120],
    ["right-bottom", 120],
  ]);

  const positions = calculateNodePositions(defaultHeights, showSideNodes);

  const nodes: Node[] = [
    {
      id: "n1",
      position: positions.get("n1")!,
      data: {
        list: ["[CLAUDE_CODE_EDIT] 调用"],
      },
      type: "AgentTitleNode",
    },
    {
      id: "n2",
      position: positions.get("n2")!,
      data: {
        list: ["[CLAUDE_CODE_EDIT] 调用"],
      },
      type: "ThinkHistoryNode",
    },
    {
      id: "n3",
      position: positions.get("n3")!,
      data: {
        list: ["[CLAUDE_CODE_EDIT] 调用"],
      },
      type: "OperationHistoryNode",
    },
    {
      id: "n4",
      position: positions.get("n4")!,
      data: {
        list: ["[CLAUDE_CODE_EDIT] 调用"],
      },
      type: "CollaborationHistoryNode",
    },
  ];

  // 只在展开时添加侧边节点
  if (showSideNodes) {
    nodes.push(
      {
        id: "left-top",
        position: positions.get("left-top")!,
        data: {
          list: ["[CLAUDE_CODE_EDIT] 调用"],
        },
        type: "CollaborationSideNode",
      },
      {
        id: "left-bottom",
        position: positions.get("left-bottom")!,
        data: {
          list: ["[CLAUDE_CODE_EDIT] 调用"],
        },
        type: "CollaborationSideNode",
      },
      {
        id: "right-top",
        position: positions.get("right-top")!,
        data: {
          list: ["[CLAUDE_CODE_EDIT] 调用"],
        },
        type: "CollaborationSideNode",
      },
      {
        id: "right-bottom",
        position: positions.get("right-bottom")!,
        data: {
          list: ["[CLAUDE_CODE_EDIT] 调用"],
        },
        type: "CollaborationSideNode",
      },
    );
  }

  return nodes;
};

// ========== 获取连接线 ==========
const getEdges = (showSideNodes: boolean = false) => {
  const edges: Edge[] = [
    // 主流程连接线
    {
      id: "e1-2",
      source: "n1",
      target: "n2",
      sourceHandle: "bottom",
      targetHandle: "top",
      type: "smoothstep",
      style: { stroke: "#939698", strokeWidth: 2 },
      markerEnd: { type: "arrow", color: "#939698" },
    },
    {
      id: "e2-3",
      source: "n2",
      target: "n3",
      sourceHandle: "bottom",
      targetHandle: "top",
      type: "smoothstep",
      style: { stroke: "#939698", strokeWidth: 2 },
      markerEnd: { type: "arrow", color: "#939698" },
    },
    {
      id: "e3-4",
      source: "n3",
      target: "n4",
      sourceHandle: "bottom",
      targetHandle: "top",
      type: "smoothstep",
      style: { stroke: "#939698", strokeWidth: 2 },
      markerEnd: { type: "arrow", color: "#939698" },
    },
  ];

  // 只在展开时添加侧边连接线
  if (showSideNodes) {
    edges.push(
      {
        id: "left-top-to-4",
        source: "left-top",
        sourceHandle: "bottom",
        target: "n4",
        targetHandle: "left",
        type: "default",
        style: { stroke: "#939698", strokeWidth: 2, strokeLinecap: "round" },
        markerEnd: { type: "arrow", color: "#939698" },
      },
      {
        id: "4-to-left-bottom",
        source: "n4",
        sourceHandle: "left-source",
        target: "left-bottom",
        targetHandle: "top",
        type: "default",
        style: { stroke: "#939698", strokeWidth: 2, strokeLinecap: "round" },
        markerEnd: { type: "arrow", color: "#939698" },
      },
      {
        id: "right-top-to-4",
        source: "right-top",
        sourceHandle: "bottom",
        target: "n4",
        targetHandle: "right",
        type: "default",
        style: { stroke: "#939698", strokeWidth: 2, strokeLinecap: "round" },
        markerEnd: { type: "arrow", color: "#939698" },
      },
      {
        id: "4-to-right-bottom",
        source: "n4",
        sourceHandle: "right-source",
        target: "right-bottom",
        targetHandle: "top",
        type: "default",
        style: { stroke: "#939698", strokeWidth: 2, strokeLinecap: "round" },
        markerEnd: { type: "arrow", color: "#939698" },
      },
    );
  }

  return edges;
};

// ========== 内部组件 ==========
const WorkTreeContent: React.FC = () => {
  const [isSideNodesVisible, setIsSideNodesVisible] = useState(false);
  const [nodes, setNodes, onNodesChange] = useNodesState(
    getInitialNodes(false),
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState(getEdges(false));
  const [isInitialized, setIsInitialized] = useState(false);
  const { fitView } = useReactFlow();

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges],
  );

  // 处理协作历史节点点击
  const handleCollaborationNodeClick = useCallback(() => {
    const newVisibility = !isSideNodesVisible;
    setIsSideNodesVisible(newVisibility);

    // 更新节点和边
    setNodes(getInitialNodes(newVisibility));
    setEdges(getEdges(newVisibility));

    // 重新调整视图
    setTimeout(() => {
      fitView({
        duration: 600,
        minZoom: 0.5,
        maxZoom: 1.5,
        padding: 0.1,
      });
    }, 50);
  }, [isSideNodesVisible, setNodes, setEdges, fitView]);

  // 初始化完成后执行 fitView
  useEffect(() => {
    if (!isInitialized) {
      const timer = setTimeout(() => {
        fitView({
          duration: 800,
          minZoom: 0.5,
          maxZoom: 1.5,
        });
        setIsInitialized(true);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isInitialized, fitView]);

  const defaultEdgeOptions = useMemo(
    () => ({
      animated: false,
      type: "straight" as const,
    }),
    [],
  );

  // 更新节点类型以传递点击处理函数
  const customNodeTypes = useMemo(
    () => ({
      ...nodeTypes,
      CollaborationHistoryNode: (props: NodeProps) => (
        <CollaborationHistoryNode
          {...props}
          onClick={handleCollaborationNodeClick}
          isExpanded={isSideNodesVisible}
        />
      ),
    }),
    [handleCollaborationNodeClick, isSideNodesVisible],
  );

  return (
    <div style={{ width: "100vw", height: "100vh" }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onConnect={onConnect}
        nodeTypes={customNodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        fitView={false}
        nodesConnectable={false}
        elementsSelectable={false}
        panOnScroll={true}
        zoomOnScroll={true}
        zoomOnDoubleClick={false}
        preventScrolling={true}
      />
    </div>
  );
};

// ========== 主组件 ==========
const WorkTree: React.FC = () => {
  return (
    <ReactFlowProvider>
      <WorkTreeContent />
    </ReactFlowProvider>
  );
};

export default WorkTree;
