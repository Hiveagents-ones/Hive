export interface ProjectDemandItemProps {
  id: number;
  title: string;
  showMore: boolean;
  list: string[];
}

export interface ProjectDemandTabItemProps {
  id: number;
  label: string;
}

// ============ 需求状态相关类型 ============

/**
 * 需求/交付标准的状态
 */
export type RequirementStatus =
  | 'pending'        // 待执行
  | 'coding'         // 编码中
  | 'code_complete'  // 待合并
  | 'merging'        // 合并中（预留）
  | 'merged'         // 已合并
  | 'in_progress'    // 进行中（兼容旧逻辑）
  | 'passed'         // 已完成
  | 'failed';        // 未通过

/**
 * 交付标准状态项
 */
export interface DeliveryStandardStatusItem {
  /** 交付标准内容 */
  content: string;
  /** 交付标准状态 */
  status: RequirementStatus;
  /** 失败原因（可选） */
  reason?: string;
}

/**
 * 需求状态项
 */
export interface RequirementStatusItem {
  /** 需求 ID，如 "REQ-001" */
  id: string;
  /** 需求内容/标题 */
  title: string;
  /** 需求状态 */
  status: RequirementStatus;
  /** 是否正在执行（用于高亮显示） */
  isCurrentExecuting: boolean;
  /** UI 展开状态 */
  showMore: boolean;
  /** 交付标准列表 */
  list: DeliveryStandardStatusItem[];
}

/**
 * 后端 acceptance_map 中的验收标准结果
 */
export interface CriterionResult {
  /** 验收标准内容 */
  criterion: string;
  /** 是否通过 */
  passed: boolean;
  /** 失败原因（可选） */
  reason?: string;
}

/**
 * 后端 acceptance_map 中的单个需求验收结果
 */
export interface RequirementAcceptanceResult {
  /** 是否通过 */
  is_passed: boolean;
  /** 通过率 (0.0 - 1.0) */
  pass_rate: number;
  /** 各验收标准的结果 */
  criteria_results: CriterionResult[];
}

/**
 * 后端 acceptance_map 类型
 * key 是需求 ID，如 "REQ-001"
 */
export type AcceptanceMap = Record<string, RequirementAcceptanceResult>;

/**
 * 后端 parsed_spec 中的单个需求
 */
export interface ParsedRequirement {
  /** 需求 ID */
  id: string;
  /** 需求内容 */
  content: string;
  /** 需求类型（可选） */
  type?: string;
  /** 验收标准列表 */
  acceptance_criteria?: string[];
  /** 标签（可选） */
  tags?: string[];
}
