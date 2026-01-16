import { Button } from "antd";
import { Handle, Position } from "@xyflow/react";
import type { Node } from "@xyflow/react";
import "./TeamFormTree.css";
import "@xyflow/react/dist/style.css";
import "antd/dist/reset.css";
import "./TeamFormTree.css";

interface CustomFlowNode extends Node {
  flowId: string; // flow1/flow2 区分两个流程图
  level?: number;
  id: string;
  type: string;
  // position: { x: number; y: number };
  // data: { label: string | JSX.Element };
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
export const generateFlowNodesLeft = (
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
export const generateFlowNodes = (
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
      position: { x: baseX - 276.5, y: baseY + 340 },
      data: {
        avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
        title: "1号智能体",
        price: "¥35-45/分钟",
        buttonText: "了解更多",
        hasChild: true,
        isExpanded: false,
      },
      level: 4,
      flowId,
    },

    // {
    //   id: `${flowId}-card1-1`,
    //   type: "card",
    //   position: { x: baseX - 770, y: baseY + 640 },

    //   data: {
    //     avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
    //     title: "1号智能体",
    //     price: "¥35-45/分钟",
    //     buttonText: "了解更多",

    //     content: (
    //       <div>
    //         负责想主题、定风格、出创意方案。
    //         <br />
    //         当你不知道活动该怎么设计时，它会先帮你把方向想清楚。
    //       </div>
    //     ),
    //     hasChild: true,
    //     isExpanded: false,
    //   },
    //   level: 4,
    //   flowId,
    // },
    // {
    //   id: `${flowId}-card1-2`,
    //   type: "card",
    //   position: { x: baseX - 276.5, y: baseY + 640 },
    //   data: {
    //     avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
    //     title: "1号智能体",
    //     price: "¥35-45/分钟",
    //     buttonText: "了解更多",
    //     content: (
    //       <div>
    //         负责想主题、定风格、出创意方案。
    //         <br />
    //         当你不知道活动该怎么设计时，它会先帮你把方向想清楚。
    //       </div>
    //     ),
    //     hasChild: true,
    //     isExpanded: false,
    //   },
    //   level: 4,
    //   flowId,
    // },
    // {
    //   id: `${flowId}-card1-3`,
    //   type: "card",
    //   position: { x: baseX + 220, y: baseY + 640 },
    //   data: {
    //     avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
    //     title: "1号智能体",
    //     price: "¥35-45/分钟",
    //     buttonText: "了解更多",
    //     content: (
    //       <div>
    //         负责想主题、定风格、出创意方案。
    //         <br />
    //         当你不知道活动该怎么设计时，它会先帮你把方向想清楚。
    //       </div>
    //     ),
    //     hasChild: true,
    //     isExpanded: false,
    //   },
    //   level: 4,
    //   flowId,
    // },

    {
      id: `${flowId}-card2`,
      type: "card",
      position: { x: baseX + 431, y: baseY + 340 },
      data: {
        avatar: "https://d26rgfbarpilag.cloudfront.net/avatars/Frame_1.png",
        title: "专属智能体",
        price: "¥35-45/分钟",
        buttonText: "了解更多",
        hasChild: true,
        isExpanded: false,
      },
      level: 4,
      flowId,
      className: "custom-card-node",
    },
  ];
};

// 7. 生成流程图连线数据
export const generateFlowEdges = (flowId: string) => {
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
      id: `${flowId}-card1-1`,
      source: `${flowId}-card1`,
      target: `${flowId}-card1-1`,
      type: "custom",
      animated: true,
      flowId,
    },
    {
      id: `${flowId}-card1-2`,
      source: `${flowId}-card1`,
      target: `${flowId}-card1-2`,
      animated: true,
      type: "custom",
      flowId,
    },
    {
      id: `${flowId}-card1-3`,
      source: `${flowId}-card1`,
      target: `${flowId}-card1-3`,
      animated: true,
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
export const TextNode = ({ data }: any) => (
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
export const BusinessNode = ({ data }: any) => (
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
