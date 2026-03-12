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
} from "./utils";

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
    content: string;
    type: string;
    deliveryStandards: string[];
  };
  index: number;
}

// New fine-grained streaming events
export interface ChatStreamRequirementStartEvent {
  index: number;
}

export interface ChatStreamRequirementTokenEvent {
  content: string;
  index: number;
}

export interface ChatStreamRequirementEndEvent {
  index: number;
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
export type AnalysisPhase = 'preparing' | 'thinking' | 'streaming' | 'extracting';

export interface ChatStreamStatusEvent {
  phase: AnalysisPhase;
  message: string;
}

export async function chatStream(
  conversationId: number,
  content: string,
  callbacks: {
    onToken?: (token: string) => void;
    onStatus?: (data: ChatStreamStatusEvent) => void;
    onRequirementStart?: (data: ChatStreamRequirementStartEvent) => void;
    onRequirementToken?: (data: ChatStreamRequirementTokenEvent) => void;
    onRequirementEnd?: (data: ChatStreamRequirementEndEvent) => void;
    onRequirement?: (data: ChatStreamRequirementEvent) => void;
    onRequirements?: (data: ChatStreamRequirementsEvent) => void;
    // 新架构：功能决策事件
    onFeatureDecisions?: (data: ChatStreamFeatureDecisionsEvent) => void;
    // 设计相关事件
    onDesignSessionReady?: (data: ChatStreamDesignSessionReadyEvent) => void;
    onDesignStart?: (data: ChatStreamDesignStartEvent) => void;
    onDesignOperation?: (data: ChatStreamDesignOperationEvent) => void;
    onDesignDone?: (data: ChatStreamDesignDoneEvent) => void;
    onDesignError?: (data: ChatStreamDesignErrorEvent) => void;
    onDone?: (data: ChatStreamDoneEvent) => void;
    onError?: (error: string) => void;
  },
  fileIds?: number[]
): Promise<void> {
  const API_BASE_URL =
    import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";
  const token = localStorage.getItem("auth_token");

  // Generate stream_id for Centrifugo recovery channel
  const streamId = crypto.randomUUID();

  // Subscribe to Centrifugo recovery channel (best-effort, non-blocking)
  let centrifugoCleanup: (() => void) | null = null;
  try {
    const { getRealtimeClient, subscribeToChannel } = await import('../api/realtime');
    const client = await getRealtimeClient();
    centrifugoCleanup = subscribeToChannel(
      client,
      `chat:${conversationId}:${streamId}`,
      (data: Record<string, unknown>) => {
        _dispatchChatCentrifugoMessage(data, callbacks);
      },
    );
  } catch {
    // Centrifugo unavailable — SSE will be used as primary
  }

  const requestBody: { content: string; file_ids?: number[]; stream_id: string } = {
    content,
    stream_id: streamId,
  };
  if (fileIds && fileIds.length > 0) {
    requestBody.file_ids = fileIds;
  }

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

  if (!response.ok) {
    const error = await response.text();
    callbacks.onError?.(`HTTP ${response.status}: ${error}`);
    return;
  }

  const reader = response.body?.getReader();
  if (!reader) {
    callbacks.onError?.("No response body");
    return;
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let doneEventReceived = false;
  let eventType = "";
  let eventData = "";

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      // Parse SSE events from buffer
      const lines = buffer.split("\n");
      buffer = lines.pop() || ""; // Keep incomplete line in buffer

      for (const line of lines) {
        if (line.startsWith("event: ")) {
          eventType = line.slice(7).trim();
        } else if (line.startsWith("data: ")) {
          eventData = line.slice(6);
        } else if (line === "" && eventType && eventData) {
          // End of event, process it
          try {
            const data = JSON.parse(eventData);
            if (eventType === "status") {
              callbacks.onStatus?.({
                phase: data.phase,
                message: data.message,
              });
            } else if (eventType === "token") {
              callbacks.onToken?.(data.content);
            } else if (eventType === "requirement_start") {
              // New requirement object started
              callbacks.onRequirementStart?.({
                index: data.index || 0,
              });
            } else if (eventType === "requirement_token") {
              // Streaming token within a requirement
              callbacks.onRequirementToken?.({
                content: data.content || "",
                index: data.index || 0,
              });
            } else if (eventType === "requirement_end") {
              // Requirement object completed
              callbacks.onRequirementEnd?.({
                index: data.index || 0,
              });
            } else if (eventType === "requirement") {
              // Single requirement event (legacy) - incremental update
              const req = data.requirement;
              if (req) {
                callbacks.onRequirement?.({
                  requirement: {
                    content: req.content,
                    type: req.type,
                    deliveryStandards: req.delivery_standards || [],
                  },
                  index: data.index || 0,
                });
              }
            } else if (eventType === "requirements") {
              // Batch requirements event (legacy)
              const requirements = data.requirements?.map((req: {
                content: string;
                type: string;
                delivery_standards?: string[];
              }) => ({
                content: req.content,
                type: req.type,
                deliveryStandards: req.delivery_standards || [],
              })) || [];
              callbacks.onRequirements?.({ requirements });
            } else if (eventType === "feature_decisions") {
              // 新架构：功能决策事件
              callbacks.onFeatureDecisions?.({
                decisions: {
                  generatePrototype: data.decisions?.generate_prototype ?? false,
                  prototypeAction: data.decisions?.prototype_action,
                  generateImage: data.decisions?.generate_image,
                  triggerReason: data.decisions?.trigger_reason,
                },
              });
            } else if (eventType === "design_session_ready") {
              callbacks.onDesignSessionReady?.({
                sessionId: data.session_id,
                action: data.action,
              });
            } else if (eventType === "design_start") {
              callbacks.onDesignStart?.({
                action: data.action,
                instructions: data.instructions,
              });
            } else if (eventType === "design_operation") {
              callbacks.onDesignOperation?.({
                operation: data.operation,
              });
            } else if (eventType === "design_done") {
              callbacks.onDesignDone?.({
                content: data.content,
                sessionId: data.session_id,
                epgzUrl: data.epgz_url,
              });
            } else if (eventType === "design_error") {
              callbacks.onDesignError?.({
                error: data.error,
              });
            } else if (eventType === "done") {
              doneEventReceived = true;
              callbacks.onDone?.({
                type: "done",
                userMessage: keysToCamelCase(data.user_message),
                assistantMessage: keysToCamelCase(data.assistant_message),
                requirementsCreated: keysToCamelCase(data.requirements_created),
                requirementsUpdated: keysToCamelCase(data.requirements_updated) || [],
                deliverables: data.deliverables || [],
              });
            } else if (eventType === "error") {
              callbacks.onError?.(data.error);
            }
          } catch (e) {
            console.error("Failed to parse SSE data:", e, eventData);
          }
          eventType = "";
          eventData = "";
        }
      }
    }
  } catch (e) {
    // SSE connection may be interrupted during long-running design generation.
    // If the done event was already received, the core chat data is intact.
    if (doneEventReceived) {
      console.warn("SSE stream interrupted after done event (likely during design generation):", e);
    } else {
      // Re-throw if we never received the done event - this is a real error
      throw e;
    }
  } finally {
    reader.releaseLock();
    centrifugoCleanup?.();
  }
}

/**
 * Dispatch a Centrifugo message to chat stream callbacks.
 * Used as recovery channel when the POST stream breaks.
 */
function _dispatchChatCentrifugoMessage(
  data: Record<string, unknown>,
  callbacks: {
    onToken?: (token: string) => void;
    onStatus?: (data: ChatStreamStatusEvent) => void;
    onRequirementStart?: (data: ChatStreamRequirementStartEvent) => void;
    onRequirementToken?: (data: ChatStreamRequirementTokenEvent) => void;
    onRequirementEnd?: (data: ChatStreamRequirementEndEvent) => void;
    onRequirement?: (data: ChatStreamRequirementEvent) => void;
    onRequirements?: (data: ChatStreamRequirementsEvent) => void;
    onFeatureDecisions?: (data: ChatStreamFeatureDecisionsEvent) => void;
    onDesignSessionReady?: (data: ChatStreamDesignSessionReadyEvent) => void;
    onDesignStart?: (data: ChatStreamDesignStartEvent) => void;
    onDesignOperation?: (data: ChatStreamDesignOperationEvent) => void;
    onDesignDone?: (data: ChatStreamDesignDoneEvent) => void;
    onDesignError?: (data: ChatStreamDesignErrorEvent) => void;
    onDone?: (data: ChatStreamDoneEvent) => void;
    onError?: (error: string) => void;
  },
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
        callbacks.onRequirementStart?.({ index: (data.index as number) || 0 });
        break;
      case 'requirement_token':
        callbacks.onRequirementToken?.({
          content: (data.content as string) || '',
          index: (data.index as number) || 0,
        });
        break;
      case 'requirement_end':
        callbacks.onRequirementEnd?.({ index: (data.index as number) || 0 });
        break;
      case 'requirement':
        if (data.requirement) {
          const req = data.requirement as Record<string, unknown>;
          callbacks.onRequirement?.({
            requirement: {
              content: req.content as string,
              type: req.type as string,
              deliveryStandards: (req.delivery_standards as string[]) || [],
            },
            index: (data.index as number) || 0,
          });
        }
        break;
      case 'requirements':
        callbacks.onRequirements?.({
          requirements: ((data.requirements as Array<Record<string, unknown>>) || []).map(
            (req) => ({
              content: req.content as string,
              type: req.type as string,
              deliveryStandards: (req.delivery_standards as string[]) || [],
            })
          ),
        });
        break;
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
      case 'done':
        callbacks.onDone?.({
          type: 'done',
          userMessage: keysToCamelCase(data.user_message as Record<string, unknown>),
          assistantMessage: keysToCamelCase(data.assistant_message as Record<string, unknown>),
          requirementsCreated: keysToCamelCase(data.requirements_created as unknown[]),
          requirementsUpdated: keysToCamelCase(data.requirements_updated as unknown[]) || [],
        });
        break;
      case 'error':
        callbacks.onError?.(data.error as string);
        break;
    }
  } catch (e) {
    console.error(`[Centrifugo] Failed to handle chat ${eventType}:`, e);
  }
}
