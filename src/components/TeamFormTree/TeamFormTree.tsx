import React, { useCallback, useState, useRef, useEffect } from "react";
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
  MarkerType,
  ConnectionLineType
} from "@xyflow/react";
import type { Edge, NodeTypes, NodeProps } from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import "antd/dist/reset.css";
import "./TeamFormTree.css";
import SineEdge from "./SineEdge";
import getNodeStyle from "./getNodeStyle";
import { UserOutlined } from "@ant-design/icons";
import { ShineBorder } from "@/components/ShineBorder/ShineBorder";
import { SunLoading } from "@/components/SunLoading";
import {
  generateFlowNodesLeft,
  generateFlowNodes,
  generateFlowEdges,
  TextNode,
  BusinessNode,
} from "./FlowData";
import type { CustomFlowNode } from "./FlowData";
import treeIcon from "../../assets/treeIcon.png";
import "@xyflow/react/dist/base.css";
import "@xyflow/react/dist/style.css";
const { Title, Text } = Typography;

const butTextData = "任务分配";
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
  const dragTargetRef = useRef<string>(null);
  const [targetNode, setTargetNode] = useState<CustomFlowNode | null>(null);
  // React Flow状态管理
  const [nodes, setNodeList, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
  const onConnect = useCallback(
    (params: any) => setEdges((eds) => addEdge(params, eds)),
    [setEdges],
  );
  const [isSunLoding, setIsSunLoding] = useState<boolean>(true);
  useEffect(() => {
    setTimeout(() => {
      setIsSunLoding(false);
    }, 4000);
  }, [isSunLoding]);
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
            ? {
                ...node,
                data: { ...node.data, isExpanded: true },
                className: "custom-card-border",
              }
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
            title: "2-0号智能体",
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
            hasChild: false,
            isExpanded: false,

            desc: "负责想主题、定风格、出创意方案。当你不知道活动该怎么设计时，它会先帮你把方向想清楚。",
            parentId: id,
          },
          level: 5,
          position: {
            x: parentX - 500,
            y: parentY + 280,
          },
          originalPosition: {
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
            title: "2-1号智能体",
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
            hasChild: false,
            isExpanded: false,
            desc: "负责想主题、定风格、出创意方案。当你不知道活动该怎么设计时，它会先帮你把方向想清楚。",
            parentId: id,
          },
          level: 5,
          position: { x: parentX, y: parentY + 280 },
          originalPosition: { x: parentX, y: parentY + 280 },
          isVisible: false,
          className: "custom-card-one",
        },
        {
          id: `${id}-card1-3`,
          type: "card",
          data: {
            avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
            title: "2-2号智能体",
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
            hasChild: false,
            isExpanded: false,
            desc: "负责想主题、定风格、出创意方案。当你不知道活动该怎么设计时，它会先帮你把方向想清楚。",
            parentId: id,
          },
          level: 5,
          position: {
            x: parentX + 500,
            y: parentY + 280,
          },
          originalPosition: {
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
        // id: child.id,
        source: id,
        target: child.id,
        type: "custom",
        style: {
          stroke: "var(--color-bg-flow-conn)",
          strokeWidth: 2,
          strokeDasharray: "5 5",
          // animation:'dash 1s linear infinite'
        },
        //  animated: true,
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
            shineColor={["#bee21f", "#76c99b"]}
            style={{ borderRadius: "30px" }}
          />
        )}
        <Card
          style={{
            backgroundColor: "var( --color-bg-flow-three)",
            border: "none",
            borderRadius: "20px",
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
          <div
            style={{
              display: "flex",
              justifyContent:
                data.title === "专属智能体" ? "center" : "flex-start",
            }}
          >
            <div
              style={{
                width: 42,
                height: 42,
                borderRadius: "50%",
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
              {data.title === "专属智能体" ? (
                <div style={{ marginLeft: "-90px", color: "#C7FFFE" }}>
                  <br />{" "}
                  <img src={treeIcon} alt="Logo" className="tree-icon-image" />
                  <span className="tree-span">Powered By META SOTA</span>{" "}
                  <img src={treeIcon} alt="Logo" className="tree-icon-image" />
                </div>
              ) : (
                <Text style={{ color: "#94a3b8", marginLeft: "30px" }}>
                  {data.price}
                </Text>
              )}
            </div>
          </div>
          <div style={{ display: "flex" }}>
            <span className="gradient-line"> </span>

            {data.title === "专属智能体" && isSunLoding ? (
              <div>
                <div style={{color:'#C7FFFE'}}>
                  为了确保高质量的交付水平，我们将xxx part交由专属 agent.x完成。
                  <br />
                  制作密塔Agent需要时间，请耐心等候。
                </div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    height: "2.5rem",
                    width: "2.5rem",
                    margin: "20px auto 0px ",
                  }}
                >
                  <SunLoading />
                </div>
              </div>
            ) : (
              <div>
                {data.content ? (
                  <Text style={{ color: "#C7FFFE", marginTop: "10px" }}>
                    <div style={{marginTop:"10px"}}>{data.content}</div>
                  </Text>
                ) : (
                  <div className="container-str">
                    
                    {Array(5)
                      .fill(null)
                      .map(() => (
                        <Button
                          className={`btn-str ${
                            data.title === "专属智能体"
                              ? "exclussive-btn-str"
                              : "custom-btn-str"
                          }`}
                        >
                          {butTextData}
                        </Button>
                      ))}
                  </div>
                )}
                 <div style={{ display: "flex", justifyContent: "center", }}>
                    <Button className="marquee-btn">{data.buttonText}</Button>
                  </div>
                  {data.hasChild && (
                    <div className="marquee-link" onClick={handleMore}>
                      想换一个Agent？点这里
                    </div>
                  )}
                </div>
            )}
          </div>
          {/* <Divider style={{ margin: "12px 0", backgroundColor: "#334155" }} /> */}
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
      const hoveredNodeElement = Array.from(elementsAtMouse).find(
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

  const onNodeDragStop = useCallback(
    (_event: React.MouseEvent) => {
      if (draggingNode?.level === 5 && targetNode?.level === 5) {
        setNodeList((nds) =>
          nds.map((n) => {
            if (n.id === draggingNode?.id) {
              const safeOriginalPosition = n.originalPosition ?? n.position;
              return {
                ...n, // 保留所有原有字段
                position: safeOriginalPosition,
                data: {
                  ...n.data, // 保留原有 data 字段
                  isDragging: false,
                  isExpanded: false,
                },
              };
            }
            return {
              ...n,
              data: {
                ...n.data,
                isDragging: false,
                isExpanded: false,
              },
            };
          }),
        );
        return; // 直接返回，不执行后续交换
      }

      if (draggingNode && targetNode) {
        setNodeList((nds) =>
          nds.map((n) => {
            if (n.id === draggingNode?.id) {
              // 子节点变为父节点
              return {
                ...n,
                position: targetNode.position,
                data: { ...n.data, isExpanded: true, hasChild: true },
                className: "custom-card-border",
                level: 4,
              };
            }
            if (n.id === targetNode.id) {
              // 原来的父节点变为子节点
              return {
                ...n,
                position: draggingNode.position,
                data: { ...n.data, isExpanded: false, hasChild: false },
                className: "custom-card-one ",
                level: 5,
              };
            }

            return n;
            // return { ...n, data: { ...n.data, isExpanded: false } };
          }),
        );

        // 交换连接关系
        setEdges((eds) =>
          eds.map((edge) => {
            //更新以目标节点为源的连接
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
            }
            return edge;
          }),
        );
      }

      // 重置状态
      setDraggingNode(null);
      setTargetNode(null);
      dragTargetRef.current = null;
    },
    [draggingNode, targetNode, setNodeList, setEdges],
  );

  // 自定义连接线
  const connectionLineStyle = {
    stroke: '#34D399',
    strokeWidth: 20,
    
  };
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
             connectionLineStyle={connectionLineStyle}
             connectionLineType={ConnectionLineType.SmoothStep}
            onNodeDragStop={onNodeDragStop}
            nodeTypes={nodeTypes}
            edgeTypes={edgeTypes}
            fitView
            // panZoom={{ enabled: true, zoom: 0.8 }}
            style={{ background: "transparent" }}
             defaultEdgeOptions={{
                      type: 'custom',
                      style: {
                        stroke: '#3f3510',
                        strokeWidth: 2,
                      },
                      markerEnd: {
                        type: MarkerType.Arrow,
                        color: '#34D399',
                        width: 20,
                        height: 20,

                      },
                    }}
          >
            {/* 背景网格（浅绿色） */}

            <Controls
            // style={{ background: "#1e293b", border: "1px solid #06b6d4" }}
            />
          </ReactFlow>
        </div>
        <div
          style={{
            position: "absolute",
            top: 20,
            right: 20,
            background: "rgba(15, 23, 42, 0.8)",
            color: "#e2e8f0",
            padding: "16px",
            borderRadius: "8px",
            border: "1px solid #334155",
            fontSize: "14px",
            zIndex: 10,
          }}
        >
          <div style={{ fontWeight: "bold", marginBottom: "8px" }}>
            操作说明：
          </div>
          <div>1. 点击"想换一个Agent？点这里 "展开子节点</div>
          <div>2. 子节点拖拽到父节点位置可交换</div>
          <div>3. 拖拽空白区域移动画布</div>
          <div>4. 使用滚轮缩放</div>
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
