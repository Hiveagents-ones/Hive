import { useCallback } from "react";
import { Layout, Card, Typography, Button, Avatar } from "antd";
import {
  ReactFlow,
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Handle,
  Position,
  ReactFlowProvider,
} from "@xyflow/react";
import { UserOutlined } from "@ant-design/icons";
import "@xyflow/react/dist/style.css";
import "antd/dist/reset.css";

import SineEdge from "./SineEdge";
import getNodeStyle from "./getNodeStyle";
import {
  initialNodesLeft,
  initialNodes,
  initialEdgesLeft,
  initialEdges,
} from "./FlowData";

const { Sider } = Layout;
const { Title, Text } = Typography;

export interface Message {
  id: string;
  type: "user" | "assistant";
  content: string;
}

export interface Requirement {
  id: string;
  content: string;
  type: "需求" | "交付标准";
  deliveryStandards?: string[];
}

export interface TeamFormTreeProps {
  // messages: Message[];
  // requirements: Requirement[];
  // projectId: number;
}

// 自定义节点组件：文本节点
const TextNode = ({ data }) => (
  <div>
    {/* 输出锚点（右侧，用于发起连线） */}
    <Handle
      type="source"
      position={Position.Bottom}
      style={{ visibility: "hidden" }}
    />
    {/* 输入锚点（左侧，用于接收连线） */}
    <Handle
      type="target"
      position={Position.Top}
      style={{ visibility: "hidden" }}
    />
    {data.label}
  </div>
);

// 自定义节点组件：卡片节点（智能体）
const CardNode = ({ data }) => (
  <Card
    style={{
      width: 400,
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
          style={{ marginLeft: "15px", color: "#C7FFFE", fontSize: "16px" }}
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
    <div className="marquee-link">想换一个Agent？点这里</div>
  </Card>
);
const CustomInput = () => (
  <>
    <div>Only connectable with B</div>
    <Handle type="source" position={Position.Right} />
  </>
);

const CustomNode = ({ id }) => (
  <>
    <Handle type="target" position={Position.Left} />
    <div>{id}</div>
    <Handle type="source" position={Position.Right} />
  </>
);
// 注册自定义节点
const nodeTypes = {
  text: TextNode,
  card: CardNode,
  custominput: CustomInput,
  customnode: CustomNode,
};

export function TeamFormTree({
  // messages,
  // requirements,
  // projectId,
}: TeamFormTreeProps) {
  // React Flow状态管理
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [nodesLeft, setNodesLeft, onNodesChangeLeft] =
    useNodesState(initialNodesLeft);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const [edgesLeft, setEdgesLeft, onEdgesChangeLeft] =
    useEdgesState(initialEdgesLeft);
  const onConnect = useCallback(
    (params: any) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  const edgeTypes = {
    "custom-edge": SineEdge,
    custom: SineEdge,
  };
  // 动态为节点添加样式
  const styledNodesLeft = nodesLeft.map((node) => ({
    ...node,
    style: getNodeStyle((node as any).level), // 读取自定义level属性
  }));
  const styledNodes = nodes.map((node) => ({
    ...node,
    style: getNodeStyle((node as any).level), // 读取自定义level属性
  }));
  return (
    <Layout
      style={{ width: "100vw", height: "100vh", backgroundColor: "#c9cfdeff" }}
    >
      {/* 左侧流程图区域（可拖拽编辑） */}
      <Sider
        width="50%"
        // style={{ backgroundColor: "#1e293b", padding: "16px" }}
      >
        <ReactFlowProvider>
          <ReactFlow
            nodes={styledNodesLeft}
            edges={edgesLeft}
            onNodesChange={onNodesChangeLeft}
            onEdgesChange={onEdgesChangeLeft}
            onConnect={onConnect}
            // defaultEdges={edgesLeft}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            // style={{ backgroundColor: "#1e293b", height: "calc(100vh - 32px)" }}
          >
            {/* <MiniMap style={{ backgroundColor: '#0f172a' }} nodeColor={(node) => node.type === 'card' ? '#3b82f6' : '#f59e0b'} /> */}
            <Controls />
            <Background
              color="#3e4754ff"
              gap={16}
              style={{ backgroundColor: "var( --color-bg-card)" }}
            />
          </ReactFlow>
        </ReactFlowProvider>
      </Sider>
      <Sider
        width="50%"
        // style={{ backgroundColor: "#1e293b", padding: "16px" }}
      >
        <ReactFlow
          nodes={styledNodes}
          edges={edges}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          nodeTypes={nodeTypes}
          fitView
          style={{ backgroundColor: "#1e293b", height: "calc(100vh - 32px)" }}
        >
          {/* <MiniMap style={{ backgroundColor: '#0f172a' }} nodeColor={(node) => node.type === 'card' ? '#3b82f6' : '#f59e0b'} /> */}
          <Controls />
          <Background
            color="#3e4754ff"
            gap={16}
            style={{ backgroundColor: "var( --color-bg-card)" }}
          />
        </ReactFlow>
      </Sider>
    </Layout>
  );
}

export default TeamFormTree;
