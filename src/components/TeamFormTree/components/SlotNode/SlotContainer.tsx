/**
 * SlotContainer - 槽位容器组件
 *
 * 包裹卡片或占位符，处理拖放目标逻辑。
 */

import React, { useCallback } from "react";

export interface SlotContainerProps {
  /** 子元素（卡片或占位符） */
  children: React.ReactNode;
  /** 槽位 ID */
  slotId: string;
  /** 分组 ID */
  groupId: string;
  /** 是否为拖拽目标 */
  isDropTarget?: boolean;
  /** 槽位状态是否锁定 */
  isLocked?: boolean;
  /** 拖拽进入回调 */
  onDragEnter?: (slotId: string) => void;
  /** 拖拽离开回调 */
  onDragLeave?: (slotId: string) => void;
  /** 放置回调 */
  onDrop?: (slotId: string, groupId: string, data: unknown) => void;
}

/**
 * SlotContainer 组件
 */
export const SlotContainer: React.FC<SlotContainerProps> = ({
  children,
  slotId,
  groupId,
  isDropTarget = false,
  isLocked = false,
  onDragEnter,
  onDragLeave,
  onDrop,
}) => {
  // 拖拽进入处理
  const handleDragEnter = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();

      if (isLocked) return;

      if (onDragEnter) {
        onDragEnter(slotId);
      }
    },
    [slotId, isLocked, onDragEnter]
  );

  // 拖拽悬停处理
  const handleDragOver = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();

      if (isLocked) {
        e.dataTransfer.dropEffect = "none";
      } else {
        e.dataTransfer.dropEffect = "move";
      }
    },
    [isLocked]
  );

  // 拖拽离开处理
  const handleDragLeave = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();

      if (onDragLeave) {
        onDragLeave(slotId);
      }
    },
    [slotId, onDragLeave]
  );

  // 放置处理
  const handleDrop = useCallback(
    (e: React.DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      e.stopPropagation();

      if (isLocked) return;

      try {
        const jsonData = e.dataTransfer.getData("application/json");
        if (jsonData) {
          const data = JSON.parse(jsonData);
          // 检查是否为同一分组
          if (data.groupId === groupId && data.slotId !== slotId) {
            if (onDrop) {
              onDrop(slotId, groupId, data);
            }
          }
        }
      } catch (err) {
        console.error("Failed to parse drop data:", err);
      }
    },
    [slotId, groupId, isLocked, onDrop]
  );

  return (
    <div
      className={`slot-container ${isDropTarget ? "slot-container--drop-target" : ""} ${isLocked ? "slot-container--locked" : ""}`}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {children}
    </div>
  );
};

export default SlotContainer;
