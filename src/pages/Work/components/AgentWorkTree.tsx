import { useEffect, useRef, useCallback, useState, useMemo } from "react";
import { Graph } from "@antv/x6";
import { register } from "@antv/x6-react-shape";
import "@antv/x6-react-shape";
import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import styles from "./AgentWorkTree.module.css";

// ========== 节点组件定义 ==========
// 通用节点基础组件
const BaseNodeComponent = ({ node, children }: any) => {
  const nodeRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (nodeRef.current && node?.id) {
      const height = nodeRef.current.offsetHeight;
      const event = new CustomEvent("nodeHeightReady", {
        detail: { id: node.id, height },
      });
      window.dispatchEvent(event);
    }
  }, [node?.id]);

  return <div ref={nodeRef}>{children}</div>;
};

// AG职位节点
const AgentTitleNode = ({ node }: any) => {
  const { title = "产品经理" } = node?.data || {};

  return (
    <BaseNodeComponent node={node}>
      <div className={styles.titleNodeContainer}>
        <div className={styles.nodeTitle}>{title}</div>
      </div>
    </BaseNodeComponent>
  );
};

// 思考历史节点
const ThinkHistoryNode = ({ node }: any) => {
  return (
    <BaseNodeComponent node={node}>
      <div className={styles.thinkHistoryContainer}>
        <div className={styles.thinkHistoryTitle}>思考历史</div>
        <div className={`${styles.nodeList} ${styles.thinkHistoryBorder}`}>
          <div className={styles.nodeItem}>
            <div className={styles.nodeItemDot}></div>
            <div className={styles.nodeItemContent}>
              崇明岛年会团建活动策划方案已创建完成!
            </div>
          </div>
        </div>
      </div>
    </BaseNodeComponent>
  );
};

// 操作历史节点
const OperationHistoryNode = ({ node }: any) => {
  return (
    <BaseNodeComponent node={node}>
      <div className={styles.operationHistoryContainer}>
        <div className={styles.operationHistoryTitle}>操作历史</div>
        <div className={`${styles.nodeList} ${styles.operationHistoryBorder}`}>
          <div className={styles.nodeItem}>
            <div className={styles.nodeItemDot}></div>
            <div className={styles.nodeItemContent}>
              [CLAUDE_CODE_EDIT] 调用
            </div>
          </div>
        </div>
      </div>
    </BaseNodeComponent>
  );
};

// 协作历史节点
const CollaborationHistoryNode = ({ node }: any) => {
  return (
    <BaseNodeComponent node={node}>
      <div className={styles.collaborationHistoryContainer}>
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
            <div className={styles.nodeItemContent}>
              [CLAUDE_CODE_EDIT] 调用
            </div>
          </div>
        </div>
      </div>
    </BaseNodeComponent>
  );
};

// 协作侧边节点（复用协作历史节点样式）
const CollaborationSideNode = ({ node }: any) => {
  return (
    <BaseNodeComponent node={node}>
      <div className={styles.collaborationHistoryContainer}>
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
            <div className={styles.nodeItemContent}>
              [CLAUDE_CODE_EDIT] 调用
            </div>
          </div>
        </div>
      </div>
    </BaseNodeComponent>
  );
};

// ========== 主要组件 ==========
const AgentWorkTree = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Graph | null>(null);
  const [isSideNodesVisible, setIsSideNodesVisible] = useState(false);
  const [nodeHeights, setNodeHeights] = useState<Record<string, number>>({});
  const [graphReady, setGraphReady] = useState(false);
  const renderLockRef = useRef(false);
  const mountRef = useRef(true);

  // 定义常量
  const NODE_WIDTHS = useMemo(
    () => ({
      AgentTitleNode: 150,
      ThinkHistoryNode: 300,
      OperationHistoryNode: 300,
      CollaborationHistoryNode: 300,
      CollaborationSideNode: 300,
    }),
    [],
  );

  const VERTICAL_SPACING = 60;
  const HORIZONTAL_SPACING = 80;

  // 节点注册 - 在组件外部或只执行一次
  const registerNodes = useCallback(() => {
    try {
      register({
        shape: "agent-title-node",
        width: NODE_WIDTHS.AgentTitleNode,
        height: 44,
        component: AgentTitleNode,
      });

      register({
        shape: "think-history-node",
        width: NODE_WIDTHS.ThinkHistoryNode,
        height: 155,
        component: ThinkHistoryNode,
      });

      register({
        shape: "operation-history-node",
        width: NODE_WIDTHS.OperationHistoryNode,
        height: 109,
        component: OperationHistoryNode,
      });

      register({
        shape: "collaboration-history-node",
        width: NODE_WIDTHS.CollaborationHistoryNode,
        height: 120,
        component: CollaborationHistoryNode,
      });

      register({
        shape: "collaboration-side-node",
        width: NODE_WIDTHS.CollaborationSideNode,
        height: 120,
        component: CollaborationSideNode,
      });
    } catch (error) {
      console.error("节点注册失败:", error);
    }
  }, [NODE_WIDTHS]);

  // 监听节点高度变化
  useEffect(() => {
    const handleNodeHeightReady = (event: CustomEvent) => {
      const { id, height } = event.detail;
      setNodeHeights((prev) => {
        if (prev[id] !== height) {
          return { ...prev, [id]: height };
        }
        return prev;
      });
    };

    window.addEventListener(
      "nodeHeightReady",
      handleNodeHeightReady as EventListener,
    );

    return () => {
      window.removeEventListener(
        "nodeHeightReady",
        handleNodeHeightReady as EventListener,
      );
    };
  }, []);

  // 修正的端口配置
  const getPortsConfig = useCallback(() => {
    return {
      groups: {
        top: {
          position: "top",
          attrs: {
            circle: {
              r: 4,
              magnet: true,
              stroke: "#31d0c6",
              strokeWidth: 2,
              fill: "#fff",
              style: { visibility: "hidden" },
            },
          },
        },
        bottom: {
          position: "bottom",
          attrs: {
            circle: {
              r: 4,
              magnet: true,
              stroke: "#31d0c6",
              strokeWidth: 2,
              fill: "#fff",
              style: { visibility: "hidden" },
            },
          },
        },
        left: {
          position: "left",
          attrs: {
            circle: {
              r: 4,
              magnet: true,
              stroke: "#31d0c6",
              strokeWidth: 2,
              fill: "#fff",
              style: { visibility: "hidden" },
            },
          },
        },
        right: {
          position: "right",
          attrs: {
            circle: {
              r: 4,
              magnet: true,
              stroke: "#31d0c6",
              strokeWidth: 2,
              fill: "#fff",
              style: { visibility: "hidden" },
            },
          },
        },
      },
      items: [
        { group: "top", id: "top" },
        { group: "bottom", id: "bottom" },
        { group: "left", id: "left" },
        { group: "right", id: "right" },
      ],
    };
  }, []);

  // 获取节点实际高度或默认高度
  const getNodeHeight = useCallback(
    (nodeId: string, defaultHeight: number) => {
      return nodeHeights[nodeId] || defaultHeight;
    },
    [nodeHeights],
  );

  // 计算所有节点位置
  const calculateNodePositions = useCallback(
    (showSideNodes: boolean) => {
      const canvasWidth = containerRef.current?.clientWidth || 1200;
      const centerX = canvasWidth / 2;

      const positions: Record<string, { x: number; y: number }> = {};

      let currentY = 40;

      // 节点1: AgentTitleNode
      const node1Height = getNodeHeight("node1", 44);
      positions["node1"] = {
        x: centerX - NODE_WIDTHS.AgentTitleNode / 2,
        y: currentY,
      };
      currentY += node1Height + VERTICAL_SPACING;

      // 节点2: ThinkHistoryNode
      const node2Height = getNodeHeight("node2", 155);
      positions["node2"] = {
        x: centerX - NODE_WIDTHS.ThinkHistoryNode / 2,
        y: currentY,
      };
      currentY += node2Height + VERTICAL_SPACING;

      // 节点3: OperationHistoryNode
      const node3Height = getNodeHeight("node3", 109);
      positions["node3"] = {
        x: centerX - NODE_WIDTHS.OperationHistoryNode / 2,
        y: currentY,
      };
      currentY += node3Height + VERTICAL_SPACING;

      // 节点4: CollaborationHistoryNode
      positions["node4"] = {
        x: centerX - NODE_WIDTHS.CollaborationHistoryNode / 2,
        y: currentY,
      };

      // 添加侧边节点位置
      if (showSideNodes) {
        const n4X = positions["node4"].x;
        const n4Y = positions["node4"].y;
        const sideNodeHeight = getNodeHeight("leftTop", 120);

        // 侧边节点
        positions["leftTop"] = {
          x: n4X - NODE_WIDTHS.CollaborationSideNode - HORIZONTAL_SPACING,
          y: n4Y - 100,
        };

        positions["leftBottom"] = {
          x: n4X - NODE_WIDTHS.CollaborationSideNode - HORIZONTAL_SPACING,
          y: n4Y + sideNodeHeight + VERTICAL_SPACING,
        };

        positions["rightTop"] = {
          x: n4X + NODE_WIDTHS.CollaborationHistoryNode + HORIZONTAL_SPACING,
          y: n4Y - 100,
        };

        positions["rightBottom"] = {
          x: n4X + NODE_WIDTHS.CollaborationHistoryNode + HORIZONTAL_SPACING,
          y: n4Y + sideNodeHeight + VERTICAL_SPACING,
        };

        // 侧边节点上方的产品经理节点
        const agentNodeHeight = getNodeHeight("agentNodeA", 44);

        // AGENT NO.2 (左上节点上方)
        positions["agentNodeB"] = {
          x:
            positions["leftTop"].x +
            NODE_WIDTHS.CollaborationSideNode / 2 -
            NODE_WIDTHS.AgentTitleNode / 2,
          y: positions["leftTop"].y - agentNodeHeight - VERTICAL_SPACING,
        };

        // AGENT NO.1 (右上节点上方)
        positions["agentNodeA"] = {
          x:
            positions["rightTop"].x +
            NODE_WIDTHS.CollaborationSideNode / 2 -
            NODE_WIDTHS.AgentTitleNode / 2,
          y: positions["rightTop"].y - agentNodeHeight - VERTICAL_SPACING,
        };
      }

      return positions;
    },
    [NODE_WIDTHS, getNodeHeight, VERTICAL_SPACING, HORIZONTAL_SPACING],
  );

  // 创建边的函数
  const createBezierEdge = useCallback(
    (
      source: string,
      target: string,
      sourcePort: string,
      targetPort: string,
      id: string,
    ) => {
      return {
        id,
        shape: "edge",
        source: {
          cell: source,
          port: sourcePort,
        },
        target: {
          cell: target,
          port: targetPort,
        },
        connector: {
          name: "smooth",
          args: {
            direction: "horizontal",
          },
        },
        attrs: {
          line: {
            stroke: "#939698",
            strokeWidth: 2,
          },
        },
      };
    },
    [],
  );

  const createDashedEdge = useCallback(
    (
      source: string,
      target: string,
      sourcePort: string,
      targetPort: string,
      id: string,
    ) => {
      return {
        id,
        shape: "edge",
        source: {
          cell: source,
          port: sourcePort,
        },
        target: {
          cell: target,
          port: targetPort,
        },
        connector: {
          name: "smooth",
        },
        attrs: {
          line: {
            stroke: "#939698",
            strokeWidth: 2,
            strokeDasharray: "5, 5",
          },
        },
      };
    },
    [],
  );

  // 渲染图形的核心函数
  const renderGraph = useCallback(
    (showSideNodes: boolean, isInitialRender: boolean = false) => {
      if (renderLockRef.current || !mountRef.current) return;
      renderLockRef.current = true;

      if (!containerRef.current) {
        renderLockRef.current = false;
        return;
      }

      // 如果是初始渲染，注册节点
      if (isInitialRender) {
        registerNodes();
      }

      try {
        // 只有初始渲染才创建新图实例
        if (isInitialRender || !graphRef.current) {
          // 清理现有图形
          if (graphRef.current) {
            try {
              graphRef.current.dispose();
            } catch (error) {
              console.warn("清理旧图形时出错:", error);
            }
          }

          // 创建新图实例
          const graph = new Graph({
            container: containerRef.current,
            interacting: {
              nodeMovable: false,
            },
            mousewheel: {
              enabled: true,
            },
          });

          graphRef.current = graph;

          // 添加点击事件
          graph.on("node:click", ({ node }) => {
            if (node.id === "node4") {
              setIsSideNodesVisible((prev) => !prev);
            }
          });
        }

        const graph = graphRef.current;
        if (!graph) {
          renderLockRef.current = false;
          return;
        }

        // 清空现有内容
        graph.clearCells();

        // 计算节点位置
        const positions = calculateNodePositions(showSideNodes);

        // 获取节点实际高度
        const node1Height = getNodeHeight("node1", 44);
        const node2Height = getNodeHeight("node2", 155);
        const node3Height = getNodeHeight("node3", 109);
        const node4Height = getNodeHeight("node4", 120);
        const sideNodeHeight = getNodeHeight("leftTop", 120);
        const agentNodeHeight = getNodeHeight("agentNodeA", 44);

        // 创建所有节点
        const nodes: any[] = [
          {
            id: "node1",
            shape: "agent-title-node",
            x: positions["node1"].x,
            y: positions["node1"].y,
            width: NODE_WIDTHS.AgentTitleNode,
            height: node1Height,
            ports: getPortsConfig(),
          },
          {
            id: "node2",
            shape: "think-history-node",
            x: positions["node2"].x,
            y: positions["node2"].y,
            width: NODE_WIDTHS.ThinkHistoryNode,
            height: node2Height,
            ports: getPortsConfig(),
          },
          {
            id: "node3",
            shape: "operation-history-node",
            x: positions["node3"].x,
            y: positions["node3"].y,
            width: NODE_WIDTHS.OperationHistoryNode,
            height: node3Height,
            ports: getPortsConfig(),
          },
          {
            id: "node4",
            shape: "collaboration-history-node",
            x: positions["node4"].x,
            y: positions["node4"].y,
            width: NODE_WIDTHS.CollaborationHistoryNode,
            height: node4Height,
            ports: getPortsConfig(),
          },
        ];

        // 创建主流程边
        const edges: any[] = [
          {
            id: "edge-1-2",
            shape: "edge",
            source: {
              cell: "node1",
              port: "bottom",
            },
            target: {
              cell: "node2",
              port: "top",
            },
            connector: {
              name: "rounded",
              args: {
                radius: 10,
              },
            },
            attrs: {
              line: {
                stroke: "#939698",
                strokeWidth: 2,
                targetMarker: {
                  name: "block",
                  width: 12,
                  height: 8,
                  fill: "#939698",
                },
              },
            },
          },
          {
            id: "edge-2-3",
            shape: "edge",
            source: {
              cell: "node2",
              port: "bottom",
            },
            target: {
              cell: "node3",
              port: "top",
            },
            connector: {
              name: "rounded",
              args: {
                radius: 10,
              },
            },
            attrs: {
              line: {
                stroke: "#939698",
                strokeWidth: 2,
                targetMarker: {
                  name: "block",
                  width: 12,
                  height: 8,
                  fill: "#939698",
                },
              },
            },
          },
          {
            id: "edge-3-4",
            shape: "edge",
            source: {
              cell: "node3",
              port: "bottom",
            },
            target: {
              cell: "node4",
              port: "top",
            },
            connector: {
              name: "rounded",
              args: {
                radius: 10,
              },
            },
            attrs: {
              line: {
                stroke: "#939698",
                strokeWidth: 2,
                targetMarker: {
                  name: "block",
                  width: 12,
                  height: 8,
                  fill: "#939698",
                },
              },
            },
          },
        ];

        // 添加侧边节点和边
        if (showSideNodes) {
          nodes.push(
            {
              id: "leftTop",
              shape: "collaboration-side-node",
              x: positions["leftTop"].x,
              y: positions["leftTop"].y,
              width: NODE_WIDTHS.CollaborationSideNode,
              height: sideNodeHeight,
              ports: getPortsConfig(),
            },
            {
              id: "leftBottom",
              shape: "collaboration-side-node",
              x: positions["leftBottom"].x,
              y: positions["leftBottom"].y,
              width: NODE_WIDTHS.CollaborationSideNode,
              height: sideNodeHeight,
              ports: getPortsConfig(),
            },
            {
              id: "rightTop",
              shape: "collaboration-side-node",
              x: positions["rightTop"].x,
              y: positions["rightTop"].y,
              width: NODE_WIDTHS.CollaborationSideNode,
              height: sideNodeHeight,
              ports: getPortsConfig(),
            },
            {
              id: "rightBottom",
              shape: "collaboration-side-node",
              x: positions["rightBottom"].x,
              y: positions["rightBottom"].y,
              width: NODE_WIDTHS.CollaborationSideNode,
              height: sideNodeHeight,
              ports: getPortsConfig(),
            },
          );

          nodes.push(
            {
              id: "agentNodeA",
              shape: "agent-title-node",
              x: positions["agentNodeA"].x,
              y: positions["agentNodeA"].y,
              width: NODE_WIDTHS.AgentTitleNode,
              height: agentNodeHeight,
              ports: getPortsConfig(),
              data: { title: "AGENT NO.2" },
            },
            {
              id: "agentNodeB",
              shape: "agent-title-node",
              x: positions["agentNodeB"].x,
              y: positions["agentNodeB"].y,
              width: NODE_WIDTHS.AgentTitleNode,
              height: agentNodeHeight,
              ports: getPortsConfig(),
              data: { title: "AGENT NO.3" },
            },
          );

          edges.push(
            createBezierEdge(
              "leftTop",
              "node4",
              "bottom",
              "left",
              "edge-4-leftTop",
            ),
            createBezierEdge(
              "node4",
              "leftBottom",
              "left",
              "top",
              "edge-4-leftBottom",
            ),
            createBezierEdge(
              "rightTop",
              "node4",
              "bottom",
              "right",
              "edge-4-rightTop",
            ),
            createBezierEdge(
              "node4",
              "rightBottom",
              "right",
              "top",
              "edge-4-rightBottom",
            ),
          );

          edges.push(
            createDashedEdge(
              "agentNodeA",
              "rightTop",
              "bottom",
              "top",
              "edge-agentA-rightTop",
            ),
            createDashedEdge(
              "agentNodeB",
              "leftTop",
              "bottom",
              "top",
              "edge-agentB-leftTop",
            ),
          );
        }

        // 批量渲染
        graph.startBatch("render");
        graph.fromJSON({ nodes, edges });
        graph.stopBatch("render");

        setGraphReady(true);

        // 调整视图
        setTimeout(() => {
          try {
            graph.zoomToFit({ padding: 30, maxScale: 1.5 });
            graph.centerContent();
          } catch (error) {
            console.error("调整视图时出错:", error);
          }
        }, 100);
      } catch (error) {
        console.error("渲染图形时出错:", error);
      } finally {
        renderLockRef.current = false;
      }
    },
    [
      registerNodes,
      calculateNodePositions,
      getNodeHeight,
      NODE_WIDTHS,
      getPortsConfig,
      createBezierEdge,
      createDashedEdge,
    ],
  );

  // 初始渲染 - 只在挂载时执行一次
  useEffect(() => {
    mountRef.current = true;

    // 延迟初始渲染，确保DOM已准备好
    const timer = setTimeout(() => {
      if (mountRef.current && containerRef.current) {
        renderGraph(isSideNodesVisible, true);
      }
    }, 100);

    return () => {
      clearTimeout(timer);
    };
  }, []); // 空依赖数组，只执行一次

  // 监听侧边节点状态变化
  useEffect(() => {
    if (graphReady && mountRef.current) {
      const timer = setTimeout(() => {
        if (mountRef.current && graphRef.current) {
          renderGraph(isSideNodesVisible, false);
        }
      }, 50);

      return () => clearTimeout(timer);
    }
  }, [isSideNodesVisible, graphReady, renderGraph]);

  // 监听节点高度变化 - 防抖处理
  useEffect(() => {
    if (graphReady && Object.keys(nodeHeights).length > 0 && mountRef.current) {
      const timer = setTimeout(() => {
        if (mountRef.current && graphRef.current) {
          renderGraph(isSideNodesVisible, false);
        }
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [nodeHeights, graphReady, isSideNodesVisible, renderGraph]);

  // 响应窗口大小变化 - 防抖处理
  useEffect(() => {
    let resizeTimer: ReturnType<typeof setTimeout> | null = null;

    const handleResize = () => {
      if (resizeTimer) {
        clearTimeout(resizeTimer);
      }
      resizeTimer = setTimeout(() => {
        if (mountRef.current && graphRef.current && graphReady) {
          renderGraph(isSideNodesVisible, false);
        }
      }, 250);
    };

    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      if (resizeTimer) {
        clearTimeout(resizeTimer);
      }
    };
  }, [isSideNodesVisible, graphReady, renderGraph]);

  // 清理
  useEffect(() => {
    return () => {
      mountRef.current = false;
      if (graphRef.current) {
        try {
          graphRef.current.dispose();
          graphRef.current = null;
        } catch (error) {
          console.warn("卸载时清理图形出错:", error);
        }
      }
    };
  }, []);

  return <div ref={containerRef} className={styles.agentWorkTreeContainer} />;
};

export default AgentWorkTree;
