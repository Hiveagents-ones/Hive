/**
 * SlotNode - 槽位节点组件
 *
 * ReactFlow 自定义节点，实现槽位+卡片的交互模式。
 * 连线锚点固定在槽位上，卡片可在同组槽位间拖拽交换。
 */

import React, { useCallback, useState } from "react";
import { Handle, Position } from "@xyflow/react";
import type { NodeProps } from "@xyflow/react";
import { SlotContainer } from "./SlotContainer";
import { DraggableCard } from "./DraggableCard";
import { SlotPlaceholder } from "./SlotPlaceholder";
import { useDragContextSafe } from "../SlotDragProvider";
import type { SlotNodeData, SlotCardData } from "../../types";
import "./SlotNode.css";

export interface SlotNodeProps extends Omit<NodeProps, 'data'> {
  data: SlotNodeData | Record<string, unknown>;
  /** 是否为编辑模式 */
  isEditMode?: boolean;
  /** 是否显示 Metaso loading */
  isSunLoading?: boolean;
  /** 浏览模式点击回调 */
  onBrowseModeClick?: (e?: React.MouseEvent) => void;
  /** 换一个 Agent 回调 */
  onChangeAgent?: (slotId: string, groupId: string) => void;
  /** 卡片交换回调 */
  onSwapCards?: (sourceSlotId: string, targetSlotId: string) => void;
}

/**
 * SlotNode 组件
 */
export const SlotNode: React.FC<SlotNodeProps> = ({
  id: _id,
  data: rawData,
  isEditMode = true,
  isSunLoading = false,
  onBrowseModeClick,
  onChangeAgent,
  onSwapCards,
}) => {
  // 安全转换 data，兼容 ReactFlow 的 Record<string, unknown> 类型
  const data = rawData as SlotNodeData;
  const {
    slotId,
    slotState,
    card,
    groupId,
    isPrimarySlot,
    isExpanded,
    isSwapping,
  } = data;

  // 本地拖拽目标状态
  const [isLocalDropTarget, setIsLocalDropTarget] = useState(false);

  // 获取拖拽上下文（如果存在）
  const dragContext = useDragContextSafe();

  // 判断是否锁定
  const isLocked = slotState === "locked";

  // 判断是否为有效的拖拽目标
  const isValidDropTarget =
    dragContext?.isDragging &&
    dragContext?.draggingCard?.sourceGroupId === groupId &&
    dragContext?.draggingCard?.sourceSlotId !== slotId &&
    !isLocked;

  // 拖拽开始处理
  const handleDragStart = useCallback(
    (cardData: SlotCardData, sourceSlotId: string, sourceGroupId: string) => {
      if (dragContext) {
        dragContext.startDrag(cardData, sourceSlotId, sourceGroupId);
      }
    },
    [dragContext]
  );

  // 拖拽结束处理
  const handleDragEnd = useCallback(() => {
    if (dragContext) {
      dragContext.endDrag();
    }
    setIsLocalDropTarget(false);
  }, [dragContext]);

  // 拖拽进入处理
  const handleDragEnter = useCallback(
    (targetSlotId: string) => {
      if (dragContext && isValidDropTarget) {
        dragContext.setTargetSlot(targetSlotId);
        setIsLocalDropTarget(true);
      }
    },
    [dragContext, isValidDropTarget]
  );

  // 拖拽离开处理
  const handleDragLeave = useCallback(
    (_targetSlotId: string) => {
      if (dragContext) {
        dragContext.setTargetSlot(null);
        setIsLocalDropTarget(false);
      }
    },
    [dragContext]
  );

  // 放置处理
  const handleDrop = useCallback(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (targetSlotId: string, _targetGroupId: string, dropData: any) => {
      const sourceSlotId = dropData.slotId as string;
      if (sourceSlotId !== targetSlotId) {
        if (onSwapCards) {
          onSwapCards(sourceSlotId, targetSlotId);
        } else if (dragContext) {
          dragContext.swapCards(sourceSlotId, targetSlotId);
        }
      }
      setIsLocalDropTarget(false);
    },
    [dragContext, onSwapCards]
  );

  // 换一个 Agent 点击处理
  const handleChangeAgent = useCallback(() => {
    if (!isEditMode && onBrowseModeClick) {
      onBrowseModeClick();
      return;
    }
    if (onChangeAgent) {
      onChangeAgent(slotId, groupId);
    }
  }, [isEditMode, onBrowseModeClick, onChangeAgent, slotId, groupId]);

  // 了解更多点击处理
  const handleKnowMore = useCallback(() => {
    if (!isEditMode && onBrowseModeClick) {
      onBrowseModeClick();
      return;
    }
    // TODO: 打开详情弹窗
  }, [isEditMode, onBrowseModeClick]);

  // 计算显示状态
  const showDropTarget = isLocalDropTarget || (isValidDropTarget && dragContext?.targetSlotId === slotId);

  // 阻止 ReactFlow 节点拖拽（槽位节点固定不动）
  // ReactFlow 使用 pointer 事件来初始化节点拖拽
  // 我们在捕获阶段阻止事件传播，但允许内部元素正常交互
  const handlePointerDownCapture = useCallback((e: React.PointerEvent) => {
    // 检查事件目标是否是可拖拽卡片或其子元素
    const target = e.target as HTMLElement;
    const draggableCard = target.closest('.draggable-card');

    // 如果点击的是卡片内部，不阻止事件（允许 HTML5 拖拽）
    if (draggableCard) {
      return;
    }

    // 其他区域阻止事件冒泡到 ReactFlow，防止节点被拖拽
    e.stopPropagation();
  }, []);

  return (
    <div
      className={`slot-node nodrag ${isLocked ? "slot-node--locked" : ""} ${isPrimarySlot ? "slot-node--primary" : "slot-node--candidate"} ${isExpanded ? "slot-node--expanded" : ""}`}
      onPointerDownCapture={handlePointerDownCapture}
    >
      {/* 顶部连线锚点 */}
      <Handle
        type="target"
        position={Position.Top}
        className="slot-node__handle slot-node__handle--target"
        style={{ visibility: "hidden" }}
      />

      {/* 槽位容器 */}
      <SlotContainer
        slotId={slotId}
        groupId={groupId}
        isDropTarget={showDropTarget}
        isLocked={isLocked}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {card ? (
          <DraggableCard
            cardData={card}
            slotId={slotId}
            groupId={groupId}
            draggable={isEditMode && !isLocked}
            isLocked={isLocked}
            isDragging={dragContext?.draggingCard?.sourceSlotId === slotId}
            isSwapping={isSwapping}
            isLoading={card.isMetaso && isSunLoading}
            isPrimarySlot={isPrimarySlot}
            onDragStart={handleDragStart}
            onDragEnd={handleDragEnd}
            onKnowMore={handleKnowMore}
            onChangeAgent={handleChangeAgent}
          />
        ) : (
          <SlotPlaceholder
            text="拖入智能体"
            isDropTarget={showDropTarget}
          />
        )}
      </SlotContainer>

      {/* 底部连线锚点 */}
      <Handle
        type="source"
        position={Position.Bottom}
        className="slot-node__handle slot-node__handle--source"
        style={{ visibility: "hidden" }}
      />
    </div>
  );
};

export default SlotNode;
