/**
 * Slot Types - 槽位相关类型定义
 */

import type { RoleSuggestion } from "@/api";

/**
 * 槽位状态
 * - unlocked: 解锁状态，允许拖拽交换
 * - locked: 锁定状态，不允许拖拽
 */
export type SlotState = "unlocked" | "locked";

/**
 * 槽位内的卡片数据
 */
export interface SlotCardData {
  /** 卡片唯一标识 */
  cardId: string;
  /** 头像 URL */
  avatar: string;
  /** 标题（Agent 名称） */
  title: string;
  /** 副标题 */
  subtitle?: string;
  /** 价格信息 */
  price?: string;
  /** 描述信息 */
  description?: string;
  /** 标签列表 */
  tags?: string[];
  /** 是否为 Metaso Agent */
  isMetaso: boolean;
  /** 按钮文本 */
  buttonText?: string;
  /** 角色名称（内部数据） */
  _role?: string;
  /** 角色建议数据（内部数据） */
  _roleSuggestion?: RoleSuggestion;
  /** 后端 Agent ID，用于确认团队时引用已有 Agent（内部数据） */
  _agentId?: string | number;
}

/**
 * 槽位节点数据
 */
export interface SlotNodeData {
  /** 槽位唯一标识 */
  slotId: string;
  /** 槽位状态 */
  slotState: SlotState;
  /** 槽位在组内的索引 */
  slotIndex: number;
  /** 槽位内的卡片数据（null 表示空槽位） */
  card: SlotCardData | null;
  /** 角色分组 ID，用于限制拖拽范围 */
  groupId: string;
  /** 是否为主槽位（vs 候选槽位） */
  isPrimarySlot: boolean;
  /** 是否为拖拽目标 */
  isDropTarget: boolean;
  /** 候选槽位是否展开 */
  isExpanded: boolean;
  /** 子槽位 ID 列表（仅主槽位有此字段） */
  childSlotIds?: string[];
  /** 卡片是否正在执行交换动画 */
  isSwapping?: boolean;
  /** 允许额外属性以兼容 ReactFlow */
  [key: string]: unknown;
}

/**
 * 槽位节点（扩展 ReactFlow Node）
 */
export interface SlotNode {
  id: string;
  type: "slot";
  position: { x: number; y: number };
  originalPosition?: { x: number; y: number };
  data: SlotNodeData;
  flowId: string;
  level: number;
  isVisible: boolean;
  className?: string;
  /** 槽位节点不可通过 ReactFlow 拖拽，固定为 false */
  draggable?: boolean;
}
