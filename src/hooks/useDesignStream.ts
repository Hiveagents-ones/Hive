/**
 * useDesignStream - React hook for subscribing to design session updates
 *
 * Provides real-time design updates via SSE for streaming prototype generation.
 *
 * @example
 * ```tsx
 * function DesignPreview({ sessionId }: { sessionId: string }) {
 *   const { state, isConnected, isStreaming, error } = useDesignStream(sessionId);
 *
 *   if (!isConnected) return <div>Connecting...</div>;
 *   if (error) return <div>Error: {error.message}</div>;
 *
 *   return (
 *     <DesignCanvas
 *       pages={state.pages}
 *       elements={state.elements}
 *       isStreaming={isStreaming}
 *     />
 *   );
 * }
 * ```
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import {
  subscribeToDesignSession,
  getDesignState,
  getDesignSession,
  type DesignState,
  type DesignPage,
  type DesignElement,
  type DesignConnectedEvent,
  type DesignCompletedEvent,
  type DesignOperation,
  type DesignPhase,
  type DesignStatusChangeEvent,
} from '@/api/design';

export interface DesignStreamState {
  /** Current design state with pages and elements */
  state: DesignState;
  /** Current version number */
  version: number;
  /** Whether SSE connection is active */
  isConnected: boolean;
  /** Whether design is currently being streamed from LLM */
  isStreaming: boolean;
  /** Whether design generation is completed */
  isCompleted: boolean;
  /** Connection error if any */
  error: Error | null;
  /** URL to download generated EPGZ file */
  epgzUrl: string | null;
  /** Current design phase for 4-state machine */
  designPhase: DesignPhase;
}

export interface UseDesignStreamOptions {
  /** Callback when connection established */
  onConnected?: (data: DesignConnectedEvent) => void;
  /** Callback when an operation is received */
  onOperation?: (operation: DesignOperation) => void;
  /** Callback when design generation completes */
  onCompleted?: (data: DesignCompletedEvent) => void;
  /** Callback on status change (generating/background/stopped/completed) */
  onStatusChange?: (data: DesignStatusChangeEvent) => void;
  /** Callback on error */
  onError?: (error: Error) => void;
  /** When true, skip applying operations (subscription stays alive) */
  isPaused?: boolean;
}

/**
 * Apply a design operation to the current state
 */
function applyOperation(state: DesignState, operation: DesignOperation): DesignState {
  const newState = {
    pages: [...state.pages],
    elements: { ...state.elements },
  };

  switch (operation.event) {
    case 'page_start': {
      const existingIndex = newState.pages.findIndex(
        (p) => p.id === operation.page.id
      );
      if (existingIndex >= 0) {
        // Update existing page
        newState.pages[existingIndex] = {
          ...newState.pages[existingIndex],
          ...operation.page,
        };
      } else {
        // Add new page
        newState.pages.push(operation.page);
      }
      break;
    }

    case 'element': {
      if (operation.op === 'add' && 'element' in operation) {
        newState.elements[operation.element.id] = operation.element;
      } else if (operation.op === 'update' && 'elementId' in operation && 'changes' in operation) {
        if (newState.elements[operation.elementId]) {
          // Filter out undefined values to avoid overwriting valid properties
          const filteredChanges: Record<string, unknown> = {};
          for (const [key, value] of Object.entries(operation.changes)) {
            if (value !== undefined) {
              filteredChanges[key] = value;
            }
          }
          newState.elements[operation.elementId] = {
            ...newState.elements[operation.elementId],
            ...filteredChanges,
          } as DesignElement;
        }
      } else if (operation.op === 'delete' && 'elementId' in operation) {
        const deletedId = operation.elementId;
        delete newState.elements[deletedId];
        // Clean up references from group children
        for (const el of Object.values(newState.elements)) {
          if (el.type === 'group' && el.children?.includes(deletedId)) {
            el.children = el.children.filter((c) => c !== deletedId);
          }
        }
      }
      break;
    }

    case 'page_content': {
      const idx = newState.pages.findIndex((p) => p.id === operation.pageId);
      if (idx >= 0) {
        const prev = newState.pages[idx].html || '';
        newState.pages[idx] = {
          ...newState.pages[idx],
          // 'replace' resets at a new document boundary; 'append' accumulates
          html: operation.op === 'replace' ? operation.html : prev + operation.html,
        };
      }
      break;
    }

    case 'page_end':
    case 'done':
      // No state change needed
      break;
  }

  return newState;
}

/**
 * Hook for subscribing to design session updates via SSE
 *
 * @param sessionId - The design session UUID to subscribe to (null to disable)
 * @param options - Configuration options
 * @returns Current design state and streaming status
 */
export function useDesignStream(
  sessionId: string | null,
  options: UseDesignStreamOptions = {}
): DesignStreamState {
  const {
    onConnected,
    onOperation,
    onCompleted,
    onStatusChange,
    onError,
    isPaused = false,
  } = options;

  const [state, setState] = useState<DesignStreamState>({
    state: { pages: [], elements: {} },
    version: 0,
    isConnected: false,
    isStreaming: false,
    isCompleted: false,
    error: null,
    epgzUrl: null,
    designPhase: 'idle',
  });

  // Use refs for callbacks and isPaused to avoid reconnecting when they change
  const callbacksRef = useRef({
    onConnected,
    onOperation,
    onCompleted,
    onStatusChange,
    onError,
  });
  const isPausedRef = useRef(isPaused);

  // Update refs when callbacks change
  useEffect(() => {
    callbacksRef.current = {
      onConnected,
      onOperation,
      onCompleted,
      onStatusChange,
      onError,
    };
  }, [onConnected, onOperation, onCompleted, onStatusChange, onError]);

  useEffect(() => {
    isPausedRef.current = isPaused;
  }, [isPaused]);

  // ---- Stall watchdog ----------------------------------------------------
  // Design ops arrive ONLY via Centrifugo push. If the subscription silently
  // dies mid-generation the canvas freezes at "generating" forever even
  // though the session completed server-side. While generating, if no op /
  // version change lands for STALL_MS, reconcile from the REST session
  // detail (canvas state + completion status). visibilitychange→visible
  // triggers an immediate check for users returning to a frozen tab.
  const stateRef = useRef(state);
  stateRef.current = state;
  const lastChangeRef = useRef(Date.now());
  useEffect(() => {
    lastChangeRef.current = Date.now();
  }, [state.version, state.designPhase, state.isStreaming]);

  useEffect(() => {
    if (!sessionId) return;
    const STALL_MS = 45_000;
    let busy = false;

    const tick = async () => {
      if (busy || document.hidden) return;
      const cur = stateRef.current;
      const generating = cur.designPhase === 'generating' || cur.isStreaming;
      if (!generating) return;
      if (Date.now() - lastChangeRef.current < STALL_MS) return;

      busy = true;
      try {
        // getDesignSession returns the raw DRF payload (snake_case) — read
        // both spellings defensively.
        const raw = (await getDesignSession(sessionId)) as unknown as Record<string, unknown>;
        const status = raw.status as string | undefined;
        const srvStreaming = Boolean(raw.is_streaming ?? raw.isStreaming);
        const srvState = (raw.current_state ?? raw.currentState) as DesignState | undefined;
        const srvVersion = raw.version as number | undefined;
        const srvEpgz = (raw.epgz_url ?? raw.epgzUrl) as string | undefined;
        const completed = status === 'completed';
        console.warn(
          `[DesignWatchdog] stream stalled; reconciled from REST: status=${status} version=${srvVersion}`,
        );
        setState((prev) => ({
          ...prev,
          state: srvState ?? prev.state,
          version: srvVersion ?? prev.version,
          isStreaming: srvStreaming && !completed,
          isCompleted: completed || prev.isCompleted,
          epgzUrl: srvEpgz || prev.epgzUrl,
          designPhase: completed ? 'completed' : prev.designPhase,
        }));
        lastChangeRef.current = Date.now();
      } catch {
        // Network hiccup — next tick retries.
      } finally {
        busy = false;
      }
    };

    const timer = window.setInterval(tick, 30_000);
    const onVisible = () => {
      if (!document.hidden) void tick();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [sessionId]);

  // Subscribe to SSE when sessionId changes
  useEffect(() => {
    if (!sessionId) {
      setState((prev) => ({
        ...prev,
        isConnected: false,
        isStreaming: false,
      }));
      return;
    }

    // Mark as connecting but preserve existing state to avoid white flash
    // The server will send the full state in design_connected
    setState((prev) => ({
      ...prev,
      isConnected: false,
      isStreaming: false,
      isCompleted: false,
      error: null,
    }));

    // 兜底：已完成的 session 不会再推 design_connected,主动 GET 一次当前 state。
    // SSE onConnected 会在之后到达时覆盖这里设置的状态。
    let cancelledFetch = false;
    getDesignState(sessionId)
      .then((result) => {
        if (cancelledFetch) return;
        setState((prev) => ({
          ...prev,
          state: result.state ?? prev.state,
          version: result.version ?? prev.version,
          isConnected: true,
        }));
      })
      .catch(() => {
        // 静默忽略 — SSE onConnected 会接管
      });

    // Subscribe to SSE
    const cleanup = subscribeToDesignSession(sessionId, {
      onConnected: (data) => {
        // Map server status to designPhase
        let phase: DesignPhase = 'idle';
        if (data.status === 'completed') phase = 'completed';
        else if (data.status === 'generating') phase = 'generating';
        else if (data.status === 'background') phase = 'background';
        else if (data.status === 'stopped') phase = 'stopped';
        else if (data.isStreaming) phase = 'generating';

        setState((prev) => ({
          ...prev,
          state: data.state || prev.state,
          version: data.version,
          isConnected: true,
          isStreaming: data.isStreaming,
          isCompleted: data.status === 'completed',
          error: null,
          epgzUrl: data.epgzUrl || null,
          designPhase: phase,
        }));
        callbacksRef.current.onConnected?.(data);
      },

      onOperation: (data) => {
        // When paused (background mode), skip applying operations
        if (isPausedRef.current) return;

        setState((prev) => ({
          ...prev,
          state: applyOperation(prev.state, data.operation),
          version: data.version,
          isConnected: true,
          isStreaming: true,
          designPhase: 'generating',
        }));
        callbacksRef.current.onOperation?.(data.operation);
      },

      onPageStart: (data) => {
        if (isPausedRef.current) return;

        setState((prev) => ({
          ...prev,
          state: applyOperation(prev.state, data.operation),
          version: data.version,
          isConnected: true,
          isStreaming: true,
          designPhase: 'generating',
        }));
        callbacksRef.current.onOperation?.(data.operation);
      },

      onPageEnd: (data) => {
        if (isPausedRef.current) return;

        setState((prev) => ({
          ...prev,
          version: data.version,
        }));
        callbacksRef.current.onOperation?.(data.operation);
      },

      onCompleted: (data) => {
        // When paused, load full state via REST instead of relying on streamed ops
        if (isPausedRef.current) {
          getDesignState(sessionId).then((result) => {
            setState((prev) => ({
              ...prev,
              state: result.state,
              version: result.version,
              isStreaming: false,
              isCompleted: true,
              epgzUrl: data.epgzUrl || null,
              designPhase: 'completed',
            }));
          }).catch(() => {
            // Fallback: just mark completed with current state
            setState((prev) => ({
              ...prev,
              version: data.version,
              isStreaming: false,
              isCompleted: true,
              epgzUrl: data.epgzUrl || null,
              designPhase: 'completed',
            }));
          });
        } else {
          setState((prev) => ({
            ...prev,
            version: data.version,
            isStreaming: false,
            isCompleted: true,
            epgzUrl: data.epgzUrl || null,
            designPhase: 'completed',
          }));
        }
        callbacksRef.current.onCompleted?.(data);
      },

      onStatusChange: (data) => {
        setState((prev) => ({
          ...prev,
          version: data.version,
          designPhase: data.newStatus,
          isStreaming: data.newStatus === 'generating' || data.newStatus === 'background',
        }));
        callbacksRef.current.onStatusChange?.(data);
      },

      onError: (error) => {
        setState((prev) => ({
          ...prev,
          error,
          isConnected: false,
          designPhase: 'idle',
        }));
        callbacksRef.current.onError?.(error);
      },

      onHeartbeat: () => {
        // Just keep connection alive, no state update needed
      },
    });

    return () => {
      cancelledFetch = true;
      cleanup();
    };
  }, [sessionId]);

  return state;
}

/**
 * Hook for managing local design state (without SSE)
 *
 * Useful for previewing designs or editing without server connection.
 */
export function useLocalDesignState(initialState?: DesignState) {
  const [state, setState] = useState<DesignState>(
    initialState || { pages: [], elements: {} }
  );

  const applyOp = useCallback((operation: DesignOperation) => {
    setState((prev) => applyOperation(prev, operation));
  }, []);

  const setElement = useCallback(
    (id: string, element: DesignElement) => {
      setState((prev) => ({
        ...prev,
        elements: { ...prev.elements, [id]: element },
      }));
    },
    []
  );

  const deleteElement = useCallback((id: string) => {
    setState((prev) => {
      const newElements = { ...prev.elements };
      delete newElements[id];
      return { ...prev, elements: newElements };
    });
  }, []);

  const addPage = useCallback((page: DesignPage) => {
    setState((prev) => ({
      ...prev,
      pages: [...prev.pages, page],
    }));
  }, []);

  const clear = useCallback(() => {
    setState({ pages: [], elements: {} });
  }, []);

  return {
    state,
    applyOp,
    setElement,
    deleteElement,
    addPage,
    clear,
  };
}

export default useDesignStream;
