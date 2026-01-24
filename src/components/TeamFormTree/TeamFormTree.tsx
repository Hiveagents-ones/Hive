import React, { useCallback, useState, useRef, useEffect } from "react";
import { useLocation } from "react-router-dom";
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
  TextNode,
  BusinessNode,
  generateDynamicLeftNodes,
  generateDynamicRightNodes,
  generateDynamicLeftEdges,
  generateDynamicRightEdges,
} from "./FlowData";
import type { CustomFlowNode, Requirement } from "./FlowData";
import { projectApi } from "@/api";
import type { RoleSuggestion } from "@/api";
import treeIcon from "../../assets/treeIcon.png";
import "@xyflow/react/dist/base.css";
import "@xyflow/react/dist/style.css";
const { Title, Text } = Typography;

export interface TeamFormTreeProps {}
export function TeamForm({}: TeamFormTreeProps) {
  const location = useLocation();
  const { messages, requirements, conversationId } = (location.state || {}) as {
    messages?: any[];
    requirements?: Requirement[];
    conversationId?: number | null;
  };

  // API 状态
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [projectId, setProjectId] = useState<number | null>(null);
  const [roleSuggestions, setRoleSuggestions] = useState<RoleSuggestion[]>([]);

  // 拖拽状态
  const [draggingNode, setDraggingNode] = useState<CustomFlowNode | null>(null);
  const dragTargetRef = useRef<string>(null);
  const [targetNode, setTargetNode] = useState<CustomFlowNode | null>(null);

  // React Flow 状态管理（初始化为空，API 成功后填充）
  const [nodes, setNodeList, onNodesChange] = useNodesState<CustomFlowNode>([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const onConnect = useCallback(
    (params: any) => setEdges((eds) => addEdge(params, eds)),
    [setEdges],
  );

  const [isSunLoding, setIsSunLoding] = useState<boolean>(true);

  // 加载 API 数据
  const fetchData = useCallback(async () => {
    if (!requirements || requirements.length === 0) {
      setError("未获取到需求数据，请返回首页重新输入需求");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError(null);

      // 1. 创建项目（不绑定 mainConversation，留到启动执行时再关联）
      const project = await projectApi.createProject({
        name: `项目 ${Date.now()}`,
        description: requirements.map((r) => r.content).join("\n"),
        phase: "team_building",
      });
      setProjectId(project.id);

      // 2. 获取 Agent 推荐
      const response = await projectApi.suggestAgentsEnhanced(project.id, {
        requirements: requirements.map((req) => ({
          id: String(req.id),
          content: req.content,
        })),
      });

      setRoleSuggestions(response.suggestions);

      // 3. 生成节点和边
      const leftNodes = generateDynamicLeftNodes("flow1", 400, 100, requirements);
      const rightNodes = generateDynamicRightNodes("flow2", 1200, 100, response.suggestions);
      const leftEdges = generateDynamicLeftEdges("flow1", requirements);
      const rightEdges = generateDynamicRightEdges("flow2", response.suggestions);

      setNodeList([...leftNodes, ...rightNodes]);
      setEdges([...leftEdges, ...rightEdges]);
      setLoading(false);

      // 专属智能体 loading 效果
      setTimeout(() => {
        setIsSunLoding(false);
      }, 4000);
    } catch (err: any) {
      setError(err?.message || "加载失败，请重试");
      setLoading(false);
    }
  }, [requirements, setNodeList, setEdges]);

  useEffect(() => {
    fetchData();
  }, []);

  // 自定义父节点（智能体卡片）
  const ParentAgentNode: React.FC<NodeProps> = ({ id, data }: any) => {
    const { setNodes, setEdges: setEdgesFlow, getNodes } = useReactFlow();

    // 点击"换一个Agent"调用 rankAgents API
    const handleMore = useCallback(async () => {
      if (data.isExpanded) return;

      // 更新父节点为已展开状态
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

      const parentNode = getNodes().find((n) => n.id === id);
      if (!parentNode) return;
      const { x: parentX, y: parentY } = parentNode.position;

      // 从节点 data 获取角色信息
      const role = data._role as string;
      const suggestion = data._roleSuggestion as RoleSuggestion | undefined;

      if (!projectId || !role) {
        // 无法调用 API，使用默认占位子节点
        const fallbackChildren = [0, 1, 2].map((i) => ({
          id: `${id}-child-${i}`,
          type: "card",
          data: {
            avatar: "",
            title: `候选 Agent ${i + 1}`,
            price: "",
            buttonText: "了解更多",
            parentNode: "1",
            hasChild: false,
            isExpanded: false,
            parentId: id,
          },
          level: 5,
          position: { x: parentX + (i - 1) * 500, y: parentY + 280 },
          originalPosition: { x: parentX + (i - 1) * 500, y: parentY + 280 },
          isVisible: false,
          className: "custom-card-one",
        }));

        const fallbackEdges: Edge[] = fallbackChildren.map((child) => ({
          id: `edge-${id}-${child.id}`,
          source: id,
          target: child.id,
          type: "custom",
          style: {
            stroke: "var(--color-bg-flow-conn)",
            strokeWidth: 2,
            strokeDasharray: "5 5",
          },
        }));

        setNodes((prev) => [...prev, ...fallbackChildren]);
        setEdgesFlow((prev) => [...prev, ...fallbackEdges]);
        return;
      }

      try {
        const response = await projectApi.rankAgents(projectId, {
          role,
          skills: suggestion?.metasoAgent.skills,
          domains: suggestion?.metasoAgent.domains,
          metasoSpec: suggestion?.metasoAgent,
          limit: 3,
        });

        const candidates = response.candidates;

        const childNodes = candidates.map((candidate, i) => ({
          id: `${id}-child-${i}`,
          type: "card",
          data: {
            avatar: candidate.avatar || "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
            title: candidate.name,
            price: candidate.costPerMin
              ? `¥${candidate.costPerMin}/分钟`
              : candidate.totalScore
                ? `评分: ${candidate.totalScore.toFixed(1)}`
                : "",
            buttonText: "了解更多",
            parentNode: "1",
            content: candidate.detail ? (
              <div>{candidate.detail}</div>
            ) : candidate.duty && candidate.duty !== candidate.name ? (
              <div>{candidate.duty}</div>
            ) : undefined,
            hasChild: false,
            isExpanded: false,
            desc: candidate.detail || candidate.duty,
            parentId: id,
          },
          level: 5,
          position: {
            x: parentX + (i - 1) * 500,
            y: parentY + 280,
          },
          originalPosition: {
            x: parentX + (i - 1) * 500,
            y: parentY + 280,
          },
          isVisible: false,
          className: "custom-card-one",
        }));

        const childEdges: Edge[] = childNodes.map((child) => ({
          id: `edge-${id}-${child.id}`,
          source: id,
          target: child.id,
          type: "custom",
          style: {
            stroke: "var(--color-bg-flow-conn)",
            strokeWidth: 2,
            strokeDasharray: "5 5",
          },
        }));

        setNodes((prev) => [...prev, ...childNodes]);
        setEdgesFlow((prev) => [...prev, ...childEdges]);
      } catch {
        // API 失败时使用占位节点
        const fallbackChildren = [0, 1, 2].map((i) => ({
          id: `${id}-child-${i}`,
          type: "card",
          data: {
            avatar: "",
            title: `候选 Agent ${i + 1}`,
            price: "",
            buttonText: "了解更多",
            parentNode: "1",
            hasChild: false,
            isExpanded: false,
            parentId: id,
          },
          level: 5,
          position: { x: parentX + (i - 1) * 500, y: parentY + 280 },
          originalPosition: { x: parentX + (i - 1) * 500, y: parentY + 280 },
          isVisible: false,
          className: "custom-card-one",
        }));

        const fallbackEdges: Edge[] = fallbackChildren.map((child) => ({
          id: `edge-${id}-${child.id}`,
          source: id,
          target: child.id,
          type: "custom",
          style: {
            stroke: "var(--color-bg-flow-conn)",
            strokeWidth: 2,
            strokeDasharray: "5 5",
          },
        }));

        setNodes((prev) => [...prev, ...fallbackChildren]);
        setEdgesFlow((prev) => [...prev, ...fallbackEdges]);
      }
    }, [id, data.isExpanded, data._role, data._roleSuggestion, setNodes, setEdgesFlow, getNodes, projectId]);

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
                    {(data._roleSuggestion?.metasoAgent?.skills || []).slice(0, 5).map((skill: string, idx: number) => (
                      <Button
                        key={idx}
                        className={`btn-str ${
                          data.title === "专属智能体"
                            ? "exclussive-btn-str"
                            : "custom-btn-str"
                        }`}
                      >
                        {skill}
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
    style: getNodeStyle((node as any).level),
  }));

  // 节点拖拽开始
  const onNodeDragStart = useCallback(
    (_event: React.MouseEvent, node: CustomFlowNode) => {
      setDraggingNode(node);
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

      const mousePosition = { x: event.clientX, y: event.clientY };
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
                ...n,
                position: safeOriginalPosition,
                data: {
                  ...n.data,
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
        return;
      }

      if (draggingNode && targetNode) {
        setNodeList((nds) =>
          nds.map((n) => {
            if (n.id === draggingNode?.id) {
              return {
                ...n,
                position: targetNode.position,
                data: { ...n.data, isExpanded: true, hasChild: true },
                className: "custom-card-border",
                level: 4,
              };
            }
            if (n.id === targetNode.id) {
              return {
                ...n,
                position: draggingNode.position,
                data: { ...n.data, isExpanded: false, hasChild: false },
                className: "custom-card-one ",
                level: 5,
              };
            }
            return n;
          }),
        );

        setEdges((eds) =>
          eds.map((edge) => {
            if (edge.source === draggingNode.id) {
              return { ...edge, source: targetNode.id };
            }
            if (edge.source === targetNode.id) {
              return { ...edge, source: draggingNode.id };
            }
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

      setDraggingNode(null);
      setTargetNode(null);
      dragTargetRef.current = null;
    },
    [draggingNode, targetNode, setNodeList, setEdges],
  );

  const connectionLineStyle = {
    stroke: '#34D399',
    strokeWidth: 20,
  };

  // Loading 状态
  if (loading) {
    return (
      <Layout
        style={{
          width: "100vw",
          height: "100vh",
          backgroundColor: "var(--color-bg-card)",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
              height: "4rem",
              width: "4rem",
              margin: "0 auto 20px",
            }}
          >
            <SunLoading />
          </div>
          <Text style={{ color: "#C7FFFE", fontSize: "16px" }}>
            正在为您组建最佳团队...
          </Text>
        </div>
      </Layout>
    );
  }

  // Error 状态
  if (error) {
    return (
      <Layout
        style={{
          width: "100vw",
          height: "100vh",
          backgroundColor: "var(--color-bg-card)",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
        }}
      >
        <div style={{ textAlign: "center" }}>
          <Text style={{ color: "#ff6b6b", fontSize: "16px", display: "block", marginBottom: "16px" }}>
            {error}
          </Text>
          <Button type="primary" onClick={fetchData}>
            重试
          </Button>
        </div>
      </Layout>
    );
  }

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
            <Controls />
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
