// 复用 src/api/conversation.ts 的事件类型，但定义 store 内的"沉淀"形态
import type { UploadFile } from 'antd';

export type ConversationStatus = 'idle' | 'sending' | 'streaming' | 'done' | 'error';
export type CouplingTier = 'S' | 'A' | 'B' | 'C';
export type DesignPhase = 'idle' | 'preparing' | 'streaming' | 'done' | 'error';

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: number;
}

export interface Requirement {
  id: string;
  content: string;
  type: 'requirement' | 'constraint' | 'goal' | string;
  status?: 'active' | 'passed' | 'failed' | 'cancelled';
  role?: string;
  isImplicit: boolean;
  deliveryStandards: string[];
  reason?: string;
}

export interface Deliverable {
  name: string;
  format: string;
  description: string;
}

export interface FeatureDecisions {
  generate_prototype: boolean;
  [key: string]: unknown;
}

export interface SplitRecommendation {
  target: string;
  rationale: string;
  suggested_split: string[];
}

export interface SelectedElement {
  id: string;
  type: string;
  pageId: string;
  text: string;
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
}

// P-F: in-stream team estimator output (carried by SSE role_estimate events)
export interface EstimatedRole {
  name: string;
  brief: string;
  assignedRequirementIds: string[];
}

export interface TeamEstimateSlice {
  isEstimating: boolean;
  roles: EstimatedRole[];
  error: string;
}

export interface ChatStreamState {
  conversation: {
    id: number | null;
    status: ConversationStatus;
    error: string | null;
  };
  dialog: {
    messages: Message[];
    streamingMessageId: string | null;
    streamingContent: string;
    inputValue: string;
    fileList: UploadFile[];
    selectedElements: SelectedElement[];
  };
  requirements: {
    items: Requirement[];
    streamingId: string | null;
    decisions: FeatureDecisions | null;
  };
  blueprint: {
    project_name: string | null;
    artifact_type: string | null;
    deployment_topology: string | null;
    deliverables: Deliverable[];
    ready: boolean;
  };
  coupling: {
    tier: CouplingTier | null;
    archetype: string | null;
    expected_convergence: string | null;
    true_conflict_centrals: string[];
    reasoning: string | null;
    split_recommendations: SplitRecommendation[];
    ready: boolean;
  };
  design: {
    sessionId: string | null;
    phase: DesignPhase;
    error: string | null;
  };
  completeness: {
    score: number | null;
    suggestions: string[];
  };
  teamEstimate: TeamEstimateSlice;
  projectId: number | null;
}

export const INITIAL_STATE: ChatStreamState = {
  conversation: { id: null, status: 'idle', error: null },
  dialog: {
    messages: [], streamingMessageId: null, streamingContent: '',
    inputValue: '', fileList: [], selectedElements: [],
  },
  requirements: { items: [], streamingId: null, decisions: null },
  blueprint: {
    project_name: null, artifact_type: null, deployment_topology: null,
    deliverables: [], ready: false,
  },
  coupling: {
    tier: null, archetype: null, expected_convergence: null,
    true_conflict_centrals: [], reasoning: null,
    split_recommendations: [], ready: false,
  },
  design: { sessionId: null, phase: 'idle', error: null },
  completeness: { score: null, suggestions: [] },
  teamEstimate: { isEstimating: false, roles: [], error: '' },
  projectId: null,
};
