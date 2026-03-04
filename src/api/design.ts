/**
 * Design API - Design session management and real-time streaming
 */

import apiClient from './client';

// ============ Types ============

export interface DesignPage {
  id: string;
  name: string;
  width: number;
  height: number;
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

export type DesignOperation =
  | PageStartOperation
  | PageEndOperation
  | ElementAddOperation
  | ElementUpdateOperation
  | ElementDeleteOperation
  | DoneOperation;

// ============ SSE Event Types ============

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

// ============ SSE Subscription ============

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

export interface DesignSSEHandlers {
  onConnected?: (data: DesignConnectedEvent) => void;
  onOperation?: (data: DesignOperationEvent) => void;
  onPageStart?: (data: DesignOperationEvent) => void;
  onPageEnd?: (data: DesignOperationEvent) => void;
  onCompleted?: (data: DesignCompletedEvent) => void;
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
  closeConnection: () => void,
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
        closeConnection();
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
 * Try to subscribe to design session via Centrifugo.
 * Returns cleanup function if successful, null otherwise.
 */
function trySubscribeDesignViaCentrifugo(
  sessionId: string,
  handlers: DesignSSEHandlers,
): (() => void) | null {
  try {
    const { getRealtimeClient, subscribeToChannel } = require('../api/realtime');
    let cleanup: (() => void) | null = null;
    let cancelled = false;

    getRealtimeClient()
      .then((client: import('centrifuge').Centrifuge) => {
        if (cancelled) return;

        cleanup = subscribeToChannel(
          client,
          `design:${sessionId}`,
          (data: Record<string, unknown>) => {
            dispatchCentrifugoDesignMessage(data, handlers, () => {
              cleanup?.();
            });
          },
          (recovered: boolean) => {
            console.log(`[Centrifugo] design:${sessionId} recovered: ${recovered}`);
          },
        );
      })
      .catch((err: Error) => {
        console.warn('[Centrifugo] Failed to connect for design, SSE will be used:', err.message);
      });

    return () => {
      cancelled = true;
      cleanup?.();
    };
  } catch {
    return null;
  }
}

/**
 * Subscribe to design session updates via SSE
 *
 * @param sessionId - Design session UUID
 * @param handlers - Event handlers
 * @returns Cleanup function to close connection
 */
export function subscribeToDesignSession(
  sessionId: string,
  handlers: DesignSSEHandlers
): () => void {
  // Try Centrifugo first (async, may fall back to SSE)
  const centrifugoCleanup = trySubscribeDesignViaCentrifugo(sessionId, handlers);

  // Always set up SSE as fallback / parallel source during migration
  const token = localStorage.getItem('auth_token');
  const baseUrl = import.meta.env.VITE_API_BASE_URL || 'https://mainapi.yisuitec.com/api/v1';

  // baseUrl 已经包含 /api/v1，所以不需要再添加
  let url = `${baseUrl}/design/sessions/${sessionId}/stream/`;
  if (token) {
    url += `?token=${encodeURIComponent(token)}`;
  }

  const eventSource = new EventSource(url);

  // Track connection state to prevent spurious error events
  let isConnected = false;
  let isCompleted = false;
  let isClosed = false;

  // Connected event
  eventSource.addEventListener('design_connected', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformConnectedData(rawData);
      isConnected = true;
      handlers.onConnected?.(data);
    } catch (e) {
      console.error('Failed to parse design_connected event:', e);
    }
  });

  // Operation event
  eventSource.addEventListener('design_operation', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformOperationData(rawData);
      handlers.onOperation?.(data);
    } catch (e) {
      console.error('Failed to parse design_operation event:', e);
    }
  });

  // Page start event
  eventSource.addEventListener('design_page_start', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformOperationData(rawData);
      handlers.onPageStart?.(data);
    } catch (e) {
      console.error('Failed to parse design_page_start event:', e);
    }
  });

  // Page end event
  eventSource.addEventListener('design_page_end', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformOperationData(rawData);
      handlers.onPageEnd?.(data);
    } catch (e) {
      console.error('Failed to parse design_page_end event:', e);
    }
  });

  // Completed event
  eventSource.addEventListener('design_completed', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      const data = transformCompletedData(rawData);
      isCompleted = true;
      handlers.onCompleted?.(data);
      // Close connection after completion to prevent onerror from firing
      isClosed = true;
      eventSource.close();
    } catch (e) {
      console.error('Failed to parse design_completed event:', e);
    }
  });

  // Error event
  eventSource.addEventListener('design_error', (event) => {
    try {
      const rawData = JSON.parse(event.data);
      handlers.onError?.(new Error(rawData.error));
    } catch (e) {
      handlers.onError?.(new Error('Unknown design error'));
    }
  });

  // Heartbeat
  eventSource.addEventListener('heartbeat', () => {
    handlers.onHeartbeat?.();
  });

  // Connection error - handle reconnection gracefully
  eventSource.onerror = () => {
    // Don't trigger error if we closed intentionally or already completed
    if (isClosed || isCompleted) {
      return;
    }

    if (isConnected && eventSource.readyState === EventSource.CLOSED) {
      // Connection closed after successful connect - normal for completed sessions
      return;
    }

    if (eventSource.readyState === EventSource.CONNECTING) {
      // Browser is auto-reconnecting - let it retry without triggering error UI
      console.log(`[Design SSE] Reconnecting to session ${sessionId}...`);
      return;
    }

    // readyState === CLOSED and never connected - session is truly unavailable
    handlers.onError?.(
      new Error(`Design session ${sessionId} is not active or has completed`)
    );
  };

  // Return cleanup function
  return () => {
    isClosed = true;
    centrifugoCleanup?.();
    eventSource.close();
  };
}
