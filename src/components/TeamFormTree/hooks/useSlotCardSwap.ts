/**
 * useSlotCardSwap - 槽位卡片交换 Hook
 *
 * 提供槽位间卡片交换的核心逻辑。
 */

import { useCallback } from "react";
import type { Node } from "@xyflow/react";
import type { SlotNodeData, SlotCardData } from "../types";

/**
 * 判断节点是否为槽位节点
 */
const isSlotNode = (node: Node): node is Node & { data: SlotNodeData } => {
  return node.type === "slot" && node.data && "slotId" in node.data;
};

export interface UseSlotCardSwapOptions {
  /**
   * 设置节点的函数
   */
  setNodes: React.Dispatch<React.SetStateAction<Node[]>>;
  /**
   * 交换成功回调
   */
  onSwapSuccess?: (sourceSlotId: string, targetSlotId: string) => void;
  /**
   * 交换失败回调
   */
  onSwapError?: (error: string) => void;
}

export interface UseSlotCardSwapReturn {
  /**
   * 交换两个槽位的卡片
   */
  swapCards: (sourceSlotId: string, targetSlotId: string) => void;
  /**
   * 将卡片移动到空槽位
   */
  moveCardToEmptySlot: (sourceSlotId: string, targetSlotId: string) => void;
  /**
   * 清空槽位的卡片
   */
  clearSlotCard: (slotId: string) => void;
  /**
   * 设置槽位的卡片
   */
  setSlotCard: (slotId: string, card: SlotCardData | null) => void;
  /**
   * 解锁槽位
   */
  unlockSlot: (slotId: string) => void;
  /**
   * 锁定槽位
   */
  lockSlot: (slotId: string) => void;
  /**
   * 批量解锁同组槽位
   */
  unlockGroupSlots: (groupId: string) => void;
  /**
   * 批量锁定同组槽位
   */
  lockGroupSlots: (groupId: string) => void;
}

/**
 * useSlotCardSwap Hook
 *
 * 提供槽位卡片交换的所有操作方法。
 */
export const useSlotCardSwap = ({
  setNodes,
  onSwapSuccess,
  onSwapError,
}: UseSlotCardSwapOptions): UseSlotCardSwapReturn => {
  /**
   * 交换两个槽位的卡片
   */
  const swapCards = useCallback(
    (sourceSlotId: string, targetSlotId: string) => {
      // 先设置 isSwapping 动画状态
      setNodes((prevNodes) => {
        // 找到源槽位和目标槽位
        const sourceNode = prevNodes.find(
          (n) => isSlotNode(n) && n.data.slotId === sourceSlotId
        );
        const targetNode = prevNodes.find(
          (n) => isSlotNode(n) && n.data.slotId === targetSlotId
        );

        // 验证
        if (!sourceNode || !targetNode) {
          onSwapError?.("槽位不存在");
          return prevNodes;
        }

        if (!isSlotNode(sourceNode) || !isSlotNode(targetNode)) {
          onSwapError?.("无效的槽位节点");
          return prevNodes;
        }

        // 验证是否为同一分组
        if (sourceNode.data.groupId !== targetNode.data.groupId) {
          onSwapError?.("不能跨组交换卡片");
          return prevNodes;
        }

        // 验证槽位状态
        if (sourceNode.data.slotState === "locked" || targetNode.data.slotState === "locked") {
          onSwapError?.("锁定的槽位不能交换");
          return prevNodes;
        }

        // 获取两个槽位的卡片
        const sourceCard = sourceNode.data.card;
        const targetCard = targetNode.data.card;

        // 交换卡片并设置 isSwapping 动画状态
        const newNodes = prevNodes.map((node) => {
          if (!isSlotNode(node)) return node;

          if (node.data.slotId === sourceSlotId) {
            return {
              ...node,
              data: {
                ...node.data,
                card: targetCard,
                isSwapping: true,
              },
            };
          }

          if (node.data.slotId === targetSlotId) {
            return {
              ...node,
              data: {
                ...node.data,
                card: sourceCard,
                isSwapping: true,
              },
            };
          }

          return node;
        });

        // 回调
        onSwapSuccess?.(sourceSlotId, targetSlotId);

        return newNodes;
      });

      // 动画结束后重置 isSwapping 状态（动画时长 400ms）
      setTimeout(() => {
        setNodes((prevNodes) =>
          prevNodes.map((node) => {
            if (
              isSlotNode(node) &&
              (node.data.slotId === sourceSlotId || node.data.slotId === targetSlotId)
            ) {
              return {
                ...node,
                data: {
                  ...node.data,
                  isSwapping: false,
                },
              };
            }
            return node;
          })
        );
      }, 400);
    },
    [setNodes, onSwapSuccess, onSwapError]
  );

  /**
   * 将卡片移动到空槽位
   */
  const moveCardToEmptySlot = useCallback(
    (sourceSlotId: string, targetSlotId: string) => {
      setNodes((prevNodes) => {
        const sourceNode = prevNodes.find(
          (n) => isSlotNode(n) && n.data.slotId === sourceSlotId
        );
        const targetNode = prevNodes.find(
          (n) => isSlotNode(n) && n.data.slotId === targetSlotId
        );

        if (!sourceNode || !targetNode) {
          onSwapError?.("槽位不存在");
          return prevNodes;
        }

        if (!isSlotNode(sourceNode) || !isSlotNode(targetNode)) {
          onSwapError?.("无效的槽位节点");
          return prevNodes;
        }

        // 目标槽位必须为空
        if (targetNode.data.card !== null) {
          // 如果目标不为空，执行交换
          return prevNodes;
        }

        const sourceCard = sourceNode.data.card;
        if (!sourceCard) {
          onSwapError?.("源槽位没有卡片");
          return prevNodes;
        }

        return prevNodes.map((node) => {
          if (!isSlotNode(node)) return node;

          if (node.data.slotId === sourceSlotId) {
            return {
              ...node,
              data: {
                ...node.data,
                card: null,
              },
            };
          }

          if (node.data.slotId === targetSlotId) {
            return {
              ...node,
              data: {
                ...node.data,
                card: sourceCard,
              },
            };
          }

          return node;
        });
      });
    },
    [setNodes, onSwapError]
  );

  /**
   * 清空槽位的卡片
   */
  const clearSlotCard = useCallback(
    (slotId: string) => {
      setNodes((prevNodes) =>
        prevNodes.map((node) => {
          if (isSlotNode(node) && node.data.slotId === slotId) {
            return {
              ...node,
              data: {
                ...node.data,
                card: null,
              },
            };
          }
          return node;
        })
      );
    },
    [setNodes]
  );

  /**
   * 设置槽位的卡片
   */
  const setSlotCard = useCallback(
    (slotId: string, card: SlotCardData | null) => {
      setNodes((prevNodes) =>
        prevNodes.map((node) => {
          if (isSlotNode(node) && node.data.slotId === slotId) {
            return {
              ...node,
              data: {
                ...node.data,
                card,
              },
            };
          }
          return node;
        })
      );
    },
    [setNodes]
  );

  /**
   * 解锁槽位
   */
  const unlockSlot = useCallback(
    (slotId: string) => {
      setNodes((prevNodes) =>
        prevNodes.map((node) => {
          if (isSlotNode(node) && node.data.slotId === slotId) {
            return {
              ...node,
              data: {
                ...node.data,
                slotState: "unlocked",
              },
            };
          }
          return node;
        })
      );
    },
    [setNodes]
  );

  /**
   * 锁定槽位
   */
  const lockSlot = useCallback(
    (slotId: string) => {
      setNodes((prevNodes) =>
        prevNodes.map((node) => {
          if (isSlotNode(node) && node.data.slotId === slotId) {
            return {
              ...node,
              data: {
                ...node.data,
                slotState: "locked",
              },
            };
          }
          return node;
        })
      );
    },
    [setNodes]
  );

  /**
   * 批量解锁同组槽位
   */
  const unlockGroupSlots = useCallback(
    (groupId: string) => {
      setNodes((prevNodes) =>
        prevNodes.map((node) => {
          if (isSlotNode(node) && node.data.groupId === groupId) {
            return {
              ...node,
              data: {
                ...node.data,
                slotState: "unlocked",
              },
            };
          }
          return node;
        })
      );
    },
    [setNodes]
  );

  /**
   * 批量锁定同组槽位
   */
  const lockGroupSlots = useCallback(
    (groupId: string) => {
      setNodes((prevNodes) =>
        prevNodes.map((node) => {
          if (isSlotNode(node) && node.data.groupId === groupId) {
            return {
              ...node,
              data: {
                ...node.data,
                slotState: "locked",
              },
            };
          }
          return node;
        })
      );
    },
    [setNodes]
  );

  return {
    swapCards,
    moveCardToEmptySlot,
    clearSlotCard,
    setSlotCard,
    unlockSlot,
    lockSlot,
    unlockGroupSlots,
    lockGroupSlots,
  };
};

export default useSlotCardSwap;
