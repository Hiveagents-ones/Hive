import React from "react";
import { Button } from "antd";
import { Handle, Position, MarkerType } from "@xyflow/react";
import type { Node, Edge } from "@xyflow/react";
import "./TeamFormTree.css";
import "@xyflow/react/dist/style.css";
import "antd/dist/reset.css";
import "./TeamFormTree.css";

const CDN_BASE = import.meta.env.VITE_CDN_BASE_URL || "https://d26rgfbarpilag.cloudfront.net";

const _DEFAULT_AVATARS = [
  "Avatar-14.png", "Avatar-23.png", "Avatar-30.png", "Avatar-8.png",
  "Avatar-9.png", "Frame_1.png", "Frame_11.png", "Frame_12.png",
  "Frame_15.png", "Frame_16.png", "Frame_17.png", "Frame_18.png",
  "Frame_19.png", "Frame_2.png", "Frame_21.png", "Frame_24.png",
  "Frame_26.png", "Frame_3.png", "Frame_4.png", "Frame_5.png",
  "Frame_7.png", "Group_9.png",
];

/** Pick a random default avatar URL. */
function randomAvatar(): string {
  const idx = Math.floor(Math.random() * _DEFAULT_AVATARS.length);
  return `${CDN_BASE}/avatars/${_DEFAULT_AVATARS[idx]}`;
}

export interface CustomFlowNode extends Node {
  flowId: string; // flow1/flow2 区分两个流程图
  level?: number;
  id: string;
  type: string;
  isVisible: boolean; // 节点可见状态，控制淡入动画触发
  position: { x: number; y: number };
  originalPosition?: { x: number; y: number };
  [key: string]: unknown;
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
  type: "需求" | "交付标准" | "约束" | "偏好";
  deliveryStandards?: string[];
}

export interface FlowModeProps {
  isEditMode?: boolean;
  onBrowseModeClick?: (e?: React.MouseEvent) => void;
}

interface FlowNodeData {
  label?: string | React.ReactElement;
  onClick?: (e: React.MouseEvent) => void;
  [key: string]: unknown;
}

export type CustomFlowEdge = Edge & { flowId?: string };

// eslint-disable-next-line react-refresh/only-export-components
export const generateFlowNodesLeft = (
  flowId: string,
  baseX: number,
  baseY: number,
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
      isVisible: false,
      className: "custom-card-one",
    },
    // 二级节点
    {
      id: `${flowId}-need-plan`,
      type: "text",
      position: { x: baseX - 320, y: baseY + 140 },
      data: { label: "需要活动方案" },
      level: 2,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
    {
      id: `${flowId}-budget`,
      type: "text",
      position: { x: baseX, y: baseY + 140 },
      data: { label: "预算与报价" },
      level: 2,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },

    {
      id: `${flowId}-project-plan`,
      type: "text",
      position: { x: baseX + 320, y: baseY + 140 },
      data: { label: "餐饮与蛋糕" },
      level: 2,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
    // 三级节点
    {
      id: `${flowId}-activity-detail`,
      type: "business",
      position: { x: baseX - 385, y: baseY + 260 },
      data: { label: "活动项目说明与玩法介绍" },
      level: 3,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
    {
      id: `${flowId}-activity-detail1`,
      type: "business",
      position: { x: baseX - 220, y: baseY + 260 },
      data: { label: "年会仪式与领导发言节点安排" },
      level: 3,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
    {
      id: `${flowId}-budget-control`,
      type: "business",
      position: { x: baseX - 60, y: baseY + 260 },
      data: { label: "总预算控制在1.5-2万区间" },
      level: 3,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
    {
      id: `${flowId}-budget-control2`,
      type: "business",
      position: { x: baseX + 100, y: baseY + 260 },
      data: { label: "报价需基于真实市场区间，不虚高、不编造" },
      level: 3,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
    {
      id: `${flowId}-task-node`,
      type: "business",
      position: { x: baseX + 265, y: baseY + 260 },
      data: { label: "BBQ 食材数量充足，满足 50 人需求" },
      level: 3,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
    {
      id: `${flowId}-task-node2`,
      type: "business",
      position: { x: baseX + 430, y: baseY + 260 },
      data: { label: "蛋糕外观与公司年会场景匹配，具仪式感" },
      level: 3,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
  ];
};
// eslint-disable-next-line react-refresh/only-export-components
export const generateFlowNodes = (
  flowId: string,
  baseX: number,
  baseY: number,
  isEditMode: boolean = true,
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
      isVisible: false,
      className: "custom-card-one",
    },
    // 二级节点

    {
      id: `${flowId}-catering`,
      type: "text",
      position: { x: baseX - 157.5, y: baseY + 140 },
      data: { label: "项目总策划" },
      flowId,
      level: 2,
      isVisible: false,
      className: "custom-card-one",
    },
    {
      id: `${flowId}-project-plan`,
      type: "text",
      position: { x: baseX + 550, y: baseY + 140 },
      data: { label: "物料设计" },
      level: 2,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
    // 三级节点

    {
      id: `${flowId}-bbq`,
      type: "text",
      position: { x: baseX - 157.5, y: baseY + 260 },
      data: {
        label: (
          <div className="container">
            <Button className="custom-btn" disabled={!isEditMode}>
              任务分配
            </Button>
            <Button className="custom-btn" disabled={!isEditMode}>
              协调调度
            </Button>
            <Button className="custom-btn" disabled={!isEditMode}>
              任务分配
            </Button>
            <Button className="custom-btn" disabled={!isEditMode}>
              协调调度
            </Button>
          </div>
        ),
      },
      level: 3,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
    {
      id: `${flowId}-task-node`,
      type: "text",
      position: { x: baseX + 550, y: baseY + 260 },
      data: {
        label: (
          <div className="container">
            <Button className="custom-btn" disabled={!isEditMode}>
              任务分配
            </Button>
            <Button className="custom-btn" disabled={!isEditMode}>
              协调调度
            </Button>
            <Button className="custom-btn" disabled={!isEditMode}>
              任务分配
            </Button>
            <Button className="custom-btn" disabled={!isEditMode}>
              协调调度
            </Button>
          </div>
        ),
      },
      level: 3,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
    // 智能体节点
    // 底部卡片节点
    {
      id: `${flowId}-card1`,
      type: "card",
      position: { x: baseX - 274, y: baseY + 400 },
      data: {
        avatar: randomAvatar(),
        title: "1号智能体",
        price: "¥35-45/分钟",
        buttonText: "了解更多",
        hasChild: true,
        isExpanded: false,
      },
      level: 4,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    },
    {
      id: `${flowId}-card2`,
      type: "card",
      position: { x: baseX + 431, y: baseY + 400 },
      data: {
        avatar: randomAvatar(),
        title: "专属智能体",
        price: "¥35-45/分钟",
        buttonText: "了解更多",
        parentNode: "1",
        hasChild: true,
        isExpanded: true, //是否有子节点
      },
      level: 4.1,
      flowId,
      isVisible: false,
      className: "custom-card-node",
    },
  ];
};

// 7. 生成流程图连线数据
// eslint-disable-next-line react-refresh/only-export-components
export const generateFlowEdges = (flowId: string) => {
  return [
    // 根节点到二级节点
    {
      id: `${flowId}-root-need-plan`,
      source: `${flowId}-root`,
      target: `${flowId}-need-plan`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-root-budget`,
      source: `${flowId}-root`,
      target: `${flowId}-budget`,
      type: "custom",
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-root-catering`,
      source: `${flowId}-root`,
      target: `${flowId}-catering`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-root-project-plan`,
      source: `${flowId}-root`,
      target: `${flowId}-project-plan`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },

    // 二级节点到三级节点
    {
      id: `${flowId}-need-plan-detail`,
      source: `${flowId}-need-plan`,
      target: `${flowId}-activity-detail`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-need-plan-detail1`,
      source: `${flowId}-need-plan`,
      target: `${flowId}-activity-detail1`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-budget-control`,
      source: `${flowId}-budget`,
      target: `${flowId}-budget-control`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-budget-control2`,
      source: `${flowId}-budget`,
      target: `${flowId}-budget-control2`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-catering-bbq`,
      source: `${flowId}-catering`,
      target: `${flowId}-bbq`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-project-plan-task`,
      source: `${flowId}-project-plan`,
      target: `${flowId}-task-node`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    // 三级节点到智能体
    {
      id: `${flowId}-task-agent`,
      source: `${flowId}-task-node`,
      target: `${flowId}-agent1`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-task-node2`,
      source: `${flowId}-project-plan`,
      target: `${flowId}-task-node2`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    // 智能体到底部卡片

    {
      id: `${flowId}-agent-card1`,
      source: `${flowId}-bbq`,
      target: `${flowId}-card1`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },

    {
      id: `${flowId}-card1-1`,
      source: `${flowId}-card1`,
      target: `${flowId}-card1-1`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-card1-2`,
      source: `${flowId}-card1`,
      target: `${flowId}-card1-2`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-card1-3`,
      source: `${flowId}-card1`,
      target: `${flowId}-card1-3`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },

    {
      id: `${flowId}-agent-card2`,
      source: `${flowId}-task-node`,
      target: `${flowId}-card2`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
    {
      id: `${flowId}-agent-card3`,
      source: `${flowId}-agent1`,
      target: `${flowId}-card3`,
      type: "custom",
      flowId,
      style: {
        stroke: "var(--color-bg-flow-conn)",
        strokeWidth: 2,
      },
      markerEnd: {
        type: MarkerType.Arrow,
        color: "var(--color-bg-flow-conn)",
        width: 20,
        height: 20,
      },
    },
  ];
};

// 自定义节点组件：文本节点
export const TextNode = ({
  data,
  isEditMode = true,
  onBrowseModeClick,
}: { data: FlowNodeData } & FlowModeProps) => {
  // 处理点击事件
  const handleClick = (e: React.MouseEvent) => {
    // 在浏览模式下，使用计数逻辑
    if (!isEditMode && onBrowseModeClick) {
      onBrowseModeClick(e);
      return;
    }

    // 编辑模式下的原有逻辑
    if (data.onClick && isEditMode) {
      data.onClick(e);
    }
  };

  // 如果 label 是 React 元素，我们需要重新渲染它
  if (React.isValidElement(data.label)) {
    const labelEl = data.label as React.ReactElement<Record<string, unknown>>;
    const updatedLabel = React.cloneElement(labelEl, {
      onClick: handleClick, // 传递点击事件
      children: React.Children.map((labelEl.props as Record<string, unknown>).children as React.ReactNode, (child) => {
        if (React.isValidElement<Record<string, unknown>>(child) && child.type === Button) {
          const childEl = child as React.ReactElement<Record<string, unknown>>;
          return React.cloneElement(childEl, {
            disabled: !isEditMode,
            onClick: (e: React.MouseEvent) => {
              // 阻止按钮自身的默认行为
              e.stopPropagation();

              // 在浏览模式下，使用计数逻辑
              if (!isEditMode && onBrowseModeClick) {
                onBrowseModeClick(e);
                return;
              }

              // 编辑模式下的按钮点击逻辑
              const childOnClick = childEl.props.onClick as ((e: React.MouseEvent) => void) | undefined;
              if (childOnClick && isEditMode) {
                childOnClick(e);
              }
            },
          });
        }
        return child;
      }),
    });

    return (
      <div className="text-node" onClick={handleClick}>
        <Handle type="source" position={Position.Bottom} className="handle" />
        <Handle type="target" position={Position.Top} className="handle" />
        {updatedLabel}
      </div>
    );
  }

  return (
    <div className="text-node" onClick={handleClick}>
      <Handle type="source" position={Position.Bottom} className="handle" />
      <Handle type="target" position={Position.Top} className="handle" />
      {data.label}
    </div>
  );
};

export const BusinessNode = ({
  data,
  isEditMode,
  onBrowseModeClick,
}: { data: FlowNodeData } & FlowModeProps) => {
  const handleClick = (e: React.MouseEvent) => {
    // 在浏览模式下，使用计数逻辑
    if (!isEditMode && onBrowseModeClick) {
      onBrowseModeClick(e);
      return;
    }

    // 编辑模式下的原有逻辑
    if (data.onClick && isEditMode) {
      data.onClick(e);
    }
  };

  return (
    <div className="business-node-container" onClick={handleClick}>
      <Handle type="source" position={Position.Bottom} className="handle" />
      <Handle type="target" position={Position.Top} className="handle" />
      <div className="business-node-content">
        <span>{data.label}</span>
      </div>
    </div>
  );
};

// ============ 动态生成函数 ============

import type { RoleSuggestion, MetasoAgentSpec, LibraryAgent } from "@/api";
import type { SlotNodeData, SlotCardData } from "./types";

/**
 * 根据 requirements 和 suggestions 生成统一的树节点
 * 结构: 您的需求 → 需求条目(n条) → 岗位(n对n) → 岗位技能 → 推荐Agent → 更换Agent
 */
// eslint-disable-next-line react-refresh/only-export-components
export const generateUnifiedNodes = (
  flowId: string,
  baseX: number,
  baseY: number,
  requirements: Requirement[],
  suggestions: RoleSuggestion[],
  modeProps?: FlowModeProps,
): CustomFlowNode[] => {
  const { isEditMode = true, onBrowseModeClick } = modeProps || {};
  const nodes: CustomFlowNode[] = [];

  // 只取 type === "需求" 的条目（不显示交付标准）
  const reqItems = requirements.filter((r) => (r.type || "需求") === "需求");

  const reqSpacing = 200;
  const roleSpacing = 450;

  // L2 需求节点水平布局
  const reqTotalWidth = (reqItems.length - 1) * reqSpacing;
  const reqStartX = baseX - reqTotalWidth / 2;

  // L3 角色节点水平布局
  const roleTotalWidth = (suggestions.length - 1) * roleSpacing;
  const roleStartX = baseX - roleTotalWidth / 2;

  // level 1: 根节点 "您的需求"
  nodes.push({
    id: `${flowId}-root`,
    type: "text",
    position: { x: baseX, y: baseY },
    data: {
      label: "您的需求",
    },
    level: 1,
    flowId,
    isVisible: false,
    className: "custom-card-one",
  });

  // level 2: 各需求条目
  reqItems.forEach((req, rIdx) => {
    nodes.push({
      id: `${flowId}-req-${rIdx}`,
      type: "business",
      position: { x: reqStartX + rIdx * reqSpacing, y: baseY + 140 },
      data: {
        label: req.content,
      },
      level: 2,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    });
  });

  // level 3+: 角色、技能、卡片
  suggestions.forEach((suggestion, sIdx) => {
    const roleX = roleStartX + sIdx * roleSpacing;
    const roleId = `${flowId}-role-${sIdx}`;

    // level 3: 角色名称
    nodes.push({
      id: roleId,
      type: "text",
      position: { x: roleX, y: baseY + 320 },
      data: {
        label: suggestion.role,
      },
      level: 3,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    });

    // level 4: 标签按钮
    const tags = suggestion.metasoAgent.tags || [];
    const tagsNodeId = `${flowId}-tags-${sIdx}`;
    nodes.push({
      id: tagsNodeId,
      type: "text",
      position: { x: roleX, y: baseY + 450 },
      data: {
        label: (
          <div className="container">
            {tags.slice(0, 4).map((skill, kIdx) => (
              <Button
                key={kIdx}
                className="custom-btn"
                disabled={!isEditMode}
                // onClick={(e) => {
                //   e.stopPropagation();
                //   if (!isEditMode && onBrowseModeClick) {
                //     onBrowseModeClick(e);
                //   }
                // }}
              >
                {skill}
              </Button>
            ))}
          </div>
        ),
      },
      level: 4,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    });

    // level 5: Agent 卡片
    const isMetasoDefault = suggestion.defaultIsMetaso;
    const metaso = suggestion.metasoAgent;
    const library = suggestion.libraryAgent;

    if (isMetasoDefault) {
      nodes.push({
        id: `${flowId}-card-${sIdx}`,
        type: "card",
        position: { x: roleX - 50, y: baseY + 600 },
        data: {
          avatar: library?.avatar || "",
          title: "专属智能体",
          price: library ? `¥${library.costPerMin || 0}/分钟` : "",
          buttonText: "了解更多",
          hasChild: true,
          isExpanded: false,
          _role: suggestion.role,
          _roleSuggestion: suggestion,
          onClick: (e: React.MouseEvent) => {
            if (!isEditMode && onBrowseModeClick) {
              onBrowseModeClick(e);
            }
          },
        },
        level: 5.1,
        flowId,
        isVisible: false,
        className: "custom-card-node",
      });
    } else {
      nodes.push({
        id: `${flowId}-card-${sIdx}`,
        type: "card",
        position: { x: roleX - 50, y: baseY + 600 },
        data: {
          avatar:
            library?.avatar ||
            randomAvatar(),
          title: library?.name || metaso.name,
          price: library ? `¥${library.costPerMin || 0}/分钟` : "",
          buttonText: "了解更多",
          hasChild: true,
          isExpanded: false,
          _role: suggestion.role,
          _roleSuggestion: suggestion,
          onClick: (e: React.MouseEvent) => {
            if (!isEditMode && onBrowseModeClick) {
              onBrowseModeClick(e);
            }
          },
        },
        level: 5,
        flowId,
        isVisible: false,
        className: "custom-card-one",
      });
    }
  });

  return nodes;
};

/**
 * 生成统一树的连线
 * 需求→岗位 之间为 n对n 关系（基于 assignedRequirements）
 */
// eslint-disable-next-line react-refresh/only-export-components
export const generateUnifiedEdges = (
  flowId: string,
  requirements: Requirement[],
  suggestions: RoleSuggestion[],
) => {
  const edges: CustomFlowEdge[] = [];
  const edgeStyle = {
    stroke: "var(--color-bg-flow-conn)",
    strokeWidth: 2,
  };
  const markerEnd = {
    type: MarkerType.Arrow,
    color: "var(--color-bg-flow-conn)",
    width: 20,
    height: 20,
  };

  // 只取 type === "需求" 的条目
  const reqItems = requirements.filter((r) => (r.type || "需求") === "需求");

  // root → 每个需求
  reqItems.forEach((_req, rIdx) => {
    edges.push({
      id: `${flowId}-root-to-req-${rIdx}`,
      source: `${flowId}-root`,
      target: `${flowId}-req-${rIdx}`,
      type: "custom",
      flowId,
      style: edgeStyle,
      markerEnd,
    });
  });

  // 需求 → 角色 (n对n，基于 assignedRequirements)
  suggestions.forEach((suggestion, sIdx) => {
    const roleId = `${flowId}-role-${sIdx}`;
    const tagsNodeId = `${flowId}-tags-${sIdx}`;
    const cardId = `${flowId}-card-${sIdx}`;
    const assigned = suggestion.metasoAgent.assignedRequirements || [];

    if (assigned.length === 0) {
      // 没有分配信息，连接到所有需求
      reqItems.forEach((_req, rIdx) => {
        edges.push({
          id: `${flowId}-req-${rIdx}-to-role-${sIdx}`,
          source: `${flowId}-req-${rIdx}`,
          target: roleId,
          type: "custom",
          flowId,
          style: edgeStyle,
          markerEnd,
        });
      });
    } else {
      // 连接到对应的需求
      assigned.forEach((reqId) => {
        const rIdx = reqItems.findIndex((r) => String(r.id) === String(reqId));
        if (rIdx !== -1) {
          edges.push({
            id: `${flowId}-req-${rIdx}-to-role-${sIdx}`,
            source: `${flowId}-req-${rIdx}`,
            target: roleId,
            type: "custom",
            flowId,
            style: edgeStyle,
            markerEnd,
          });
        }
      });
    }

    // role → tags
    edges.push({
      id: `${flowId}-role-${sIdx}-to-tags`,
      source: roleId,
      target: tagsNodeId,
      type: "custom",
      flowId,
      style: edgeStyle,
      markerEnd,
    });

    // tags → card
    edges.push({
      id: `${flowId}-tags-${sIdx}-to-card`,
      source: tagsNodeId,
      target: cardId,
      type: "custom",
      flowId,
      style: edgeStyle,
      markerEnd,
    });
  });

  return edges;
};

// ============ 流式增量生成函数 ============

const EDGE_STYLE = {
  stroke: "var(--color-bg-flow-conn)",
  strokeWidth: 2,
};
const MARKER_END = {
  type: MarkerType.Arrow,
  color: "var(--color-bg-flow-conn)",
  width: 20,
  height: 20,
};

/**
 * 计算角色节点的布局参数
 */
export interface StreamingLayoutConfig {
  flowId: string;
  baseX: number;
  baseY: number;
  roleSpacing: number;
  reqSpacing: number;
}

/**
 * 生成初始节点：根节点 + 需求节点
 */
// eslint-disable-next-line react-refresh/only-export-components
export const generateInitialNodes = (
  config: StreamingLayoutConfig,
  requirements: Requirement[],
  // modeProps?: FlowModeProps
): CustomFlowNode[] => {
  const { flowId, baseX, baseY, reqSpacing } = config;
  // const { isEditMode = true, onBrowseModeClick } = modeProps || {};
  const nodes: CustomFlowNode[] = [];

  // 只取 type === "需求" 的条目
  const reqItems = requirements.filter((r) => (r.type || "需求") === "需求");
  const reqTotalWidth = (reqItems.length - 1) * reqSpacing;
  const reqStartX = baseX - reqTotalWidth / 2;

  // level 1: 根节点 "您的需求"
  nodes.push({
    id: `${flowId}-root`,
    type: "text",
    position: { x: baseX, y: baseY },
    data: {
      label: "您的需求",
      // onClick: (e: React.MouseEvent) => {
      //   // 浏览模式下使用计数逻辑
      //   if (!isEditMode && onBrowseModeClick) {
      //     onBrowseModeClick(e);
      //   }
      // },
    },
    level: 1,
    flowId,
    isVisible: false,
    className: "custom-card-one",
  });

  // level 2: 各需求条目
  reqItems.forEach((req, rIdx) => {
    nodes.push({
      id: `${flowId}-req-${rIdx}`,
      type: "business",
      position: { x: reqStartX + rIdx * reqSpacing, y: baseY + 140 },
      data: {
        label: req.content,
      },
      level: 2,
      flowId,
      isVisible: false,
      className: "custom-card-one",
    });
  });

  return nodes;
};

/**
 * 生成初始边：根节点到需求节点的连线
 */
// eslint-disable-next-line react-refresh/only-export-components
export const generateInitialEdges = (
  config: StreamingLayoutConfig,
  requirements: Requirement[],
) => {
  const { flowId } = config;
  const edges: CustomFlowEdge[] = [];

  const reqItems = requirements.filter((r) => (r.type || "需求") === "需求");

  reqItems.forEach((_req, rIdx) => {
    edges.push({
      id: `${flowId}-root-to-req-${rIdx}`,
      source: `${flowId}-root`,
      target: `${flowId}-req-${rIdx}`,
      type: "custom",
      flowId,
      style: EDGE_STYLE,
      markerEnd: MARKER_END,
    });
  });

  return edges;
};

/**
 * 生成角色占位节点（role_start 时调用）
 */
// eslint-disable-next-line react-refresh/only-export-components
export const generateRolePlaceholderNode = (
  config: StreamingLayoutConfig,
  roleIndex: number,
  totalRoles: number,
): CustomFlowNode => {
  const { flowId, baseX, baseY, roleSpacing } = config;
  const roleTotalWidth = (totalRoles - 1) * roleSpacing;
  const roleStartX = baseX - roleTotalWidth / 2;
  const roleX = roleStartX + roleIndex * roleSpacing;

  return {
    id: `${flowId}-role-${roleIndex}`,
    type: "text",
    position: { x: roleX, y: baseY + 320 },
    data: { label: "分析中...", _isLoading: true },
    level: 3,
    flowId,
    isVisible: false,
    className: "custom-card-one streaming-placeholder",
  };
};

/**
 * 更新角色节点（role_end 时调用）
 */
// eslint-disable-next-line react-refresh/only-export-components
export const updateRoleNodeData = (
  roleName: string,
): Partial<CustomFlowNode["data"]> => {
  return {
    label: roleName,
    _isLoading: false,
  };
};

/**
 * 生成角色完整节点组（agent_matched 时调用）：角色 + 技能 + 卡片
 *
 * @param parentRequirementIndices - 后端传来的父需求节点索引（0-based），
 *   如果提供则直接使用，否则回退到文本匹配逻辑
 */
// eslint-disable-next-line react-refresh/only-export-components
export const generateRoleNodeGroup = (
  config: StreamingLayoutConfig,
  roleIndex: number,
  totalRoles: number,
  role: string,
  metasoAgent: MetasoAgentSpec,
  libraryAgent: LibraryAgent | null,
  defaultIsMetaso: boolean,
  requirements: Requirement[],
  parentRequirementIndices?: number[],
  modeProps?: FlowModeProps,
): { nodes: CustomFlowNode[]; edges: CustomFlowEdge[] } => {
  const { flowId, baseX, baseY, roleSpacing } = config;
  const { isEditMode = true } = modeProps || {};
  const roleTotalWidth = (totalRoles - 1) * roleSpacing;
  const roleStartX = baseX - roleTotalWidth / 2;
  const roleX = roleStartX + roleIndex * roleSpacing;

  const nodes: CustomFlowNode[] = [];
  const edges: CustomFlowEdge[] = [];

  const roleId = `${flowId}-role-${roleIndex}`;
  const tagsNodeId = `${flowId}-tags-${roleIndex}`;
  const cardId = `${flowId}-card-${roleIndex}`;

  // level 3: 角色名称节点（更新已有占位节点或新建）
  nodes.push({
    id: roleId,
    type: "text",
    position: { x: roleX, y: baseY + 320 },
    data: {
      label: role,
    },
    level: 3,
    flowId,
    isVisible: false,
    className: "custom-card-one",
  });

  // level 4: 标签按钮
  const tags = metasoAgent.tags || [];
  nodes.push({
    id: tagsNodeId,
    type: "text",
    position: { x: roleX, y: baseY + 450 },
    data: {
      label: (
        <div className="container">
          {tags.slice(0, 4).map((skill, kIdx) => (
            <Button
              key={kIdx}
              className="custom-btn"
              disabled={!isEditMode}
              // onClick={(e) => {
              //   e.stopPropagation();
              //   // 浏览模式下使用计数逻辑
              //   if (!isEditMode && onBrowseModeClick) {
              //     onBrowseModeClick(e);
              //   }
              // }}
            >
              {skill}
            </Button>
          ))}
        </div>
      ),
    },
    level: 4,
    flowId,
    isVisible: false,
    className: "custom-card-one",
  });

  // level 5: Agent 卡片
  const suggestion: RoleSuggestion = {
    role,
    metasoAgent,
    libraryAgent,
    defaultIsMetaso,
    defaultAgentId: defaultIsMetaso
      ? metasoAgent.agentId
      : libraryAgent?.agentId || metasoAgent.agentId,
  };

  // Agent 卡片：无论是 Metaso 还是库 Agent，都显示具体名称和信息
  const isMetaso = defaultIsMetaso;
  const agentName = isMetaso
    ? metasoAgent.name
    : libraryAgent?.name || metasoAgent.name;
  const agentAvatar = isMetaso
    ? randomAvatar()
    : libraryAgent?.avatar || randomAvatar();
  const agentPrice = libraryAgent?.costPerMin
    ? `¥${libraryAgent.costPerMin}/分钟`
    : "";
  const agentDescription = isMetaso
    ? metasoAgent.description
    : libraryAgent?.detail || libraryAgent?.duty || metasoAgent.description;

  // 构建槽位内的卡片数据
  const cardData: SlotCardData = {
    cardId: `${cardId}-card`,
    avatar: agentAvatar,
    title: agentName,
    subtitle: isMetaso ? "Powered By META SOTA" : undefined,
    price: agentPrice,
    description: agentDescription,
    tags: metasoAgent.tags || [],
    isMetaso,
    buttonText: "了解更多",
    _role: role,
    _roleSuggestion: suggestion,
    _agentId: isMetaso ? undefined : libraryAgent?.agentId,
  };

  // 构建槽位节点数据
  const slotData: SlotNodeData = {
    slotId: cardId,
    slotState: "locked", // 初始锁定，点击"换一个Agent"后解锁
    slotIndex: roleIndex,
    card: cardData,
    groupId: `${flowId}-group-${roleIndex}`, // 分组 ID，同组槽位可交换
    isPrimarySlot: true, // 主槽位
    isDropTarget: false,
    isExpanded: false,
  };

  nodes.push({
    id: cardId,
    type: "slot", // 使用槽位节点类型
    position: { x: roleX - 120, y: baseY + 600 },
    data: slotData,
    level: isMetaso ? 5.1 : 5,
    flowId,
    isVisible: false,
    draggable: false, // 槽位节点不可拖拽，只有卡片可以
    className: isMetaso ? "custom-card-node" : "custom-card-one",
  });

  // 生成边：需求 → 角色
  const reqItems = requirements.filter((r) => (r.type || "需求") === "需求");

  // 优先使用后端传来的 parentRequirementIndices
  if (parentRequirementIndices && parentRequirementIndices.length > 0) {
    // 使用后端传来的索引，直接生成边
    parentRequirementIndices.forEach((rIdx) => {
      if (rIdx >= 0 && rIdx < reqItems.length) {
        edges.push({
          id: `${flowId}-req-${rIdx}-to-role-${roleIndex}`,
          source: `${flowId}-req-${rIdx}`,
          target: roleId,
          type: "custom",
          flowId,
          style: EDGE_STYLE,
          markerEnd: MARKER_END,
        });
      }
    });
  } else {
    // 兼容旧逻辑：使用 assignedRequirements 文本匹配（作为降级方案）
    const assigned = metasoAgent.assignedRequirements || [];

    if (assigned.length === 0) {
      // 没有分配信息，连接到所有需求
      reqItems.forEach((_req, rIdx) => {
        edges.push({
          id: `${flowId}-req-${rIdx}-to-role-${roleIndex}`,
          source: `${flowId}-req-${rIdx}`,
          target: roleId,
          type: "custom",
          flowId,
          style: EDGE_STYLE,
          markerEnd: MARKER_END,
        });
      });
    } else {
      // 连接到对应的需求
      // assignedRequirements 可能是需求内容文本或 ID，需要同时支持多种匹配方式
      const normalizeText = (text: string) =>
        text.toLowerCase().replace(/[^\u4e00-\u9fa5a-z0-9]/g, "");

      assigned.forEach((reqIdOrContent) => {
        const normalizedAssigned = normalizeText(reqIdOrContent);
        const rIdx = reqItems.findIndex((r) => {
          // 1. ID 匹配
          if (String(r.id) === String(reqIdOrContent)) return true;
          // 2. 完全匹配
          if (r.content === reqIdOrContent) return true;
          // 3. 包含匹配
          if (
            r.content.includes(reqIdOrContent) ||
            reqIdOrContent.includes(r.content)
          )
            return true;
          // 4. 标准化后的模糊匹配
          const normalizedContent = normalizeText(r.content);
          if (
            normalizedContent.includes(normalizedAssigned) ||
            normalizedAssigned.includes(normalizedContent)
          )
            return true;
          // 5. 关键词匹配：提取中文关键词（至少2个字）进行匹配
          const keywords = reqIdOrContent.match(/[\u4e00-\u9fa5]{2,}/g) || [];
          return keywords.some((kw) => r.content.includes(kw));
        });
        if (rIdx !== -1) {
          edges.push({
            id: `${flowId}-req-${rIdx}-to-role-${roleIndex}`,
            source: `${flowId}-req-${rIdx}`,
            target: roleId,
            type: "custom",
            flowId,
            style: EDGE_STYLE,
            markerEnd: MARKER_END,
          });
        }
      });
    }
  }

  // role → tags
  edges.push({
    id: `${flowId}-role-${roleIndex}-to-tags`,
    source: roleId,
    target: tagsNodeId,
    type: "custom",
    flowId,
    style: EDGE_STYLE,
    markerEnd: MARKER_END,
  });

  // tags → card
  edges.push({
    id: `${flowId}-tags-${roleIndex}-to-card`,
    source: tagsNodeId,
    target: cardId,
    type: "custom",
    flowId,
    style: EDGE_STYLE,
    markerEnd: MARKER_END,
  });

  return { nodes, edges };
};
