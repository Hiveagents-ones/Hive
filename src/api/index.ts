/**
 * API Service - Unified export
 *
 * Usage:
 *   import { agentApi, projectApi, conversationApi } from '@/api';
 *   import type { Agent, Project, Task } from '@/api';
 *
 *   // Get all agents
 *   const agents = await agentApi.getAgents();
 *
 *   // Get project with details
 *   const project = await projectApi.getProject(1);
 */

// API Client
export { default as apiClient } from "./client";

// Types
export type {
  // Agent types
  Agent,
  AgentListItem,
  AgentThinking,
  AgentTaskItem,
  AgentCollaboration,
  AgentDetailPanel,

  // Project types
  Project,
  ProjectListItem,
  ProjectStats,
  ProjectPhase,
  ExecutionSnapshot,

  // Team types
  MemberStatus,
  TeamMember,
  TeamMemberCreate,

  // Task types
  Task,
  TaskCreate,
  TaskStatus,
  AgentType,

  // Conversation types
  Conversation,
  ConversationListItem,
  ConversationCreate,

  // Message types
  Message,
  MessageCreate,
  MessageType,

  // Requirement types
  Requirement,
  RequirementCreate,
  RequirementType,
  DeliveryStandard,

  // File types
  File,
  FileCreate,
  FileType,
  Folder,
  FolderCreate,
  FolderListItem,
  FileTree,
  ArtifactFile,
  ArtifactFolder,

  // Suggest Agents types
  RequirementItem,
  SuggestAgentsRequest,
  AgentSuggestion,
  SuggestAgentsResponse,

  // Enhanced Suggest Agents types (Metaso + Library)
  MetasoAgentSpec,
  LibraryAgent,
  RoleSuggestion,
  SuggestAgentsResponseEnhanced,
  RankedAgent,
  RankAgentsRequest,
  RankAgentsResponse,
  CreateMetasoAgentRequest,

  // Common types
  PaginatedResponse,
  ApiError,
} from "./types";

// Agent API
import * as agentApi from "./agent";
export { agentApi };

// Project API
import * as projectApi from "./project";
export { projectApi };

// Project streaming types (for team building SSE)
export type {
  SSEEventType as TeamBuildingSSEEventType,
  SSEEvent as TeamBuildingSSEEvent,
  SSEPlanningStartEvent,
  SSERoleStartEvent,
  SSERoleTokenEvent,
  SSERoleEndEvent,
  SSEMatchingStartEvent,
  SSEAgentMatchedEvent,
  SSEDoneEvent,
  SSEErrorEvent,
} from "./project";

// Conversation API
import * as conversationApi from "./conversation";
export { conversationApi };

// Chat types
export type { ChatResponse } from "./conversation";

// Chat functions (convenience exports)
export { chat, extractRequirements } from "./conversation";

// Requirement API
import * as requirementApi from "./requirement";
export { requirementApi };

// Task API
import * as taskApi from "./task";
export { taskApi };

// File API
import * as fileApi from "./file";
export { fileApi };

// Execution API
import * as executionApi from "./execution";
export { executionApi };

// Execution types
export type {
  ExecutionRound,
  ExecutionProgress,
  ExecutionOptions,
  ExecutionStartRequest,
  ExecutionStartResponse,
  ExecutionStatus,
  ExecutionArtifact,
  ExecutionArtifactListItem,
  ArtifactContentResponse,
  ArtifactDownloadUrlResponse,
  ExecutionLog,
  SSEEventType,
  SSEEvent,
  ExecutionProgressEvent,
  AgentEvent,
  ArtifactEvent,
  DeliveryManifest,
  DeliveryDeliverable,
  DeliveryItemEntry,
  DeliveryItemType,
} from "./execution";

// Real-time subscription functions (Centrifugo)
export { subscribeToExecution } from "./execution";

// Artifact functions
export {
  getArtifact,
  getArtifactContent,
  getArtifactDownloadUrl,
  listArtifacts,
  downloadArtifact,
  reanalyzeDelivery,
} from "./execution";

// Decision API
import * as decisionApi from "./decision";
export { decisionApi };

// Selection API (Agent selection decisions)
import * as selectionApi from "./selection";
export { selectionApi };

// Decision types
export type {
  DecisionCategory,
  ProjectDecision,
  ProjectDecisionListItem,
  ProjectDecisionCreate,
  ProjectFileRegistry,
  ProjectContext,
} from "./decision";

// Selection types
export type {
  DecisionSource,
  RequirementFitBreakdown,
  AgentSelectionListItem,
  AgentSelectionDecision,
  SelectionsByRound,
  AgentSelectionHistory,
} from "./selection";

// Selection functions
export {
  listSelections,
  getSelection,
  getSelectionsForRound,
  getSelectedAgent,
  getSelectionsByRound,
  getAgentSelectionHistory,
  getRankedCandidates,
  formatRequirementFit,
  getRiskLevel,
  getScoreColorClass,
  formatScore,
} from "./selection";

// Decision functions
export {
  listDecisions,
  getDecision,
  createDecision,
  getProjectDecisions,
  getDecisionsByCategory,
  listFileRegistry,
  getProjectFileRegistry,
  getProjectContext,
  getCategoryLabel,
  getCategoryIcon,
  CATEGORY_LABELS,
  CATEGORY_ICONS,
} from "./decision";

// Utils (for advanced usage)
export { keysToCamelCase, keysToSnakeCase, buildQueryString } from "./utils";

// Error Handler
export {
  handleApiErrorByCode,
  getErrorDefinition,
  getAllErrorDefinitions,
  formatErrorMessage,
  extractErrorCodeFromAxios,
  isRetryableError,
  getRetryDelay,
  getErrorMessage,
} from "./errorHandler";
export type {
  ErrorCodeDefinition,
  ErrorHandleResult,
  ErrorHandlerOptions,
  ErrorSeverity,
  ErrorActionType,
} from "./errorHandler";

// Auth API
import * as authApi from "./auth";
export { authApi };

// User API
import * as userApi from "./user";
export { userApi };

// Auth types
export type {
  OAuthAuthorizeResponse,
  OAuthCallbackResponse,
  SocialAccount,
  OAuthProvider,
} from "./auth";

// Auth functions
export {
  getOAuthAuthorizeUrl,
  handleOAuthCallback,
  getSocialAccounts,
  unbindSocialAccount,
  storeTokens,
  clearTokens,
  getAccessToken,
  getRefreshToken,
  isAuthenticated,
  initiateOAuthLogin,
  completeOAuthLogin,
  sendVerificationCode,
  phoneLogin,
  OAUTH_PROVIDERS,
} from "./auth";

// Phone login types
export type { PhoneLoginResponse, SendCodeResponse } from "./auth";

// User types
export type {
  UserProfile,
  UpdateProfileRequest,
  AvatarUploadResponse,
} from "./user";

// User functions
export {
  getCurrentUser,
  updateProfile,
  getAvatarUploadUrl,
  uploadAvatar,
  storeUserProfile,
  getStoredUserProfile,
  clearUserProfile,
  refreshUserProfile,
} from "./user";

// Payment API
import * as paymentApi from "./payment";
export { paymentApi };

// Payment types
export type {
  CreatePaymentOrderRequest,
  PaymentOrder,
  PaymentOrderStatus,
} from "./payment";

// Payment functions
export { createPaymentOrder, getPaymentOrderStatus } from "./payment";

// Tenant API
import * as tenantApi from "./tenant";
export { tenantApi };

// Tenant types
export type { QuotaInfo, TierFeatures, FileSource, TenantFile, SupporterStats } from "./tenant";

// Tenant functions
export { getQuota, getSupporterStats } from "./tenant";

// Notification API
import * as notificationApi from "./notification";
export { notificationApi };

// Notification types
export type { Notification as NotificationItem } from "./notification";

// Notification functions
export {
  getNotifications,
  getUnreadCount,
  markAsRead,
  markAllAsRead,
  deleteNotification as deleteNotif,
} from "./notification";

// Observability API
import * as observabilityApi from "./observability";
export { observabilityApi };

// Observability types
export type {
  ObservabilityProjectStats,
  TimelineEvent,
  ObservabilityExecutionRecord,
  TimelineAgentEvent,
} from "./observability";