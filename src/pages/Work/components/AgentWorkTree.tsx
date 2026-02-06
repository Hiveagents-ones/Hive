import { useEffect, useRef, useCallback } from "react";
import { Graph } from "@antv/x6";
import { register } from "@antv/x6-react-shape";
import "@antv/x6-react-shape";
import { Avatar } from "antd";
import { UserOutlined } from "@ant-design/icons";
import styles from "./AgentWorkTree.module.css";

// ========== 节点组件定义 ==========
//AG职位节点
const AgentTitleNode = () => {
  return (
    <div className={styles.titleNodeContainer}>
      <div className={styles.nodeTitle}>产品经理</div>
    </div>
  );
};

//思考历史节点
const ThinkHistoryNode = () => {
  return (
    <div className={styles.thinkHistoryContainer}>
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
    </div>
  );
};

//操作历史节点
const OperationHistoryNode = () => {
  return (
    <div className={styles.operationHistoryContainer}>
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
    </div>
  );
};

//协作历史节点
const CollaborationHistoryNode = () => {
  return (
    <div
      className={styles.collaborationHistoryContainer}
      style={{ cursor: "pointer" }}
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
          <div className={styles.nodeItemContent}>[CLAUDE_CODE_EDIT] 调用</div>
        </div>
      </div>
    </div>
  );
};

const AgentWorkTree = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<Graph | null>(null);

  const initGraph = useCallback(() => {
    if (!containerRef.current || graphRef.current) return;

    register({
      shape: "agent-title-node",
      width: 160,
      height: 44,
      component: AgentTitleNode,
    });

    register({
      shape: "think-history-node",
      width: 300,
      height: 155,
      component: ThinkHistoryNode,
    });

    register({
      shape: "operation-history-node",
      width: 300,
      height: 109,
      component: OperationHistoryNode,
    });

    register({
      shape: "collaboration-history-node",
      width: 300,
      component: CollaborationHistoryNode,
    });

    const graph = new Graph({
      container: containerRef.current,
      panning: true,
      mousewheel: true,
      autoResize: true,
    });

    graphRef.current = graph;

    graph.fromJSON({
      nodes: [
        {
          id: "node1",
          shape: "agent-title-node",
          x: 110,
          y: 40,
          ports: {
            groups: {
              top: {
                position: "top",
                attrs: {
                  circle: {
                    r: 4,
                    magnet: true,
                    stroke: "transparent",
                    strokeWidth: 2,
                    fill: "transparent",
                  },
                },
              },
              bottom: {
                position: "bottom",
                attrs: {
                  circle: {
                    r: 4,
                    magnet: true,
                    stroke: "transparent",
                    strokeWidth: 2,
                    fill: "transparent",
                  },
                },
              },
            },
            items: [
              {
                id: "port-top",
                group: "top",
              },
              {
                id: "port-bottom",
                group: "bottom",
              },
            ],
          },
        },
        {
          id: "node2",
          shape: "think-history-node",
          x: 40,
          y: 150,
          ports: {
            groups: {
              top: {
                position: "top",
                attrs: {
                  circle: {
                    r: 4,
                    magnet: true,
                    stroke: "transparent",
                    strokeWidth: 2,
                    fill: "transparent",
                  },
                },
              },
              bottom: {
                position: "bottom",
                attrs: {
                  circle: {
                    r: 4,
                    magnet: true,
                    stroke: "transparent",
                    strokeWidth: 2,
                    fill: "transparent",
                  },
                },
              },
            },
            items: [
              {
                id: "port-top",
                group: "top",
              },
              {
                id: "port-bottom",
                group: "bottom",
              },
            ],
          },
        },
        {
          id: "node3",
          shape: "operation-history-node",
          x: 40,
          y: 350,
          ports: {
            groups: {
              top: {
                position: "top",
                attrs: {
                  circle: {
                    r: 4,
                    magnet: true,
                    stroke: "transparent",
                    strokeWidth: 2,
                    fill: "transparent",
                  },
                },
              },
              bottom: {
                position: "bottom",
                attrs: {
                  circle: {
                    r: 4,
                    magnet: true,
                    stroke: "transparent",
                    strokeWidth: 2,
                    fill: "transparent",
                  },
                },
              },
            },
            items: [
              {
                id: "port-top",
                group: "top",
              },
              {
                id: "port-bottom",
                group: "bottom",
              },
            ],
          },
        },
        {
          id: "node4",
          shape: "collaboration-history-node",
          x: 40,
          y: 500,
          ports: {
            groups: {
              top: {
                position: "top",
                attrs: {
                  circle: {
                    r: 4,
                    magnet: true,
                    stroke: "transparent",
                    strokeWidth: 2,
                    fill: "transparent",
                  },
                },
              },
              bottom: {
                position: "bottom",
                attrs: {
                  circle: {
                    r: 4,
                    magnet: true,
                    stroke: "transparent",
                    strokeWidth: 2,
                    fill: "transparent",
                  },
                },
              },
            },
            items: [
              {
                id: "port-top",
                group: "top",
              },
              {
                id: "port-bottom",
                group: "bottom",
              },
            ],
          },
        },
      ],
      edges: [
        {
          source: {
            cell: "node1",
            port: "port-bottom", // 使用端口 ID
          },
          target: {
            cell: "node2",
            port: "port-top", // 使用端口 ID
          },
          attrs: {
            line: {
              stroke: "#939698",
              strokeWidth: 2,
              targetMarker: {
                name: "block",
                width: 12,
                height: 8,
              },
            },
          },
        },
        {
          source: {
            cell: "node2",
            port: "port-bottom",
          },
          target: {
            cell: "node3",
            port: "port-top",
          },
          attrs: {
            line: {
              stroke: "#939698",
              strokeWidth: 2,
              targetMarker: {
                name: "block",
                width: 12,
                height: 8,
              },
            },
          },
        },
        {
          source: {
            cell: "node3",
            port: "port-bottom",
          },
          target: {
            cell: "node4",
            port: "port-top",
          },
          attrs: {
            line: {
              stroke: "#939698",
              strokeWidth: 2,
              targetMarker: {
                name: "block",
                width: 12,
                height: 8,
              },
            },
          },
        },
      ],
    });

    graph.centerContent();
  }, []);

  useEffect(() => {
    initGraph();
    return () => {
      if (graphRef.current) {
        graphRef.current.dispose();
        graphRef.current = null;
      }
    };
  }, [initGraph]);

  return (
    <div ref={containerRef} className={styles.agentWorkTreeContainer}></div>
  );
};

export default AgentWorkTree;
