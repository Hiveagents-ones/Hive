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

export const useDragContextSafe = (): SlotDragContextValue => {
  const context = useContext(SlotDragContext);
  
  // 核心优化：获取不到 Context 时抛出明确错误，而非返回 null
  if (context === undefined || context === null) {
    throw new Error(
      'useDragContextSafe 必须在 SlotDragProvider 组件内部使用！\n' +
      '请检查：\n' +
      '1. 是否包裹了 SlotDragProvider\n' +
      '2. Provider 是否在当前组件的父级/祖先级'
    );
  }

  return context;
};

export default useDragContext;
