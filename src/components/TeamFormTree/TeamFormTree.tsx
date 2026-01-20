import React, { useCallback, useState, useRef } from "react";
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
import type { Edge, NodeTypes, NodeProps } from "@xyflow/react";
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
import type { CustomFlowNode } from "./FlowData";
import "@xyflow/react/dist/base.css";
import "@xyflow/react/dist/style.css";
const { Title, Text } = Typography;

export interface TeamFormTreeProps {}

export function TeamForm({}: TeamFormTreeProps) {
  // 生成两个流程图的节点和连线
  const flow1Nodes = generateFlowNodesLeft("flow1", 400, 100);
  const flow2Nodes = generateFlowNodes("flow2", 1200, 100);
  const initialNodes = [...flow1Nodes, ...flow2Nodes];
  const flow1Edges = generateFlowEdges("flow1");
  const flow2Edges = generateFlowEdges("flow2");
  const initialEdges = [...flow1Edges, ...flow2Edges];
  const [draggingNode, setDraggingNode] = useState<CustomFlowNode | null>(null);

  const dragTargetRef = useRef<string | null>(null);
  const [targetNode, setTargetNode] = useState<CustomFlowNode | null>(null);
  // React Flow状态管理
  const [nodes, setNodeList, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const onConnect = useCallback(
    (params: any) => setEdges((eds) => addEdge(params, eds)),
    [setEdges],
  );
  // 自定义父节点（智能体卡片）
  const ParentAgentNode: React.FC<NodeProps> = ({ id, data }: any) => {
    const { setNodes, setEdges, getNodes } = useReactFlow();
    // 点击“换一个Agent”生成子节点
    const handleMore = useCallback(() => {
      if (data.isExpanded) return;
      
      //  更新父节点为已展开状态
      setNodes((prev) =>
        prev.map((node) =>
          node.id === id
            ? { ...node, data: { ...node.data, isExpanded: true } }
            : node,
        ),
      );

      // 生成3个子节点
      const parentNode = getNodes().find((n) => n.id === id);
      if (!parentNode) return;
      const { x: parentX, y: parentY } = parentNode.position;

      const childNodes = [
        {
          id: `${id}-card1-1`,
          type: "card",
          data: {
            avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
            title: "1号智能体",
            price: "¥35-45/分钟",
            buttonText: "了解更多",
            parentNode: "1",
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
          position: {
            x: parentX - 500,
            y: parentY + 280,
          },
          isVisible: false,
          className: "custom-card-one",
        },
        {
          id: `${id}-card1-2`,
          type: "card",
          data: {
            avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
            title: "1号智能体",
            price: "¥35-45/分钟",
            buttonText: "了解更多",
            parentNode: "1",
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
          isVisible: false,
          className: "custom-card-one",
        },
        {
          id: `${id}-card1-3`,
          type: "card",
          data: {
            avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
            title: "1号智能体",
            price: "¥35-45/分钟",
            buttonText: "了解更多",
            parentNode: "1",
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
          position: {
            x: parentX + 500,
            y: parentY + 280,
          },
          isVisible: false,
          className: "custom-card-one",
        },
      ];

      //  生成父节点到子节点的虚线边
      const childEdges: Edge[] = childNodes.map((child: any) => ({
        id: `edge-${id}-${child.id}`,
        source: id,
        target: child.id,
        type: "custom",
        style: { stroke: "#4dd0e1", strokeWidth: 2, strokeDasharray: "5 5" },
      }));

      // 添加子节点和边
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
            borderRadius:'20px'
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

  // 注册自定义节点
  const nodeTypes: NodeTypes = {
    text: TextNode,
    card: ParentAgentNode,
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

  // 节点拖拽开始
  const onNodeDragStart = useCallback(
    (_event: React.MouseEvent, node: CustomFlowNode) => {
      setDraggingNode(node);
      // 标记当前节点为拖拽状态
      setNodeList((nds) =>
        nds.map((n) => ({
          ...n,
          data: {
            ...n.data,
            isExpanded: n.id === node.id,
          },
        })),
      );
    },
    [setNodeList],
  );
  // 节点拖拽过程中
  const onNodeDrag = useCallback(
    (event: React.MouseEvent, _node: CustomFlowNode) => {
      if (!draggingNode) return;

      // 获取鼠标位置
      const mousePosition = { x: event.clientX, y: event.clientY };

      // 检查鼠标下是否有其他节点
      const elementsAtMouse = document.elementsFromPoint(
        mousePosition.x,
        mousePosition.y,
      );
      const hoveredNodeElement = elementsAtMouse.find(
        (el) =>
          el.classList.contains("react-flow__node") &&
          el.getAttribute("data-id") !== draggingNode.id,
      );

      if (hoveredNodeElement) {
        const hoveredNodeId = hoveredNodeElement.getAttribute("data-id");
        const hoveredNode = nodes.find((n) => n.id === hoveredNodeId);

        if (hoveredNode && hoveredNode.id !== dragTargetRef.current) {
          dragTargetRef.current = hoveredNodeId;
          setTargetNode(hoveredNode);

          // 高亮目标节点
          setNodeList((nds) =>
            nds.map((n) => ({
              ...n,
              data: {
                ...n.data,
                isExpanded: n.id === draggingNode.id || n.id === hoveredNodeId,
              },
            })),
          );
        }
      } else if (dragTargetRef.current) {
        // 移出目标节点，取消高亮
        dragTargetRef.current = null;
        setTargetNode(null);
        setNodeList((nds) =>
          nds.map((n) => ({
            ...n,
            data: {
              ...n.data,
              isExpanded: n.id === draggingNode.id,
            },
          })),
        );
      }
    },
    [draggingNode, nodes, setNodeList],
  );
  // 节点拖拽结束 - 执行交换
  const onNodeDragStop = useCallback(() => {
    if (!draggingNode || !targetNode) return;
    if (draggingNode && targetNode) {
      // 交换节点位置
      setNodeList((nds) =>
        nds.map((n) => {
          if (n.id === draggingNode.id) {
            return {
              ...n,
              position: targetNode.position,
              data: { ...n.data, isExpanded: false },
            };
          }
          if (n.id === targetNode.id) {
            return {
              ...n,
              position: draggingNode.position,
              data: { ...n.data, isExpanded: false },
            };
          }
          return { ...n, data: { ...n.data, isExpanded: false } };
        }),
      );

      // 交换连接关系
      setEdges((eds) =>
        eds.map((edge) => {
          // console.log("edge", edge);
          // console.log("draggingNode", draggingNode);

          // 如果源节点是被交换的节点，更新源节点
          if (edge.source === draggingNode.id) {
            return { ...edge, source: targetNode.id };
          }
          if (edge.source === targetNode.id) {
            return { ...edge, source: draggingNode.id };
          }
          // 如果目标节点是被交换的节点，更新目标节点
          if (edge.target === draggingNode.id) {
            return { ...edge, target: targetNode.id };
          }
          if (edge.target === targetNode.id) {
            return { ...edge, target: draggingNode.id };
            //  return { ...edge, target: targetNode.id };
          }
          return edge;
        }),
      );
    } else {
      // 没有交换目标，重置状态
      setNodeList((nds) =>
        nds.map((n) => ({
          ...n,
          data: { ...n.data, isExpanded: false },
        })),
      );
    }

    // 重置状态
    setDraggingNode(null);
    setTargetNode(null);
    dragTargetRef.current = null;
  }, [draggingNode, targetNode, setNodeList, setEdges]);
  return (
    <ReactFlowProvider>
      <Layout
        style={{
          width: "100vw",
          height: "100vh",
          backgroundColor: "#c9cfdeff",
        }}
      >
        <div
          style={{
            width: "100vw",
            height: "100vh",
            background: "var( --color-bg-card)",
          }}
        >
          <ReactFlow
            nodes={styledNodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            onNodeDragStart={onNodeDragStart}
            onNodeDrag={onNodeDrag}
            onNodeDragStop={onNodeDragStop}
            // onNodeDragStop={onDragStop}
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
        </div>
      </Layout>
    </ReactFlowProvider>
  );
}
export const TeamFormTree = () => (
  <ReactFlowProvider>
    <div style={{ width: "100vw", height: "100vh" }}>
      <TeamForm />
    </div>
  </ReactFlowProvider>
);

export default TeamFormTree;
