import React, { useCallback } from "react";
import { Layout, Typography, Card, Avatar, Button } from "antd";
import {
  ReactFlow,
  Controls,
  useNodesState,
  useEdgesState,
  addEdge,
  ReactFlowProvider,
  Handle,
  Position,
  useReactFlow,
} from "@xyflow/react";
import type { Edge, NodeTypes } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "antd/dist/reset.css";
import "./TeamFormTree.css";
import SineEdge from "./SineEdge";
import getNodeStyle from "./getNodeStyle";
import { UserOutlined } from "@ant-design/icons";
import { ShineBorder } from "@/components/ShineBorder/ShineBorder";
import {
  generateFlowNodesLeft,
  generateFlowNodes,
  generateFlowEdges,
  TextNode,
  BusinessNode,
} from "./FlowData";
const { Title, Text } = Typography;
export interface FlowNode {
  id: string;
  type: string;
  position: { x: number; y: number };
  data: { label: string | React.ReactNode };
  level?: number;
  flowId: string;
}
export interface TeamFormTreeProps {}

// 生成唯一节点ID
const generateNodeId = () => `node_${Math.random().toString(36).slice(2, 10)}`;

export function TeamFormTree({}: TeamFormTreeProps) {
  // 生成两个流程图的节点和连线
  const flow1Nodes = generateFlowNodesLeft("flow1", 400, 100);
  const flow2Nodes = generateFlowNodes("flow2", 1200, 100);
  const initialNodes = [...flow1Nodes, ...flow2Nodes];

  const flow1Edges = generateFlowEdges("flow1");
  const flow2Edges = generateFlowEdges("flow2");
  const initialEdges = [...flow1Edges, ...flow2Edges];
  // React Flow状态管理
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);

  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const onConnect = useCallback(
    (params: any) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  // 自定义节点组件：卡片节点（智能体）
  const CardNode = ({ data, id }: any) => {
    console.log("id", id);

    const { setNodes, getNodes } = useReactFlow();
    // 切换展开/收起状态
    const toggleExpand = useCallback(() => {
      setNodes((prevNodes) =>
        prevNodes.map((node) =>
          node.id === id
            ? {
                ...node,
                data: { ...node.data, isExpanded: !node.data.isExpanded },
              }
            : node
        )
      );
    }, [id, setNodes]);

    // 添加子节点
    const addChild = useCallback(() => {
      const childId = generateNodeId();
      const parentNode = getNodes().find((n: any) => n.id === id);
      if (!parentNode) return;

      // 新增子节点
      const newChild = {
        id: childId,
        type: "treeNode",
        data: { label: "expand ▼", isExpanded: false, parentId: id },
        position: {
          x: parentNode.position.x + (Math.random() > 0.5 ? -180 : 180),
          y: parentNode.position.y + 160,
        },
      };

      // 新增父子边
      const newEdge: Edge = {
        id: `edge_${id}_${childId}`,
        source: id,
        target: childId,
        type: "bezier",
      };

      setNodes((prev) => [...prev, newChild]);
      setEdges((prev: any) => [...prev, newEdge]);
    }, [id, setNodes]);

    return (
      <div className="left-card">
        {data.title === "专属智能体" && (
          <ShineBorder
            borderWidth={3}
            shineColor={["#04FFFE", "#2AC870"]}
            style={{ borderRadius: "30px" }}
          />
        )}
        <Card
          style={{
            width: "26.875rem",
            backgroundColor: "rgb(0, 72, 73)",
            borderColor: "rgb(0, 72, 73)",
            // color: "#fff",
          }}
        >
          <Handle
            type="source"
            position={Position.Bottom}
            style={{ visibility: "hidden" }}
          />
          <Handle
            type="target"
            position={Position.Top}
            style={{ visibility: "hidden" }}
          />
          {/* 卡片内容 */}
          <div style={{ display: "flex", justifyContent: "flex-start" }}>
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: "50%",
                // backgroundColor: "#f59e0b",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {/* <Text style={{ color: "#000", fontWeight: "bold" }}>{data.avatar}</Text> */}

              {data.avatar ? (
                <img src={data.avatar}></img>
              ) : (
                <Avatar
                  style={{ backgroundColor: "#87d068" }}
                  icon={<UserOutlined />}
                />
              )}
            </div>
            <div>
              <Title
                level={5}
                style={{
                  marginLeft: "15px",
                  color: "#C7FFFE",
                  fontSize: "16px",
                }}
              >
                {data.title}
              </Title>
            </div>
            <div>
              <Text style={{ color: "#94a3b8", marginLeft: "30px" }}>
                {data.price}
              </Text>
            </div>
          </div>
          <div style={{ display: "flex" }}>
            <span className="gradient-line"></span>
            {data.content ? (
              <Text style={{ color: "#94a3b8", marginTop: "10px" }}>
                {data.content}
              </Text>
            ) : (
              <div className="container-str">
                <Button className="custom-btn-str">任务分配</Button>
                <Button className="custom-btn-str">协调调度</Button>
                <Button className="custom-btn-str">任务分配</Button>
                <Button className="custom-btn-str">协调调度</Button>
                <Button className="custom-btn-str">协调调度</Button>
              </div>
            )}
          </div>
          {/* <Divider style={{ margin: "12px 0", backgroundColor: "#334155" }} /> */}
          <div style={{ display: "flex", justifyContent: "center" }}>
            <Button className="marquee-btn" onClick={toggleExpand}>
              {data.buttonText}
            </Button>
          </div>
          <div className="marquee-link">想换一个Agent？点这里</div>
        </Card>
      </div>
    );
  };

  // 注册自定义节点
  const nodeTypes: NodeTypes = {
    text: TextNode,
    card: CardNode,
    business: BusinessNode,
  };
  const edgeTypes = {
    "custom-edge": SineEdge,
    custom: SineEdge,
  };
  // 动态为节点添加样式
  const styledNodes = nodes.map((node) => ({
    ...node,
    style: getNodeStyle((node as any).level), // 读取自定义level属性
  }));
  return (
    <Layout
      style={{ width: "100vw", height: "100vh", backgroundColor: "#c9cfdeff" }}
    >
      <div
        style={{
          width: "100vw",
          height: "100vh",
          background: "var( --color-bg-card)",
        }}
      >
        <ReactFlowProvider>
          <ReactFlow
            nodes={styledNodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            // onNodeDrag={handleNodeDrag}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            // panZoom={{ enabled: true, zoom: 0.8 }}
            style={{ background: "transparent" }}
          >
            {/* 背景网格（浅绿色） */}

            <Controls
            // style={{ background: "#1e293b", border: "1px solid #06b6d4" }}
            />
          </ReactFlow>
        </ReactFlowProvider>
      </div>
    </Layout>
  );
}

export default TeamFormTree;
