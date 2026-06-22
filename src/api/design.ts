/**
 * Design API - Design session management and real-time streaming
 */

import apiClient from './client';
import { getRealtimeClient, subscribeToChannel, makeChannel } from './realtime';

// ============ Types ============

export interface DesignPage {
  id: string;
  name: string;
  width: number;
  height: number;
  /** Render type for page-as-view; defaults to 'svg' for backward compat */
  type?: 'svg' | 'html' | 'model';
  /** Accumulated HTML text when type === 'html' */
  html?: string;
}

export interface DesignElement {
  id: string;
  type: 'rect' | 'text' | 'button' | 'input' | 'image' | 'icon' | 'line' | 'circle' | 'group';
  pageId: string;
  x: number;
  y: number;
  // Rect/Button/Input/Image
  w?: number;
  h?: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  cornerRadius?: number;
  opacity?: number;
  // Text
  text?: string;
  fontSize?: number;
  fontFamily?: string;
  fontWeight?: string;
  textAlign?: string;
  // Button
  textColor?: string;
  // Input
  placeholder?: string;
  borderColor?: string;
  borderWidth?: number;
  // Image (AI-generated)
  imageUrl?: string;
  // Circle
  cx?: number;
  cy?: number;
  r?: number;
  // Line
  x1?: number;
  y1?: number;
  x2?: number;
  y2?: number;
  // Icon
  size?: number;
  name?: string;
  // Group
  children?: string[];
}

export interface DesignState {
  pages: DesignPage[];
  elements: Record<string, DesignElement>;
}

export interface DesignStateSummary {
  page_count: number;
  element_count: number;
  pages: Array<{ id: string; name: string }>;
}

export interface DesignSession {
  id: string;
  conversation: number;
  conversationId?: string;
  project: number;
  currentState: DesignState;
  version: number;
  epgzS3Key: string;
  epgzUrl: string;
  status: 'active' | 'completed' | 'archived';
  isStreaming: boolean;
  stateSummary: DesignStateSummary;
  createdAt: string;
  updatedAt: string;
}

export interface DesignSessionListItem {
  id: string;
  conversation: number;
  project: number;
  version: number;
  status: 'active' | 'completed' | 'archived';
  isStreaming: boolean;
  stateSummary: DesignStateSummary;
  createdAt: string;
  updatedAt: string;
}

export interface DesignSessionCreateRequest {
  conversation: number;
  project: number;
  currentState?: DesignState;
}

// ============ Design Operations ============

export type DesignOperationEventType = 'page_start' | 'page_end' | 'element' | 'done';
export type ElementOperationType = 'add' | 'update' | 'delete';

export interface PageStartOperation {
  event: 'page_start';
  page: DesignPage;
}

export interface PageEndOperation {
  event: 'page_end';
  pageId: string;
}

export interface ElementAddOperation {
  event: 'element';
  op: 'add';
  element: DesignElement;
}

export interface ElementUpdateOperation {
  event: 'element';
  op: 'update';
  elementId: string;
  changes: Partial<DesignElement>;
}

export interface ElementDeleteOperation {
  event: 'element';
  op: 'delete';
  elementId: string;
}

export interface DoneOperation {
  event: 'done';
}

export interface PageContentOperation {
  event: 'page_content';
  pageId: string;
  /** 'append' accumulates; 'replace' resets at a new document boundary */
  op: 'append' | 'replace';
  html: string;
}

export type DesignOperation =
  | PageStartOperation
  | PageEndOperation
  | ElementAddOperation
  | ElementUpdateOperation
  | ElementDeleteOperation
  | PageContentOperation
  | DoneOperation;

// ============ Event Types ============

export type DesignSSEEventType =
  | 'design_connected'
  | 'design_operation'
  | 'design_page_start'
  | 'design_page_end'
  | 'design_completed'
  | 'design_error'
  | 'design_state_update'
  | 'design_status_change'
  | 'heartbeat';

export interface DesignConnectedEvent {
  designSessionId: string;
  status: string;
  version: number;
  isStreaming: boolean;
  state: DesignState;
  createdAt: string;
  updatedAt: string;
  epgzUrl?: string;
}

export interface DesignOperationEvent {
  designSessionId: string;
  operation: DesignOperation;
  version: number;
}

export interface DesignCompletedEvent {
  designSessionId: string;
  version: number;
  epgzUrl: string;
  pageCount: number;
  elementCount: number;
}

export interface DesignErrorEvent {
  error: string;
}

export type DesignPhase = 'idle' | 'generating' | 'background' | 'stopped' | 'completed';

export interface DesignStatusChangeEvent {
  designSessionId: string;
  newStatus: DesignPhase;
  version: number;
}

// ============ API Functions ============

/**
 * List design sessions for a project
 */
export async function listDesignSessions(
  projectId?: number,
  conversationId?: number
): Promise<DesignSessionListItem[]> {
  const params = new URLSearchParams();
  if (projectId) params.append('project', String(projectId));
  if (conversationId) params.append('conversation', String(conversationId));

  const response = await apiClient.get<DesignSessionListItem[]>(
    `/design/sessions/?${params.toString()}`
  );
  return response.data;
}

/**
 * Get design session by ID
 */
export async function getDesignSession(sessionId: string): Promise<DesignSession> {
  const response = await apiClient.get<DesignSession>(`/design/sessions/${sessionId}/`);
  return response.data;
}

/**
 * Create a new design session
 */
export async function createDesignSession(
  data: DesignSessionCreateRequest
): Promise<DesignSession> {
  const response = await apiClient.post<DesignSession>('/design/sessions/', data);
  return response.data;
}

/**
 * Get design session for a conversation (creates if not exists)
 */
export async function getOrCreateDesignSession(
  conversationId: number,
  projectId: number
): Promise<DesignSession> {
  // Try to find existing session
  const sessions = await listDesignSessions(projectId, conversationId);
  if (sessions.length > 0) {
    return getDesignSession(sessions[0].id);
  }

  // Create new session
  return createDesignSession({
    conversation: conversationId,
    project: projectId,
    currentState: { pages: [], elements: {} },
  });
}

/**
 * Get current design state
 */
export async function getDesignState(
  sessionId: string
): Promise<{ sessionId: string; version: number; state: DesignState }> {
  const response = await apiClient.get(`/design/sessions/${sessionId}/state/`);
  return response.data;
}

/**
 * Apply a design operation
 */
export async function applyDesignOperation(
  sessionId: string,
  operation: DesignOperation
): Promise<{ success: boolean; version: number; error?: string }> {
  const response = await apiClient.post(
    `/design/sessions/${sessionId}/apply-op/`,
    operation
  );
  return response.data;
}

/**
 * Generate EPGZ file for a design session
 */
export async function generateEpgz(
  sessionId: string
): Promise<{ success: boolean; epgzUrl?: string; error?: string }> {
  const response = await apiClient.post(`/design/sessions/${sessionId}/generate-epgz/`);
  return response.data;
}

/**
 * Move design generation to background
 */
export async function setDesignBackground(
  sessionId: string
): Promise<{ ok: boolean; error?: string }> {
  const response = await apiClient.post(`/design/sessions/${sessionId}/background/`);
  return response.data;
}

/**
 * Stop design generation
 */
export async function stopDesignGeneration(
  sessionId: string
): Promise<{ ok: boolean; error?: string }> {
  const response = await apiClient.post(`/design/sessions/${sessionId}/stop/`);
  return response.data;
}

// ============ Real-time Subscription ============

/**
 * Transform snake_case to camelCase for connected event
 */
function transformConnectedData(raw: Record<string, unknown>): DesignConnectedEvent {
  return {
    designSessionId: raw.design_session_id as string,
    status: raw.status as string,
    version: raw.version as number,
    isStreaming: raw.is_streaming as boolean,
    state: raw.state as DesignState,
    createdAt: raw.created_at as string,
    updatedAt: raw.updated_at as string,
    epgzUrl: raw.epgz_url as string | undefined,
  };
}

/**
 * Transform operation event data
 */
function transformOperationData(raw: Record<string, unknown>): DesignOperationEvent {
  return {
    designSessionId: raw.design_session_id as string,
    operation: raw.operation as DesignOperation,
    version: raw.version as number,
  };
}

/**
 * Transform completed event data
 */
function transformCompletedData(raw: Record<string, unknown>): DesignCompletedEvent {
  return {
    designSessionId: raw.design_session_id as string,
    version: raw.version as number,
    epgzUrl: raw.epgz_url as string,
    pageCount: raw.page_count as number,
    elementCount: raw.element_count as number,
  };
}

/**
 * Transform status change event data
 */
function transformStatusChangeData(raw: Record<string, unknown>): DesignStatusChangeEvent {
  return {
    designSessionId: raw.design_session_id as string,
    newStatus: raw.new_status as DesignPhase,
    version: raw.version as number,
  };
}

export interface DesignSSEHandlers {
  onConnected?: (data: DesignConnectedEvent) => void;
  onOperation?: (data: DesignOperationEvent) => void;
  onPageStart?: (data: DesignOperationEvent) => void;
  onPageEnd?: (data: DesignOperationEvent) => void;
  onCompleted?: (data: DesignCompletedEvent) => void;
  onStatusChange?: (data: DesignStatusChangeEvent) => void;
  onError?: (error: Error) => void;
  onHeartbeat?: () => void;
}

/**
 * Dispatch a Centrifugo message to the appropriate design handler based on its type.
 * Reuses the same transform functions as the SSE path.
 */
function dispatchCentrifugoDesignMessage(
  data: Record<string, unknown>,
  handlers: DesignSSEHandlers,
  _closeConnection: () => void,
): void {
  const eventType = data.type as string;

  try {
    switch (eventType) {
      case 'design_connected':
        handlers.onConnected?.(transformConnectedData(data));
        break;
      case 'design_operation':
        handlers.onOperation?.(transformOperationData(data));
        break;
      case 'design_page_start':
        handlers.onPageStart?.(transformOperationData(data));
        break;
      case 'design_page_end':
        handlers.onPageEnd?.(transformOperationData(data));
        break;
      case 'design_completed':
        handlers.onCompleted?.(transformCompletedData(data));
        // Don't close the connection here — the subscription must stay alive
        // so that subsequent "modify" operations on the same session are received.
        // Cleanup is handled by React's useEffect when sessionId changes or component unmounts.
        break;
      case 'design_status_change':
        handlers.onStatusChange?.(transformStatusChangeData(data));
        break;
      case 'design_error':
        handlers.onError?.(new Error(data.error as string || 'Unknown design error'));
        break;
      case 'heartbeat':
        handlers.onHeartbeat?.();
        break;
      default:
        break;
    }
  } catch (e) {
    console.error(`[Centrifugo] Failed to handle design ${eventType}:`, e);
  }
}

/**
 * Subscribe to design session updates via Centrifugo.
 *
 * Initial state is fetched via REST API, then real-time updates are
 * received through the `design:{sessionId}` Centrifugo channel.
 *
 * @param sessionId - Design session UUID
 * @param handlers - Event handlers
 * @returns Cleanup function to unsubscribe
 */
export function subscribeToDesignSession(
  sessionId: string,
  handlers: DesignSSEHandlers
): () => void {
  let cleanup: (() => void) | null = null;
  let cancelled = false;

  getRealtimeClient()
    .then((client) => {
      if (cancelled) return;

      const designSub = subscribeToChannel(
        client,
        makeChannel("design", sessionId),
        (data: Record<string, unknown>) => {
          dispatchCentrifugoDesignMessage(data, handlers, () => {
            cleanup?.();
          });
        },
        (recovered: boolean) => {
          console.log(`[Centrifugo] design:${sessionId} recovered: ${recovered}`);
        },
      );
      cleanup = designSub.cleanup;
    })
    .catch((err: Error) => {
      console.error('[Centrifugo] Failed to connect for design:', err.message);
      handlers.onError?.(new Error(`Failed to connect to design session: ${err.message}`));
    });

  // Return cleanup function
  return () => {
    cancelled = true;
    cleanup?.();
  };
}
