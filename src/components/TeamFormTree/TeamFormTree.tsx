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
  const CardNode: React.FC<NodeProps<AgentNodeData>> = ({ id, data }: any) => {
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
            <Button className="marquee-btn">{data.buttonText}</Button>
          </div>
          <div className="marquee-link" >
            想换一个Agent？点这里
          </div>
        </Card>
      </div>
    );
  };
  // 自定义父节点（智能体卡片）
  const ParentAgentNode: React.FC<NodeProps<AgentNodeData>> = ({
    id,
    data,
  }: any) => {
    const { setNodes, setEdges, getNodes } = useReactFlow();

    // 点击“了解更多”生成子节点
    const handleMore = useCallback(() => {
      if (data.isExpanded) return;

      // 1. 更新父节点为已展开状态
      setNodes((prev) =>
        prev.map((node) =>
          node.id === id
            ? { ...node, data: { ...node.data, isExpanded: true } }
            : node
        )
      );

      // 2. 生成3个子节点
      const parentNode = getNodes().find((n) => n.id === id);
      if (!parentNode) return;
      const { x: parentX, y: parentY } = parentNode.position;

      const childNodes: Node<AgentNodeData>[] = [
        {
          id: `${id}-card1`,
          type: "card",
          data: {
            avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
            title: "1号智能体",
            price: "¥35-45/分钟",
            buttonText: "了解更多",
            content: (
              <div>
                负责想主题、定风格、出创意方案。
                <br />
                当你不知道活动该怎么设计时，它会先帮你把方向想清楚。
              </div>
            ),
            hasChild: true,
            isExpanded: false,
            desc: "负责想主题、定风格、出创意方案。当你不知道活动该怎么设计时，它会先帮你把方向想清楚。",
            parentId: id,
          },
          position: { x: parentX - 500, y: parentY + 280 },
        },
        {
          id: `${id}-child-2`,
          type: "card",
               data: {
            avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
            title: "1号智能体",
            price: "¥35-45/分钟",
            buttonText: "了解更多",
            content: (
              <div>
                负责想主题、定风格、出创意方案。
                <br />
                当你不知道活动该怎么设计时，它会先帮你把方向想清楚。
              </div>
            ),
            hasChild: true,
            isExpanded: false,
            desc: "负责想主题、定风格、出创意方案。当你不知道活动该怎么设计时，它会先帮你把方向想清楚。",
            parentId: id,
          },
          position: { x: parentX, y: parentY + 280 },
        },
        {
          id: `${id}-child-3`,
          type: "card",
         data: {
            avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
            title: "1号智能体",
            price: "¥35-45/分钟",
            buttonText: "了解更多",
            content: (
              <div>
                负责想主题、定风格、出创意方案。
                <br />
                当你不知道活动该怎么设计时，它会先帮你把方向想清楚。
              </div>
            ),
            hasChild: true,
            isExpanded: false,
            desc: "负责想主题、定风格、出创意方案。当你不知道活动该怎么设计时，它会先帮你把方向想清楚。",
            parentId: id,
          },
          position: { x: parentX + 500, y: parentY + 280 },
        },
      ];

      // 3. 生成父节点到子节点的虚线边
      const childEdges: Edge[] = childNodes.map((child) => ({
        id: `edge-${id}-${child.id}`,
        source: id,
        target: child.id,
        type: "custom",
        style: { stroke: "#4dd0e1", strokeWidth: 2, strokeDasharray: "5 5" },
      }));

      // 4. 添加子节点和边
      setNodes((prev) => [...prev, ...childNodes]);
      setEdges((prev) => [...prev, ...childEdges]);
    }, [id, data.isExpanded, setNodes, setEdges]);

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
            <Button className="marquee-btn">{data.buttonText}</Button>
          </div>
           <div className="marquee-link" onClick={handleMore}>
            想换一个Agent？点这里
          </div>
        </Card>
       
          
      </div>
    );
  };

  // 自定义子节点
  const ChildAgentNode: React.FC<NodeProps<AgentNodeData>> = ({ data }) => {
    return (
      <div
        style={{
          width: 360,
          height: 160,
          background: "#0a2a2a",
          border: "1px solid #00ffd5",
          borderRadius: 8,
          padding: 12,
          color: "#fff",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div
            style={{
              width: 32,
              height: 32,
              borderRadius: "50%",
              background: "#00ffd5",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              color: "#000",
              fontSize: 12,
              fontWeight: "bold",
            }}
          >
            🤖
          </div>
          <div>
            <div style={{ fontSize: 16, fontWeight: 600 }}>{data.label}</div>
            <div style={{ color: "#00ffd5", fontSize: 12 }}>{data.price}</div>
          </div>
        </div>
        <div style={{ fontSize: 12, lineHeight: 1.4, color: "#ccc" }}>
          {data.desc}
        </div>
        <button
          style={{
            alignSelf: "center",
            padding: "6px 16px",
            background: "rgba(0, 255, 213, 0.1)",
            color: "#00ffd5",
            border: "1px solid #00ffd5",
            borderRadius: 6,
            cursor: "pointer",
            fontSize: 12,
          }}
        >
          了解更多
        </button>
      </div>
    );
  };
  // 注册自定义节点
  const nodeTypes: NodeTypes = {
    text: TextNode,
    card: ParentAgentNode,
    // card: CardNode,
    business: BusinessNode,
    //   parentAgent: ParentAgentNode,
    // childAgent: ChildAgentNode,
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
