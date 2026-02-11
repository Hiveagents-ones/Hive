import { useEffect, useRef, useCallback, useState, useMemo } from "react";
import { Graph } from "@antv/x6";
import { register } from "@antv/x6-react-shape";
import "@antv/x6-react-shape";
import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import styles from "./AgentWorkTree.module.css";

// ========== 节点组件定义 ==========
// 通用节点基础组件 - 修复版
const BaseNodeComponent = ({ node, children }: any) => {
  const nodeRef = useRef<HTMLDivElement>(null);
  const measuredRef = useRef(false);
  const { id } = node || {};

  useEffect(() => {
    if (!nodeRef.current || !id || measuredRef.current) return;

    // 使用 requestAnimationFrame 确保 DOM 已渲染
    const measureAndUpdate = () => {
      if (!nodeRef.current) return;

      const height = nodeRef.current.offsetHeight;
      const width = nodeRef.current.offsetWidth;

      if (height > 0 && width > 0) {
        // 直接更新节点尺寸
        if (node && node.setSize) {
          node.setSize({ width, height });
        }

        // 触发事件通知父组件
        const event = new CustomEvent("nodeSizeReady", {
          detail: {
            id,
            height,
            width,
            // 添加额外信息帮助调试
            timestamp: Date.now(),
            nodeType: node?.shape,
          },
        });
        window.dispatchEvent(event);

        measuredRef.current = true;
      }
    };

    // 初始测量
    requestAnimationFrame(() => {
      measureAndUpdate();
    });

    // 如果高度为0，可能是内容还未渲染，延迟重试
    let attempts = 0;
    const retryMeasure = () => {
      requestAnimationFrame(() => {
        if (!nodeRef.current) return;

        const height = nodeRef.current.offsetHeight;
        if (height === 0 && attempts < 10) {
          attempts++;
          setTimeout(retryMeasure, 50);
        } else {
          measureAndUpdate();
        }
      });
    };

    // 延迟重试
    setTimeout(retryMeasure, 100);
  }, [id, node]);

  return (
    <div
      ref={nodeRef}
      style={{
        boxSizing: "border-box",
        position: "relative",
        width: "100%",
        minHeight: "min-content",
        display: "flex",
        flexDirection: "column",
      }}
    >
      {children}
    </div>
  );
};

// AG职位节点
const AgentTitleNode = ({ node }: any) => {
  const { title = "产品经理" } = node?.data || {};

  return (
    <BaseNodeComponent node={node}>
      <div className={styles.titleNodeContainer} style={{ height: "100%" }}>
        <div className={styles.nodeTitle}>{title}</div>
      </div>
    </BaseNodeComponent>
  );
};

// 思考历史节点
const ThinkHistoryNode = ({ node }: any) => {
  return (
    <BaseNodeComponent node={node}>
      <div className={styles.thinkHistoryContainer} style={{ height: "100%" }}>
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
      <div
        className={styles.operationHistoryContainer}
        style={{ height: "100%" }}
      >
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
      <div
        className={styles.collaborationHistoryContainer}
        style={{ height: "100%" }}
      >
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
      <div
        className={styles.collaborationHistoryContainer}
        style={{ height: "100%" }}
      >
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
  const [nodeSizes, setNodeSizes] = useState<
    Record<string, { width: number; height: number }>
  >({});
  const [graphReady, setGraphReady] = useState(false);
  const renderLockRef = useRef(false);
  const mountRef = useRef(true);
  const nodeSizeCacheRef = useRef<
    Record<string, { width: number; height: number }>
  >({});

  // 添加防抖引用
  const resizeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sizeUpdateTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const sideNodesTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  // 定义常量 - 更新默认尺寸为更接近实际的值
  const DEFAULT_NODE_SIZES = useMemo(
    () => ({
      AgentTitleNode: { width: 150, height: 44 },
      ThinkHistoryNode: { width: 300, height: 155 },
      OperationHistoryNode: { width: 300, height: 109 },
      CollaborationHistoryNode: { width: 300, height: 120 },
      CollaborationSideNode: { width: 300, height: 120 },
    }),
    [],
  );

  const VERTICAL_SPACING = 60;
  const HORIZONTAL_SPACING = 80;

  // 节点注册 - 优化版，使用动态尺寸
  const registerNodes = useCallback(() => {
    try {
      // 检查是否已经注册过（使用全局标记）
      if ((window as any).__X6_NODES_REGISTERED__) {
        return;
      }

      // 使用动态尺寸注册，后续会通过 setSize 调整
      Object.entries({
        "agent-title-node": {
          component: AgentTitleNode,
          ...DEFAULT_NODE_SIZES.AgentTitleNode,
        },
        "think-history-node": {
          component: ThinkHistoryNode,
          ...DEFAULT_NODE_SIZES.ThinkHistoryNode,
        },
        "operation-history-node": {
          component: OperationHistoryNode,
          ...DEFAULT_NODE_SIZES.OperationHistoryNode,
        },
        "collaboration-history-node": {
          component: CollaborationHistoryNode,
          ...DEFAULT_NODE_SIZES.CollaborationHistoryNode,
        },
        "collaboration-side-node": {
          component: CollaborationSideNode,
          ...DEFAULT_NODE_SIZES.CollaborationSideNode,
        },
      }).forEach(([shape, config]: any) => {
        register({
          shape,
          width: config.width,
          height: config.height,
          component: config.component,
          // 启用端口
          ports: {
            groups: {
              top: { position: "top" },
              bottom: { position: "bottom" },
              left: { position: "left" },
              right: { position: "right" },
            },
            items: [
              { group: "top", id: "top" },
              { group: "bottom", id: "bottom" },
              { group: "left", id: "left" },
              { group: "right", id: "right" },
            ],
          },
        });
      });

      // 标记为已注册
      (window as any).__X6_NODES_REGISTERED__ = true;
    } catch (error) {
      console.error("节点注册失败:", error);
    }
  }, [DEFAULT_NODE_SIZES]);

  // 监听节点尺寸变化 - 优化版
  useEffect(() => {
    const handleNodeSizeReady = (event: CustomEvent) => {
      const { id, height, width } = event.detail;

      // 缓存尺寸
      const newSize = { width, height };
      nodeSizeCacheRef.current[id] = newSize;

      // 清除之前的定时器
      if (sizeUpdateTimeoutRef.current) {
        clearTimeout(sizeUpdateTimeoutRef.current);
      }

      // 防抖处理：延迟150ms批量更新
      sizeUpdateTimeoutRef.current = setTimeout(() => {
        setNodeSizes((prev) => {
          const changed = Object.keys(nodeSizeCacheRef.current).some(
            (key) =>
              !prev[key] ||
              prev[key].height !== nodeSizeCacheRef.current[key].height,
          );

          if (changed) {
            const updated = { ...prev, ...nodeSizeCacheRef.current };
            return updated;
          }
          return prev;
        });
      }, 150);
    };

    window.addEventListener(
      "nodeSizeReady",
      handleNodeSizeReady as EventListener,
    );

    return () => {
      window.removeEventListener(
        "nodeSizeReady",
        handleNodeSizeReady as EventListener,
      );
      if (sizeUpdateTimeoutRef.current) {
        clearTimeout(sizeUpdateTimeoutRef.current);
      }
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

  // 获取节点实际尺寸或默认尺寸
  const getNodeSize = useCallback(
    (nodeId: string, nodeType: keyof typeof DEFAULT_NODE_SIZES) => {
      const cachedSize = nodeSizes[nodeId];
      const defaultSize = DEFAULT_NODE_SIZES[nodeType];

      // 优先使用缓存的测量尺寸
      if (cachedSize && cachedSize.height > 0) {
        return cachedSize;
      }

      return defaultSize;
    },
    [nodeSizes, DEFAULT_NODE_SIZES],
  );

  // 计算所有节点位置 - 优化版
  const calculateNodePositions = useCallback(
    (showSideNodes: boolean) => {
      const canvasWidth = containerRef.current?.clientWidth || 1200;
      const centerX = canvasWidth / 2;

      const positions: Record<string, { x: number; y: number }> = {};
      const sizes: Record<string, { width: number; height: number }> = {};

      let currentY = 40;

      // 节点1: AgentTitleNode
      const node1Size = getNodeSize("node1", "AgentTitleNode");
      sizes["node1"] = node1Size;
      positions["node1"] = {
        x: centerX - node1Size.width / 2,
        y: currentY,
      };
      currentY += node1Size.height + VERTICAL_SPACING;

      // 节点2: ThinkHistoryNode
      const node2Size = getNodeSize("node2", "ThinkHistoryNode");
      sizes["node2"] = node2Size;
      positions["node2"] = {
        x: centerX - node2Size.width / 2,
        y: currentY,
      };
      currentY += node2Size.height + VERTICAL_SPACING;

      // 节点3: OperationHistoryNode
      const node3Size = getNodeSize("node3", "OperationHistoryNode");
      sizes["node3"] = node3Size;
      positions["node3"] = {
        x: centerX - node3Size.width / 2,
        y: currentY,
      };
      currentY += node3Size.height + VERTICAL_SPACING;

      // 节点4: CollaborationHistoryNode
      const node4Size = getNodeSize("node4", "CollaborationHistoryNode");
      sizes["node4"] = node4Size;
      positions["node4"] = {
        x: centerX - node4Size.width / 2,
        y: currentY,
      };

      // 添加侧边节点位置
      if (showSideNodes) {
        const n4X = positions["node4"].x;
        const n4Y = positions["node4"].y;
        const sideNodeSize = getNodeSize("leftTop", "CollaborationSideNode");
        const agentNodeSize = getNodeSize("agentNodeA", "AgentTitleNode");

        sizes["leftTop"] = sideNodeSize;
        sizes["leftBottom"] = sideNodeSize;
        sizes["rightTop"] = sideNodeSize;
        sizes["rightBottom"] = sideNodeSize;
        sizes["agentNodeA"] = agentNodeSize;
        sizes["agentNodeB"] = agentNodeSize;

        // 侧边节点
        positions["leftTop"] = {
          x: n4X - sideNodeSize.width - HORIZONTAL_SPACING,
          y: n4Y - 100,
        };

        positions["leftBottom"] = {
          x: n4X - sideNodeSize.width - HORIZONTAL_SPACING,
          y: n4Y + sideNodeSize.height + VERTICAL_SPACING,
        };

        positions["rightTop"] = {
          x: n4X + node4Size.width + HORIZONTAL_SPACING,
          y: n4Y - 100,
        };

        positions["rightBottom"] = {
          x: n4X + node4Size.width + HORIZONTAL_SPACING,
          y: n4Y + sideNodeSize.height + VERTICAL_SPACING,
        };

        // 侧边节点上方的产品经理节点
        positions["agentNodeB"] = {
          x:
            positions["leftTop"].x +
            sideNodeSize.width / 2 -
            agentNodeSize.width / 2,
          y: positions["leftTop"].y - agentNodeSize.height - VERTICAL_SPACING,
        };

        positions["agentNodeA"] = {
          x:
            positions["rightTop"].x +
            sideNodeSize.width / 2 -
            agentNodeSize.width / 2,
          y: positions["rightTop"].y - agentNodeSize.height - VERTICAL_SPACING,
        };
      }

      return { positions, sizes };
    },
    [getNodeSize, VERTICAL_SPACING, HORIZONTAL_SPACING],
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

  // 渲染图形的核心函数 - 优化版
  const renderGraph = useCallback(
    (showSideNodes: boolean, isInitialRender: boolean = false) => {
      if (renderLockRef.current || !mountRef.current || !containerRef.current) {
        return;
      }

      renderLockRef.current = true;

      try {
        // 如果是初始渲染，注册节点并创建图实例
        if (isInitialRender) {
          registerNodes();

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
            // 添加优化配置
            autoResize: true,
            // 防止自动调整节点尺寸
            // resizing: false,
            embedding: false,
          });

          graphRef.current = graph;

          // 添加点击事件
          graph.on("node:click", ({ node }) => {
            if (node.id === "node4") {
              // 防抖点击
              if (sideNodesTimeoutRef.current) {
                clearTimeout(sideNodesTimeoutRef.current);
              }
              sideNodesTimeoutRef.current = setTimeout(() => {
                setIsSideNodesVisible((prev) => !prev);
              }, 300);
            }
          });
        }

        const graph = graphRef.current;
        if (!graph) {
          renderLockRef.current = false;
          return;
        }

        // 计算节点位置和尺寸
        const { positions, sizes } = calculateNodePositions(showSideNodes);

        // 创建所有节点
        const nodes: any[] = [
          {
            id: "node1",
            shape: "agent-title-node",
            x: positions["node1"].x,
            y: positions["node1"].y,
            width: sizes["node1"].width,
            height: sizes["node1"].height,
            ports: getPortsConfig(),
            data: { title: "产品经理" },
          },
          {
            id: "node2",
            shape: "think-history-node",
            x: positions["node2"].x,
            y: positions["node2"].y,
            width: sizes["node2"].width,
            height: sizes["node2"].height,
            ports: getPortsConfig(),
          },
          {
            id: "node3",
            shape: "operation-history-node",
            x: positions["node3"].x,
            y: positions["node3"].y,
            width: sizes["node3"].width,
            height: sizes["node3"].height,
            ports: getPortsConfig(),
          },
          {
            id: "node4",
            shape: "collaboration-history-node",
            x: positions["node4"].x,
            y: positions["node4"].y,
            width: sizes["node4"].width,
            height: sizes["node4"].height,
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
              width: sizes["leftTop"].width,
              height: sizes["leftTop"].height,
              ports: getPortsConfig(),
            },
            {
              id: "leftBottom",
              shape: "collaboration-side-node",
              x: positions["leftBottom"].x,
              y: positions["leftBottom"].y,
              width: sizes["leftBottom"].width,
              height: sizes["leftBottom"].height,
              ports: getPortsConfig(),
            },
            {
              id: "rightTop",
              shape: "collaboration-side-node",
              x: positions["rightTop"].x,
              y: positions["rightTop"].y,
              width: sizes["rightTop"].width,
              height: sizes["rightTop"].height,
              ports: getPortsConfig(),
            },
            {
              id: "rightBottom",
              shape: "collaboration-side-node",
              x: positions["rightBottom"].x,
              y: positions["rightBottom"].y,
              width: sizes["rightBottom"].width,
              height: sizes["rightBottom"].height,
              ports: getPortsConfig(),
            },
          );

          nodes.push(
            {
              id: "agentNodeA",
              shape: "agent-title-node",
              x: positions["agentNodeA"].x,
              y: positions["agentNodeA"].y,
              width: sizes["agentNodeA"].width,
              height: sizes["agentNodeA"].height,
              ports: getPortsConfig(),
              data: { title: "AGENT NO.2" },
            },
            {
              id: "agentNodeB",
              shape: "agent-title-node",
              x: positions["agentNodeB"].x,
              y: positions["agentNodeB"].y,
              width: sizes["agentNodeB"].width,
              height: sizes["agentNodeB"].height,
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

        // 延迟调整视图
        setTimeout(() => {
          try {
            graph.zoomToFit({ padding: 30, maxScale: 1.5 });
            graph.centerContent();
          } catch (error) {
            console.error("调整视图时出错:", error);
          }
        }, 300);
      } catch (error) {
        console.error("渲染图形时出错:", error);
      } finally {
        // 确保解锁，但延迟一点防止连续渲染
        setTimeout(() => {
          renderLockRef.current = false;
        }, 200);
      }
    },
    [
      registerNodes,
      calculateNodePositions,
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
    }, 300);

    return () => {
      clearTimeout(timer);
    };
  }, []); // 空依赖数组，只执行一次

  // 合并的 useEffect：监听侧边节点和节点尺寸变化
  useEffect(() => {
    if (!graphReady || !mountRef.current || !graphRef.current) {
      return;
    }

    // 清除之前的定时器
    if (resizeTimeoutRef.current) {
      clearTimeout(resizeTimeoutRef.current);
    }

    // 防抖处理：延迟300ms重新渲染
    resizeTimeoutRef.current = setTimeout(() => {
      if (mountRef.current && graphRef.current) {
        renderGraph(isSideNodesVisible, false);
      }
    }, 300);

    return () => {
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
    };
  }, [isSideNodesVisible, nodeSizes, graphReady, renderGraph]);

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
      }, 400);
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

      // 清理所有定时器
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }
      if (sizeUpdateTimeoutRef.current) {
        clearTimeout(sizeUpdateTimeoutRef.current);
      }
      if (sideNodesTimeoutRef.current) {
        clearTimeout(sideNodesTimeoutRef.current);
      }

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
