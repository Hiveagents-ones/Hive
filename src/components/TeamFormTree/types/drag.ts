/**
 * Drag Types - 拖拽相关类型定义
 */

import type { SlotCardData } from "./slot";

/**
 * 正在拖拽的卡片信息
 */
export interface DraggingCardInfo {
  /** 卡片数据 */
  cardData: SlotCardData;
  /** 源槽位 ID */
  sourceSlotId: string;
  /** 源分组 ID */
  sourceGroupId: string;
}

/**
 * 拖拽上下文值
 */
export interface SlotDragContextValue {
  /** 是否正在拖拽 */
  isDragging: boolean;
  /** 正在拖拽的卡片信息 */
  draggingCard: DraggingCardInfo | null;
  /** 目标槽位 ID */
  targetSlotId: string | null;
  /** 开始拖拽 */
  startDrag: (cardData: SlotCardData, slotId: string, groupId: string) => void;
  /** 结束拖拽 */
  endDrag: () => void;
  /** 设置目标槽位 */
  setTargetSlot: (slotId: string | null) => void;
  /** 执行卡片交换 */
  swapCards: (sourceSlotId: string, targetSlotId: string) => void;
}
