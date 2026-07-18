/**
 * Conversation & Message API Service
 */

import apiClient from "./client";
import type {
  Conversation,
  ConversationListItem,
  ConversationCreate,
  Message,
  MessageCreate,
  Requirement,
  RequirementCreate,
} from "./types";
import {
  keysToCamelCase,
  keysToSnakeCase,
  buildQueryString,
  extractResults,
  extractPaginated,
} from "./utils";
import type { PaginatedResponse } from "./utils";

// ============ Conversation CRUD ============

interface ConversationFilters {
  project?: number;
}

/**
 * Get all conversations
 */
export async function getConversations(
  filters?: ConversationFilters
): Promise<ConversationListItem[]> {
  const queryString = filters
    ? buildQueryString(filters as Record<string, unknown>)
    : "";
  const response = await apiClient.get(`/conversations/${queryString}`);
  const results = extractResults<ConversationListItem>(response.data);
  return keysToCamelCase<ConversationListItem[]>(results);
}

/**
 * Get conversations with pagination
 */
export async function getConversationsPaginated(
  page = 1
): Promise<PaginatedResponse<ConversationListItem>> {
  const response = await apiClient.get(`/conversations/?page=${page}`);
  const paginated = extractPaginated<ConversationListItem>(response.data);
  return {
    ...paginated,
    results: keysToCamelCase<ConversationListItem[]>(paginated.results),
  };
}

/**
 * Get conversation by ID (includes messages and requirements)
 */
export async function getConversation(id: number): Promise<Conversation> {
  const response = await apiClient.get(`/conversations/${id}/`);
  return keysToCamelCase<Conversation>(response.data);
}

/**
 * Create a new conversation
 */
export async function createConversation(
  data: ConversationCreate
): Promise<Conversation> {
  const payload = {
    project: data.projectId,
    title: data.title || "",
  };
  const response = await apiClient.post("/conversations/", payload);
  return keysToCamelCase<Conversation>(response.data);
}

/**
 * Update a conversation
 */
export async function updateConversation(
  id: number,
  data: Partial<ConversationCreate>
): Promise<Conversation> {
  const response = await apiClient.patch(
    `/conversations/${id}/`,
    keysToSnakeCase(data)
  );
  return keysToCamelCase<Conversation>(response.data);
}

/**
 * Delete a conversation
 */
export async function deleteConversation(id: number): Promise<void> {
  await apiClient.delete(`/conversations/${id}/`);
}

/**
 * Toggle pin status of a conversation
 */
export async function togglePin(
  id: number
): Promise<ConversationListItem> {
  const response = await apiClient.post(`/conversations/${id}/toggle-pin/`);
  return keysToCamelCase<ConversationListItem>(response.data);
}

// ============ Conversation Messages ============

/**
 * Add a message to a conversation
 */
export async function addMessage(
  conversationId: number,
  data: MessageCreate
): Promise<Message> {
  const response = await apiClient.post(
    `/conversations/${conversationId}/add_message/`,
    keysToSnakeCase(data)
  );
  return keysToCamelCase<Message>(response.data);
}

/**
 * Add a requirement to a conversation
 */
export async function addRequirement(
  conversationId: number,
  data: Omit<RequirementCreate, "conversationId">
): Promise<Requirement> {
  const response = await apiClient.post(
    `/conversations/${conversationId}/add_requirement/`,
    keysToSnakeCase(data)
  );
  return keysToCamelCase<Requirement>(response.data);
}

// ============ Message CRUD ============

interface MessageFilters {
  conversation?: number;
  type?: "user" | "assistant";
}

/**
 * Get all messages with optional filters
 */
export async function getMessages(
  filters?: MessageFilters
): Promise<Message[]> {
  const queryString = filters
    ? buildQueryString(filters as Record<string, unknown>)
    : "";
  const response = await apiClient.get(`/messages/${queryString}`);
  const results = extractResults<Message>(response.data);
  return keysToCamelCase<Message[]>(results);
}

/**
 * Get message by ID
 */
export async function getMessage(id: number): Promise<Message> {
  const response = await apiClient.get(`/messages/${id}/`);
  return keysToCamelCase<Message>(response.data);
}

/**
 * Create a message (standalone, with conversation ID)
 */
export async function createMessage(
  conversationId: number,
  data: MessageCreate
): Promise<Message> {
  const payload = {
    conversation: conversationId,
    ...(keysToSnakeCase(data) as Record<string, unknown>), // 添加类型断言
  };
  const response = await apiClient.post("/messages/", payload);
  return keysToCamelCase<Message>(response.data);
}

/**
 * Update a message
 */
export async function updateMessage(
  id: number,
  data: Partial<MessageCreate>
): Promise<Message> {
  const response = await apiClient.patch(
    `/messages/${id}/`,
    keysToSnakeCase(data)
  );
  return keysToCamelCase<Message>(response.data);
}

/**
 * Delete a message
 */
export async function deleteMessage(id: number): Promise<void> {
  await apiClient.delete(`/messages/${id}/`);
}

// ============ AA Chat API ============

/**
 * Chat response from AA
 */
export interface ChatResponse {
  userMessage: Message;
  assistantMessage: Message;
  requirementsCreated: Requirement[];
  requirementsUpdated: Requirement[];
}

/**
 * Chat with AA assistant
 *
 * Sends a message to the AA and receives:
 * - The user message (saved)
 * - The assistant's response
 * - Any requirements extracted from the conversation
 *
 * @param conversationId - The conversation to chat in
 * @param content - The user's message content
 * @returns ChatResponse with messages and requirements
 */
export async function chat(
  conversationId: number,
  content: string
): Promise<ChatResponse> {
  const response = await apiClient.post(
    `/conversations/${conversationId}/chat/`,
    { content }
  );
  return keysToCamelCase<ChatResponse>(response.data);
}

/**
 * Extract requirements from conversation
 *
 * Re-analyzes the entire conversation and extracts/updates all requirements.
 * This clears existing requirements and creates new ones.
 *
 * @param conversationId - The conversation to analyze
 * @returns List of extracted requirements
 */
export async function extractRequirements(
  conversationId: number
): Promise<Requirement[]> {
  const response = await apiClient.post(
    `/conversations/${conversationId}/extract_requirements/`
  );
  return keysToCamelCase<Requirement[]>(response.data);
}

// ============ Streaming Chat API ============

/**
 * Stream event types from SSE
 */
export interface ChatStreamTokenEvent {
  type: "token";
  content: string;
}

export interface Deliverable {
  name: string;
  format: string;
  description: string;
}

export interface ChatStreamDoneEvent {
  type: "done";
  userMessage: Message;
  assistantMessage: Message;
  requirementsCreated: Requirement[];
  requirementsUpdated: Requirement[];
  deliverables?: Deliverable[];
}

export interface ChatStreamErrorEvent {
  type: "error";
  error: string;
}

export type ChatStreamEvent =
  | ChatStreamTokenEvent
  | ChatStreamDoneEvent
  | ChatStreamErrorEvent;

/**
 * Stream chat with AA assistant using Server-Sent Events
 *
 * @param conversationId - The conversation to chat in
 * @param content - The user's message content
 * @param onToken - Callback for each token received
 * @param onDone - Callback when streaming is complete
 * @param onError - Callback on error
 */
export interface ChatStreamRequirementsEvent {
  requirements: Array<{
    content: string;
    type: string;
    deliveryStandards: string[];
  }>;
}

export interface ChatStreamRequirementEvent {
  requirement: {
    id?: number | null;
    content: string;
    type: string;
    deliveryStandards: string[];
    reason?: string;
  };
  index: number;
  isImplicit?: boolean;
}

// New fine-grained streaming events
export interface ChatStreamRequirementStartEvent {
  index: number;
  isImplicit?: boolean;
}

export interface ChatStreamRequirementTokenEvent {
  content: string;
  index: number;
}

export interface ChatStreamRequirementEndEvent {
  index: number;
  isImplicit?: boolean;
}

// Feature decisions event (新架构)
export interface FeatureDecisions {
  generatePrototype: boolean;
  prototypeAction?: "create" | "modify";
  generateImage?: boolean;
  triggerReason?: string;
}

export interface ChatStreamFeatureDecisionsEvent {
  decisions: FeatureDecisions;
}

// Design events
export interface ChatStreamDesignSessionReadyEvent {
  sessionId: string;
  action: "create" | "modify";
}

export interface ChatStreamDesignStartEvent {
  action: "create" | "modify";
  instructions: string;
}

export interface ChatStreamDesignOperationEvent {
  operation: string;
}

export interface ChatStreamDesignDoneEvent {
  content: string;
  sessionId?: string;
  epgzUrl?: string;
}

export interface ChatStreamDesignErrorEvent {
  error: string;
}

// Status/phase events for loading indicator
export type AnalysisPhase =
  | 'preparing'
  | 'thinking'
  | 'streaming'
  | 'inspecting_design'
  | 'inspecting_page'
  | 'inspecting_element'
  | 'extracting'
  | 'deciding';

export interface ChatStreamStatusEvent {
  phase: AnalysisPhase;
  message: string;
}

export interface ChatStreamCouplingEstimateEvent {
  type: 'coupling_estimate';
  tier: 'S' | 'A' | 'B' | 'C';
  project_archetype: string;
  expected_convergence: string;
  true_conflict_centrals: string[];
  reasoning: string;
  split_recommendations: Array<{
    target: string;
    rationale: string;
    suggested_split: string[];
  }>;
}

export interface ChatStreamBlueprintDoneEvent {
  type: 'blueprint_done';
  project_name: string;
  artifact_type: string;
  deployment_topology: string;
  deliverables: Array<{ name: string; format: string; description: string }>;
}

export interface ChatStreamCouplingDoneEvent {
  type: 'coupling_done';
  error?: boolean;
}

// P-E: in-stream team estimator events
export interface ChatStreamTeamEstimateStartEvent {
  message: string;
}

export interface ChatStreamRoleEstimateEvent {
  role: {
    name: string;
    brief: string;
    assignedRequirementIds: string[];
  };
  index: number;
  total: number;
}

export interface ChatStreamTeamEstimateEndEvent {
  roleCount: number;
  error: string;
}

// Backend chat_stream_task lazily creates a Project when LLM signals
// design intent — pubs this event so HomePage can sync projectId state.
export interface ProjectAttachedEvent {
  projectId: number;
  name: string;
}

export type ChatStreamCallbacks = {
  onToken?: (token: string) => void;
  onStatus?: (data: ChatStreamStatusEvent) => void;
  onRequirementStart?: (data: ChatStreamRequirementStartEvent) => void;
  onRequirementToken?: (data: ChatStreamRequirementTokenEvent) => void;
  onRequirementEnd?: (data: ChatStreamRequirementEndEvent) => void;
  onRequirement?: (data: ChatStreamRequirementEvent) => void;
  onRequirements?: (data: ChatStreamRequirementsEvent) => void;
  onRequirementsSaved?: (data: {
    requirements: Array<{
      id: string;
      content: string;
      type: string;
      isImplicit: boolean;
      deliveryStandards: string[];
      reason: string;
    }>;
  }) => void;
  onFeatureDecisions?: (data: ChatStreamFeatureDecisionsEvent) => void;
  onDesignSessionReady?: (data: ChatStreamDesignSessionReadyEvent) => void;
  onDesignStart?: (data: ChatStreamDesignStartEvent) => void;
  onDesignOperation?: (data: ChatStreamDesignOperationEvent) => void;
  onDesignDone?: (data: ChatStreamDesignDoneEvent) => void;
  onDesignError?: (data: ChatStreamDesignErrorEvent) => void;
  onDesignResuming?: (data: { sessionId: string; action: string }) => void;
  onCouplingEstimate?: (data: ChatStreamCouplingEstimateEvent) => void;
  onCouplingDone?: (data: ChatStreamCouplingDoneEvent) => void;
  onBlueprintDone?: (data: ChatStreamBlueprintDoneEvent) => void;
  onTeamEstimateStart?: (data: ChatStreamTeamEstimateStartEvent) => void;
  onRoleEstimate?: (data: ChatStreamRoleEstimateEvent) => void;
  onTeamEstimateEnd?: (data: ChatStreamTeamEstimateEndEvent) => void;
  onProjectAttached?: (event: ProjectAttachedEvent) => void;
  onDone?: (data: ChatStreamDoneEvent) => void;
  onError?: (error: string) => void;
};

export async function chatStream(
  conversationId: number,
  content: string,
  callbacks: ChatStreamCallbacks,
  fileIds?: number[],
  selectedElements?: Array<{
    id: string;
    type: string;
    pageId: string;
    text: string;
    x: number;
    y: number;
    w: number;
    h: number;
    fill: string;
  }>,
): Promise<void> {
  const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
  const token = localStorage.getItem("auth_token");

  // Generate stream_id for Centrifugo channel
  const streamId = crypto.randomUUID();

  // Stream-completion gate. Resolved by the Centrifugo 'done'/'error' event, by a
  // POST failure, or by the realtime-unavailable fallback below — so the caller
  // (and the "sending" UI state) never hangs forever.
  let resolveStream: () => void = () => {};
  const streamDone = new Promise<void>((r) => { resolveStream = r; });
  let _waitingForDesign = false;
  let centrifugoCleanup: (() => void) | undefined;

  // Best-effort realtime: connect to Centrifugo and subscribe to the chat channel
  // so streamed events render live. Runs in PARALLEL with the POST below.
  //
  // CRITICAL: a realtime failure (slow WS / expired token / Centrifugo down) must
  // NEVER block the chat-stream POST. Gating the POST on the connection is what
  // produced "ghost" conversations — a title-only conversation whose message never
  // reached the backend, leaving the user with no response. Subscriptions are
  // recoverable, so connecting slightly after the POST still recovers events.
  const realtimeReady = (async (): Promise<boolean> => {
    try {
      // IMPORTANT: connect first so the token endpoint populates the
      // environment-aware channel prefix (e.g. "staging.") before we build the
      // channel name — otherwise we'd subscribe to an unprefixed channel and
      // silently miss every publish on staging.
      const { getRealtimeClient, subscribeToChannel, makeChannel } = await import('../api/realtime');
      const client = await getRealtimeClient();
      const channel = makeChannel("chat", String(conversationId), streamId);

      const sub = subscribeToChannel(
        client,
        channel,
        (data: Record<string, unknown>) => {
          _dispatchChatCentrifugoMessage(data, callbacks);

          const eventType = data.type as string;

          // If design prototype is pending, keep subscription open
          // until design_done/design_error arrives.
          if (eventType === 'done') {
            if (!_waitingForDesign) resolveStream();
          } else if (eventType === 'feature_decisions') {
            const decisions = data.decisions as Record<string, unknown> | undefined;
            if (decisions?.generate_prototype || decisions?.generatePrototype) {
              _waitingForDesign = true;
            }
          } else if (eventType === 'design_done' || eventType === 'design_error') {
            _waitingForDesign = false;
            resolveStream();
          } else if (eventType === 'error') {
            resolveStream();
          }
        },
      );
      centrifugoCleanup = sub.cleanup;

      // Give the subscription a brief moment to confirm, but don't block long.
      await Promise.race([
        sub.ready.catch(() => {}),
        new Promise<void>((r) => setTimeout(r, 2000)),
      ]);
      return true;
    } catch (err) {
      // Realtime unavailable — proceed without live streaming. The message is
      // still delivered by the POST below and persisted server-side.
      console.warn('[chatStream] realtime unavailable, sending without live stream:', err);
      return false;
    }
  })();

  // Always fire the POST — independent of the realtime connection above.
  const requestBody: Record<string, unknown> = {
    content,
    stream_id: streamId,
  };
  if (fileIds && fileIds.length > 0) {
    requestBody.file_ids = fileIds;
  }
  if (selectedElements && selectedElements.length > 0) {
    requestBody.selected_elements = selectedElements;
  }

  let postOk = false;
  try {
    const response = await fetch(
      `${API_BASE_URL}/conversations/${conversationId}/chat-stream/`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify(requestBody),
      }
    );
    if (response.ok) {
      postOk = true;
      // The backend creates the project synchronously and returns project_id in
      // this response, so navigation can happen immediately — no waiting on the
      // Celery task or a (possibly-missed) realtime project_attached event.
      try {
        const body = (await response.json()) as { project_id?: number };
        if (body?.project_id != null) {
          callbacks.onProjectAttached?.({ projectId: body.project_id, name: "" });
        }
      } catch {
        /* body parse failure is non-fatal — realtime event / poll still cover it */
      }
    } else {
      const error = await response.text();
      callbacks.onError?.(`HTTP ${response.status}: ${error}`);
      resolveStream();
    }
  } catch (err) {
    callbacks.onError?.(err instanceof Error ? err.message : String(err));
    resolveStream();
  }

  // Wait for the realtime attempt to settle (so cleanup is assigned and we know
  // whether live streaming is available), without ever blocking the POST.
  const rtOk = await realtimeReady;

  // POST went through but realtime never came up → no 'done' event will arrive.
  // Tell the user their message was sent and release the gate so the UI doesn't
  // stay stuck on "sending"; the reply is produced server-side and appears on
  // reopening the conversation.
  if (postOk && !rtOk) {
    callbacks.onError?.('消息已发送，但实时连接异常，请刷新页面查看回复');
    resolveStream();
  }

  await streamDone;
  centrifugoCleanup?.();
}

/**
 * Dispatch a Centrifugo message to chat stream callbacks.
 * Centrifugo is the primary channel for receiving all streaming events.
 */
export function _dispatchChatCentrifugoMessage(
  data: Record<string, unknown>,
  callbacks: ChatStreamCallbacks,
): void {
  const eventType = data.type as string;
  try {
    switch (eventType) {
      case 'status':
        callbacks.onStatus?.({
          phase: data.phase as AnalysisPhase,
          message: data.message as string,
        });
        break;
      case 'token':
        callbacks.onToken?.(data.content as string);
        break;
      case 'requirement_start':
        callbacks.onRequirementStart?.({
          index: (data.index as number) || 0,
          isImplicit: (data.is_implicit as boolean) || false,
        });
        break;
      case 'requirement_token':
        callbacks.onRequirementToken?.({
          content: (data.content as string) || '',
          index: (data.index as number) || 0,
        });
        break;
      case 'requirement_end':
        callbacks.onRequirementEnd?.({
          index: (data.index as number) || 0,
          isImplicit: (data.is_implicit as boolean) || false,
        });
        break;
      case 'requirement':
        if (data.requirement) {
          const req = data.requirement as Record<string, unknown>;
          callbacks.onRequirement?.({
            requirement: {
              id: (req.id as number | null | undefined) ?? null,
              content: req.content as string,
              type: req.type as string,
              deliveryStandards: Array.isArray(req.delivery_standards) ? req.delivery_standards as string[] : [],
              reason: (req.reason as string) || '',
            },
            index: (data.index as number) || 0,
            isImplicit: (data.is_implicit as boolean) || false,
          });
        }
        break;
      case 'requirements':
        callbacks.onRequirements?.({
          requirements: (Array.isArray(data.requirements) ? data.requirements as Array<Record<string, unknown>> : []).map(
            (req) => ({
              content: req.content as string,
              type: req.type as string,
              deliveryStandards: Array.isArray(req.delivery_standards) ? req.delivery_standards as string[] : [],
            })
          ),
        });
        break;
      case 'requirements_saved': {
        // Bulk requirement save event (created + updated, with DB IDs).
        // V2 store consumes this directly because qwen feature_decisions
        // path produces no per-token requirement_start/end stream events.
        const created = Array.isArray(data.requirements_created) ? data.requirements_created : [];
        const updated = Array.isArray(data.requirements_updated) ? data.requirements_updated : [];
        const all = [...created, ...updated] as Array<Record<string, unknown>>;
        callbacks.onRequirementsSaved?.({
          requirements: all.map((req) => ({
            id: String(req.id ?? ''),
            content: (req.content as string) ?? '',
            type: (req.type as string) ?? 'requirement',
            isImplicit: (req.is_implicit as boolean) ?? false,
            deliveryStandards: Array.isArray(req.delivery_standards)
              ? (req.delivery_standards as string[])
              : [],
            reason: (req.reason as string) ?? '',
          })),
        });
        break;
      }
      case 'feature_decisions':
        if (data.decisions) {
          const d = data.decisions as Record<string, unknown>;
          callbacks.onFeatureDecisions?.({
            decisions: {
              generatePrototype: (d.generate_prototype as boolean) ?? false,
              prototypeAction: d.prototype_action as 'create' | 'modify' | undefined,
              generateImage: d.generate_image as boolean | undefined,
              triggerReason: d.trigger_reason as string | undefined,
            },
          });
        }
        break;
      case 'design_session_ready':
        callbacks.onDesignSessionReady?.({
          sessionId: data.session_id as string,
          action: data.action as 'create' | 'modify',
        });
        break;
      case 'design_start':
        callbacks.onDesignStart?.({
          action: data.action as 'create' | 'modify',
          instructions: data.instructions as string,
        });
        break;
      case 'design_operation':
        callbacks.onDesignOperation?.({ operation: data.operation as string });
        break;
      case 'design_done':
        callbacks.onDesignDone?.({
          content: data.content as string,
          sessionId: data.session_id as string | undefined,
          epgzUrl: data.epgz_url as string | undefined,
        });
        break;
      case 'design_error':
        callbacks.onDesignError?.({ error: data.error as string });
        break;
      case 'design_resuming':
        callbacks.onDesignResuming?.({
          sessionId: data.session_id as string,
          action: data.action as string,
        });
        break;
      case 'team_estimate_start':
        callbacks.onTeamEstimateStart?.({
          message: (data.message as string) || '',
        });
        break;
      case 'role_estimate': {
        const roleRaw = (data.role as Record<string, unknown>) || {};
        callbacks.onRoleEstimate?.({
          role: {
            name: (roleRaw.name as string) ?? '',
            brief: (roleRaw.brief as string) ?? '',
            assignedRequirementIds: Array.isArray(roleRaw.assigned_requirement_ids)
              ? (roleRaw.assigned_requirement_ids as unknown[]).map(String)
              : [],
          },
          index: (data.index as number) ?? 0,
          total: (data.total as number) ?? 0,
        });
        break;
      }
      case 'team_estimate_end':
        callbacks.onTeamEstimateEnd?.({
          roleCount: (data.role_count as number) ?? 0,
          error: (data.error as string) || '',
        });
        break;
      case 'project_attached':
        callbacks.onProjectAttached?.({
          projectId: (data.project_id as number),
          name: (data.name as string) ?? '',
        });
        break;
      case 'done':
        callbacks.onDone?.({
          type: 'done',
          userMessage: keysToCamelCase(data.user_message as Record<string, unknown>),
          assistantMessage: keysToCamelCase(data.assistant_message as Record<string, unknown>),
          requirementsCreated: keysToCamelCase(Array.isArray(data.requirements_created) ? data.requirements_created : []),
          requirementsUpdated: keysToCamelCase(Array.isArray(data.requirements_updated) ? data.requirements_updated : []),
          deliverables: keysToCamelCase(Array.isArray(data.deliverables) ? data.deliverables : []),
        });
        break;
      case 'coupling_estimate':
        callbacks.onCouplingEstimate?.(data as unknown as ChatStreamCouplingEstimateEvent);
        break;
      case 'coupling_done':
        callbacks.onCouplingDone?.(data as unknown as ChatStreamCouplingDoneEvent);
        break;
      case 'blueprint':
        // Backend pubs 2 events: 'blueprint' (with full payload) + 'blueprint_done'
        // (empty done signal). Route the data-carrying 'blueprint' here so
        // onBlueprintDone gets fields (project_name / deliverables / ...).
        callbacks.onBlueprintDone?.(data as unknown as ChatStreamBlueprintDoneEvent);
        break;
      case 'blueprint_done':
        // Empty completion signal — do NOT call onBlueprintDone again (it
        // would clobber state set by the 'blueprint' event with undefineds).
        break;
      case 'error':
        callbacks.onError?.(data.error as string);
        break;
    }
  } catch (e) {
    console.error(`[Centrifugo] Failed to handle chat ${eventType}:`, e);
  }
}
