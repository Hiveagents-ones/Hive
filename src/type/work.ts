import type {
  ArtifactEvent,
  AgentEvent,
  ExecutionProgressEvent,
  ExecutionStatus,
  ToolEvent,
  TaskBoardEvent,
  CollaborationEvent,
  FiletreeUpdatedEvent,
} from "@/api/execution";
import type { DataNode } from "antd/es/tree";

export interface WorkProps {
  onClosePage: () => void;
  projectId?: number;
  /** SSE 实时推送的工件创建事件 */
  sseArtifacts?: ArtifactEvent[];
  /** 执行轮次 ID，用于实时更新 */
  executionRoundId?: string;
  /** SSE 文件树更新事件（包含修改的文件信息） */
  filetreeUpdates?: FiletreeUpdatedEvent[];
}

export interface DocItemProps {
  id: number;
  name: string;
  introduction: string;
  imgSrc: string;
  checked: boolean;
  url: string;
  size: number;
  type?: string;
  preview?: boolean;
  /** Artifact ID for download (used when displaying execution artifacts) */
  artifactId?: string;
  /** Storage type: 's3' or 'database' */
  storageType?: "s3" | "database";
}

/*
---------------------------------
  WorkPreview 预览页面
---------------------------------
*/
export interface WorkPreviewProps {
  onClosePage: () => void;
  projectId?: number;
  agentId?: number | null;
  /** SSE 实时推送的 Agent 事件 */
  sseAgentEvents?: AgentEvent[];
  /** SSE 实时推送的工具调用事件 */
  sseToolEvents?: ToolEvent[];
  /** SSE 实时推送的进度事件 */
  sseProgress?: ExecutionProgressEvent | null;
  /** SSE 实时推送的执行状态 */
  sseExecutionData?: ExecutionStatus | null;
  /** 执行轮次 ID */
  executionRoundId?: string;
  /** SSE 实时推送的 Task Board 事件 */
  sseTaskBoardEvents?: TaskBoardEvent[];
  /** SSE 实时推送的协作消息事件 */
  sseCollaborationEvents?: CollaborationEvent[];
}

export interface PreviewContainerProps {
  sseProgress?: {
    phase?: string;
    currentAgent?: string;
    currentTask?: string;
    progressPercent?: number;
  } | null;
  sseAgentEvents?: {
    agentName: string;
    eventType?: string;
    message?: string;
    timestamp?: string;
  }[];
  sseToolEvents?: ToolEvent[];
  /** SSE 实时推送的 Task Board 事件 */
  sseTaskBoardEvents?: TaskBoardEvent[];
  agentName?: string;
  /** Agent unique identifier (e.g. "metaso-AhYo7Rup") for event matching */
  agentNo?: string;
  /** Project ID for fetching historical data */
  projectId?: number;
  /** Agent ID for fetching historical data */
  agentId?: number;
}

export interface TabItemProps {
  id: number;
  agentId?: number; // Agent ID for fetching historical data
  agentNo?: string; // Agent unique identifier (e.g. "metaso-AhYo7Rup") for event matching
  label: string;
  avatar?: string; // 改为可选属性
  status: string;
  workerName?: string;
  workerPosition?: string;
  workerDescription?: string;
  workerDepartment?: string;
}

export interface WorkerPopupProps {
  visible: boolean;
  position: { x: number; y: number };
  workerInfo?: {
    name: string;
    position: string;
    description: string;
    department: string;
    avatar?: string;
  };
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

/*
---------------------------------
  任务板 & 协作历史类型
---------------------------------
*/

/** 任务板项目（从 ClaudeCode TodoWrite 工具调用中提取） */
export interface TaskBoardItem {
  /** 任务内容描述 */
  content: string;
  /** 任务状态 */
  status: "pending" | "in_progress" | "completed";
  /** 执行中的动态描述（如 "正在运行测试..."） */
  activeForm: string;
}

/** 协作消息类型 */
export type CollaborationMessageType =
  | "artifact_share" // 产物共享
  | "task_update" // 任务更新
  | "assist_request" // 请求协助
  | "assist_response" // 响应协助
  | "question" // 提问
  | "answer" // 回答
  | "message"; // 普通消息

/** 协作历史项目 */
export interface CollaborationItem {
  /** Agent 名称 */
  agentName: string;
  /** Agent 头像 */
  agentAvatar?: string;
  /** 消息方向 */
  direction: "sent" | "received";
  /** 消息内容 */
  content: string;
  /** 时间戳 */
  timestamp: string;
  /** 消息类型 */
  messageType?: CollaborationMessageType;
  /** 发送方 Agent */
  fromAgent?: string;
  /** 接收方 Agent */
  toAgent?: string;
}

export interface WorkDetailProps {
  onClosePage?: () => void;
  projectId?: number;
  agentId?: number | null;
  /** SSE 实时推送的 Agent 事件 */
  sseAgentEvents?: AgentEvent[];
  /** SSE 实时推送的工具调用事件 */
  sseToolEvents?: ToolEvent[];
  /** SSE 实时推送的进度事件 */
  sseProgress?: ExecutionProgressEvent | null;
  /** SSE 实时推送的执行状态 */
  sseExecutionData?: ExecutionStatus | null;
  /** 执行轮次 ID */
  executionRoundId?: string;
  /** SSE 实时推送的 Task Board 事件 */
  sseTaskBoardEvents?: TaskBoardEvent[];
}

/*
---------------------------------
  AgentWorkTree 节点数据类型
---------------------------------
*/

/** 一个 Think→Act 轮次 */
export interface WorkRound {
  /** 轮次序号（0 = 初始工具调用，1+ = thinking 触发的轮次） */
  roundIndex: number;
  /** 该轮的 thinking 事件（可能有多个连续 thinking） */
  thinkItems: ThinkNodeData["items"];
  /** 该轮的 tool_call 事件 */
  toolItems: ToolNodeData["items"];
  /** 该轮内嵌的 artifact */
  artifacts?: ToolNodeData["artifacts"];
}

/** AgentWorkTree Props */
export interface AgentWorkTreeProps {
  projectId?: number | string;
  agentName?: string;
  agentNo?: string;
  agentEvents?: AgentEvent[];
  toolEvents?: ToolEvent[];
  taskBoardEvents?: TaskBoardEvent[];
  artifacts?: ArtifactEvent[];
  teamMembers?: Array<{ name: string; avatar?: string; agentNo?: string }>;
  collaborationEvents?: CollaborationEvent[];
}

/** node.data 类型 — AgentNode */
export interface AgentNodeData {
  title: string;
  status?: "working" | "completed" | "error" | "idle";
  isSide?: boolean;
}

/** node.data 类型 — ThinkNode */
export interface ThinkNodeData {
  items: Array<{
    eventType: string;
    message: string;
    timestamp?: string;
  }>;
  isSide?: boolean;
}

/** node.data 类型 — ToolNode */
export interface ToolNodeData {
  items: Array<{
    toolName: string;
    subtype: string;
    success: boolean;
    description: string;
    timestamp?: string;
  }>;
  /** 内嵌的 ArtifactEvent（生成文件） */
  artifacts?: Array<{
    fileName: string;
    language: string;
    sizeBytes: number;
  }>;
  isSide?: boolean;
  /** 是否折叠 */
  collapsed?: boolean;
  /** 折叠时显示的总条数 */
  itemCount?: number;
}

/** node.data 类型 — CollaborationNode */
export interface CollaborationNodeData {
  collaborators: Array<{ agentName: string; avatar?: string }>;
  messages?: CollaborationEvent[];
  isSide?: boolean;
}

/** node.data 类型 — PaginationNode（分页按钮节点） */
export interface PaginationNodeData {
  position: "top" | "bottom";
  currentPage: number;
  totalPages: number;
  totalRounds: number;
  isLoading?: boolean;
}

/** node.data 类型 — TaskBoardNode（独立分支） */
export interface TaskBoardNodeData {
  tasks: Array<{ taskId: string; description: string; status: string }>;
  agentStatus?: string;
  taskCount: number;
  completedCount: number;
  inProgressCount: number;
}

export interface CustomTreeNodeProps extends DataNode {
  icon?: React.ReactNode;
  title?: React.ReactNode;
  children?: CustomTreeNodeProps[];
}
