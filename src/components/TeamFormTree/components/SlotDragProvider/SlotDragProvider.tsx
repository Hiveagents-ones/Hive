/**
 * SlotDragProvider - 槽位拖拽上下文提供者
 *
 * 管理卡片拖拽状态，提供拖拽相关的操作方法。
 */

import React, { createContext, useState, useCallback, useMemo } from "react";
import type { SlotCardData, SlotDragContextValue, DraggingCardInfo } from "../../types";

/**
 * 拖拽上下文
 */
// eslint-disable-next-line react-refresh/only-export-components
export const SlotDragContext = createContext<SlotDragContextValue | undefined>(undefined);

export interface SlotDragProviderProps {
  children: React.ReactNode;
  /**
   * 卡片交换回调
   * @param sourceSlotId 源槽位 ID
   * @param targetSlotId 目标槽位 ID
   */
  onSwapCards?: (sourceSlotId: string, targetSlotId: string) => void;
}

/**
 * SlotDragProvider 组件
 *
 * 提供拖拽上下文，管理拖拽状态和卡片交换逻辑。
 */
export const SlotDragProvider: React.FC<SlotDragProviderProps> = ({
  children,
  onSwapCards,
}) => {
  // 拖拽状态
  const [isDragging, setIsDragging] = useState(false);
  const [draggingCard, setDraggingCard] = useState<DraggingCardInfo | null>(null);
  const [targetSlotId, setTargetSlotIdState] = useState<string | null>(null);

  /**
   * 开始拖拽
   */
  const startDrag = useCallback(
    (cardData: SlotCardData, slotId: string, groupId: string) => {
      setIsDragging(true);
      setDraggingCard({
        cardData,
        sourceSlotId: slotId,
        sourceGroupId: groupId,
      });
    },
    []
  );

  /**
   * 结束拖拽
   */
  const endDrag = useCallback(() => {
    setIsDragging(false);
    setDraggingCard(null);
    setTargetSlotIdState(null);
  }, []);

  /**
   * 设置目标槽位
   */
  const setTargetSlot = useCallback((slotId: string | null) => {
    setTargetSlotIdState(slotId);
  }, []);

  /**
   * 执行卡片交换
   */
  const swapCards = useCallback(
    (sourceSlotId: string, targetSlotId: string) => {
      if (onSwapCards) {
        onSwapCards(sourceSlotId, targetSlotId);
      }
      // 结束拖拽状态
      endDrag();
    },
    [onSwapCards, endDrag]
  );

  // 上下文值（使用 useMemo 优化）
  const contextValue = useMemo<SlotDragContextValue>(
    () => ({
      isDragging,
      draggingCard,
      targetSlotId,
      startDrag,
      endDrag,
      setTargetSlot,
      swapCards,
    }),
    [isDragging, draggingCard, targetSlotId, startDrag, endDrag, setTargetSlot, swapCards]
  );

  return (
    <SlotDragContext.Provider value={contextValue}>
      {children}
    </SlotDragContext.Provider>
  );
};

export default SlotDragProvider;
