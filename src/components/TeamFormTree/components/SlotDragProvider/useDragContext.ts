/**
 * useDragContext - 拖拽上下文 Hook
 *
 * 获取拖拽上下文，如果不在 SlotDragProvider 内使用则抛出错误。
 */

import { useContext } from "react";
import { SlotDragContext } from "./SlotDragProvider";
import type { SlotDragContextValue } from "../../types";

/**
 * 使用拖拽上下文
 *
 * @returns 拖拽上下文值
 * @throws 如果不在 SlotDragProvider 内使用则抛出错误
 */
export const useDragContext = (): SlotDragContextValue => {
  const context = useContext(SlotDragContext);
  if (!context) {
    throw new Error("useDragContext must be used within a SlotDragProvider");
  }
  return context;
};

/**
 * 安全使用拖拽上下文（不抛出错误）
 *
 * @returns 拖拽上下文值或 null
 */
export const useDragContextSafe = (): SlotDragContextValue | null => {
  return useContext(SlotDragContext);
};

export default useDragContext;
