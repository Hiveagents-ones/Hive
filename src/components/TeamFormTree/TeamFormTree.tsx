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
import "./TeamFormTree.css";
import SineEdge from "./SineEdge";
import getNodeStyle from "./getNodeStyle";

const { Sider } = Layout;
const { Title, Text } = Typography;
interface CustomFlowNode extends Node {
  flowId: string; // flow1/flow2 区分两个流程图
  level?: number;
  id: string;
  type: string;
}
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
// 6. 生成流程图节点数据（匹配截图中的两个流程图结构）
const generateFlowNodesLeft = (
  flowId: string,
  baseX: number,
  baseY: number
): CustomFlowNode[] => {
  return [
    // 根节点：团建策划需求展示
    {
      id: `${flowId}-root`,
      type: "text",
      position: { x: baseX, y: baseY },
      data: { label: "团建策划需求展示" },
      level: 1,
      flowId,
    },
    // 二级节点
    {
      id: `${flowId}-need-plan`,
      type: "text",
      position: { x: baseX - 320, y: baseY + 100 },
      data: { label: "需要活动方案" },
      level: 2,
      flowId,
    },
    {
      id: `${flowId}-budget`,
      type: "text",
      position: { x: baseX, y: baseY + 100 },
      data: { label: "预算与报价" },
      level: 2,
      flowId,
    },

    {
      id: `${flowId}-project-plan`,
      type: "text",
      position: { x: baseX + 320, y: baseY + 100 },
      data: { label: "餐饮与蛋糕" },
      level: 2,
      flowId,
    },
    // 三级节点
    {
      id: `${flowId}-activity-detail`,
      type: "business",
      position: { x: baseX - 385, y: baseY + 200 },
      data: { label: "活动项目说明与玩法介绍" },
      level: 3,
      flowId,
    },
    {
      id: `${flowId}-activity-detail1`,
      type: "business",
      position: { x: baseX - 220, y: baseY + 200 },
      data: { label: "年会仪式与领导发言节点安排" },
      level: 3,
      flowId,
    },
    {
      id: `${flowId}-budget-control`,
      type: "business",
      position: { x: baseX - 60, y: baseY + 200 },
      data: { label: "总预算控制在1.5-2万区间" },
      level: 3,
      flowId,
    },
    {
      id: `${flowId}-budget-control2`,
      type: "business",
      position: { x: baseX + 100, y: baseY + 200 },
      data: { label: "报价需基于真实市场区间，不虚高、不编造" },
      level: 3,
      flowId,
    },
    {
      id: `${flowId}-task-node`,
      type: "business",
      position: { x: baseX + 265, y: baseY + 200 },
      data: { label: "BBQ 食材数量充足，满足 50 人需求" },
      level: 3,
      flowId,
    },
    {
      id: `${flowId}-task-node2`,
      type: "business",
      position: { x: baseX + 430, y: baseY + 200 },
      data: { label: "蛋糕外观与公司年会场景匹配，具仪式感" },
      level: 3,
      flowId,
    },
  ];
};
const generateFlowNodes = (
  flowId: string,
  baseX: number,
  baseY: number
): CustomFlowNode[] => {
  return [
    // 根节点：团建策划需求展示
    {
      id: `${flowId}-root`,
      type: "text",
      position: { x: baseX + 200, y: baseY },
      data: { label: "A²" },
      level: 1,
      flowId,
    },
    // 二级节点

    {
      id: `${flowId}-catering`,
      type: "text",
      position: { x: baseX - 157.5, y: baseY + 100 },
      data: { label: "项目总策划" },
      flowId,
      level: 2,
    },
    {
      id: `${flowId}-project-plan`,
      type: "text",
      position: { x: baseX + 550, y: baseY + 100 },
      data: { label: "物料设计" },
      level: 2,
      flowId,
    },
    // 三级节点

    {
      id: `${flowId}-bbq`,
      type: "text",
      position: { x: baseX - 157.5, y: baseY + 200 },
      data: {
        label: (
          <div className="container">
            <Button className="custom-btn">任务分配</Button>
            <Button className="custom-btn">协调调度</Button>
            <Button className="custom-btn">任务分配</Button>
            <Button className="custom-btn">协调调度</Button>
          </div>
        ),
      },
      level: 3,
      flowId,
    },
    {
      id: `${flowId}-task-node`,
      type: "text",
      position: { x: baseX + 550, y: baseY + 200 },
      data: {
        label: (
          <div className="container">
            <Button className="custom-btn">任务分配</Button>
            <Button className="custom-btn">协调调度</Button>
            <Button className="custom-btn">任务分配</Button>
            <Button className="custom-btn">协调调度</Button>
          </div>
        ),
      },
      level: 3,
      flowId,
    },
    // 智能体节点
    // 底部卡片节点
    {
      id: `${flowId}-card1`,
      type: "card",
      position: { x: baseX - 261.5, y: baseY + 340 },
      data: {
        avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
        title: "1号智能体",
        price: "¥35-45/分钟",
        buttonText: "了解更多",
      },
      // data: {
      //   label: "1号智能体\n负责主题、定风格、出创意方案",
      //   type: "card",
      // },
      level: 5,
      flowId,
    },
    {
      id: `${flowId}-card2`,
      type: "card",
      position: { x: baseX + 446, y: baseY + 340 },
      data: {
        avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
        title: "1号智能体",
        price: "¥35-45/分钟",
        buttonText: "了解更多",
      },
      level: 5,
      flowId,
    },
    // {
    //   id: `${flowId}-card3`,
    //   type: "business",
    //   position: { x: baseX + 600, y: baseY + 320 },
    //   data: {
    //     label: "1号智能体\n负责主题、定风格、出创意方案",
    //     type: "card",
    //   },
    //   level: 5,
    //   flowId,
    // },
  ];
};

// 7. 生成流程图连线数据
const generateFlowEdges = (flowId: string) => {
  return [
    // 根节点到二级节点
    {
      id: `${flowId}-root-need-plan`,
      source: `${flowId}-root`,
      target: `${flowId}-need-plan`,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-root-budget`,
      source: `${flowId}-root`,
      target: `${flowId}-budget`,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-root-catering`,
      source: `${flowId}-root`,
      target: `${flowId}-catering`,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-root-project-plan`,
      source: `${flowId}-root`,
      target: `${flowId}-project-plan`,
      type: "custom",
      flowId,
    },

    // 二级节点到三级节点
    {
      id: `${flowId}-need-plan-detail`,
      source: `${flowId}-need-plan`,
      target: `${flowId}-activity-detail`,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-need-plan-detail1`,
      source: `${flowId}-need-plan`,
      target: `${flowId}-activity-detail1`,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-budget-control`,
      source: `${flowId}-budget`,
      target: `${flowId}-budget-control`,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-budget-control2`,
      source: `${flowId}-budget`,
      target: `${flowId}-budget-control2`,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-catering-bbq`,
      source: `${flowId}-catering`,
      target: `${flowId}-bbq`,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-project-plan-task`,
      source: `${flowId}-project-plan`,
      target: `${flowId}-task-node`,
      type: "custom",
      flowId,
    },
    // 三级节点到智能体
    {
      id: `${flowId}-task-agent`,
      source: `${flowId}-task-node`,
      target: `${flowId}-agent1`,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-task-node2`,
      source: `${flowId}-project-plan`,
      target: `${flowId}-task-node2`,
      type: "custom",
      flowId,
    },
    // 智能体到底部卡片
    {
      id: `${flowId}-agent-card1`,
      source: `${flowId}-bbq`,
      target: `${flowId}-card1`,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-agent-card2`,
      source: `${flowId}-task-node`,
      target: `${flowId}-card2`,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-agent-card3`,
      source: `${flowId}-agent1`,
      target: `${flowId}-card3`,
      type: "custom",
      flowId,
    },
  ];
};

// 自定义节点组件：文本节点
const TextNode = ({ data }) => (
  <div
    style={{
      width: "192px",
      borderRadius: "50px",
      fontSize: "20px",
      textAlign: "center",
    }}
  >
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
const BusinessNode = ({ data }) => (
  <div style={{ width: "128px", fontSize: "16px", padding: "5px" }}>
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
  business: BusinessNode,
};

export function TeamFormTree({}: // messages,
// requirements,
// projectId,
TeamFormTreeProps) {
  // 生成两个流程图的节点和连线
  const flow1Nodes = generateFlowNodesLeft("flow1", 400, 100);
  const flow2Nodes = generateFlowNodes("flow2", 1200, 100);
  const initialNodes = [...flow1Nodes, ...flow2Nodes];

  const flow1Edges = generateFlowEdges("flow1");
  const flow2Edges = generateFlowEdges("flow2");
  const initialEdges = [...flow1Edges, ...flow2Edges];
  // React Flow状态管理
  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  // const [nodesLeft, setNodesLeft, onNodesChangeLeft] =
  //   useNodesState(initialNodesLeft);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  // const [edgesLeft, setEdgesLeft, onEdgesChangeLeft] =
  //   useEdgesState(initialEdgesLeft);
  const onConnect = useCallback(
    (params: any) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  const edgeTypes = {
    "custom-edge": SineEdge,
    custom: SineEdge,
  };
  // 动态为节点添加样式
  // const styledNodesLeft = nodesLeft.map((node) => ({
  //   ...node,
  //   style: getNodeStyle((node as any).level), // 读取自定义level属性
  // }));
  const styledNodes = nodes.map((node) => ({
    ...node,
    style: getNodeStyle((node as any).level), // 读取自定义level属性
  }));
  return (
    <Layout
      style={{ width: "100vw", height: "100vh", backgroundColor: "#c9cfdeff" }}
    >
      {/* 左侧流程图区域（可拖拽编辑） */}
      {/* <Sider
        width="50%"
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
          >
            <MiniMap style={{ backgroundColor: '#0f172a' }} nodeColor={(node) => node.type === 'card' ? '#3b82f6' : '#f59e0b'} />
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
        style={{ backgroundColor: "#1e293b", padding: "16px" }}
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
          <MiniMap style={{ backgroundColor: '#0f172a' }} nodeColor={(node) => node.type === 'card' ? '#3b82f6' : '#f59e0b'} />
          <Controls />
          <Background
            color="#3e4754ff"
            gap={16}
            style={{ backgroundColor: "var( --color-bg-card)" }}
          />
        </ReactFlow>
      </Sider> */}
      <div style={{ width: "100vw", height: "100vh", background: "#fff" }}>
        <ReactFlowProvider>
          <ReactFlow
            nodes={styledNodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            // onConnect={handleConnect}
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
