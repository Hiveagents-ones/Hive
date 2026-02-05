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
  type DesignState,
  type DesignPage,
  type DesignElement,
  type DesignConnectedEvent,
  type DesignCompletedEvent,
  type DesignOperation,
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
  /** History of operations (for debugging/undo) */
  operationHistory: DesignOperation[];
}

export interface UseDesignStreamOptions {
  /** Callback when connection established */
  onConnected?: (data: DesignConnectedEvent) => void;
  /** Callback when an operation is received */
  onOperation?: (operation: DesignOperation) => void;
  /** Callback when design generation completes */
  onCompleted?: (data: DesignCompletedEvent) => void;
  /** Callback on error */
  onError?: (error: Error) => void;
  /** Maximum operations to keep in history */
  maxOperationHistory?: number;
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
          newState.elements[operation.elementId] = {
            ...newState.elements[operation.elementId],
            ...operation.changes,
          };
        }
      } else if (operation.op === 'delete' && 'elementId' in operation) {
        delete newState.elements[operation.elementId];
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
    onError,
    maxOperationHistory = 100,
  } = options;

  const [state, setState] = useState<DesignStreamState>({
    state: { pages: [], elements: {} },
    version: 0,
    isConnected: false,
    isStreaming: false,
    isCompleted: false,
    error: null,
    epgzUrl: null,
    operationHistory: [],
  });

  // Use refs for callbacks to avoid reconnecting when they change
  const callbacksRef = useRef({
    onConnected,
    onOperation,
    onCompleted,
    onError,
  });

  // Update refs when callbacks change
  useEffect(() => {
    callbacksRef.current = {
      onConnected,
      onOperation,
      onCompleted,
      onError,
    };
  }, [onConnected, onOperation, onCompleted, onError]);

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

    // Reset state for new session
    setState({
      state: { pages: [], elements: {} },
      version: 0,
      isConnected: false,
      isStreaming: false,
      isCompleted: false,
      error: null,
      epgzUrl: null,
      operationHistory: [],
    });

    // Subscribe to SSE
    const cleanup = subscribeToDesignSession(sessionId, {
      onConnected: (data) => {
        setState((prev) => ({
          ...prev,
          state: data.state || { pages: [], elements: {} },
          version: data.version,
          isConnected: true,
          isStreaming: data.isStreaming,
          isCompleted: data.status === 'completed',
          error: null,
          epgzUrl: data.epgzUrl || null,
        }));
        callbacksRef.current.onConnected?.(data);
      },

      onOperation: (data) => {
        setState((prev) => {
          const newState = applyOperation(prev.state, data.operation);
          const newHistory = [
            ...prev.operationHistory.slice(-(maxOperationHistory - 1)),
            data.operation,
          ];

          return {
            ...prev,
            state: newState,
            version: data.version,
            operationHistory: newHistory,
          };
        });
        callbacksRef.current.onOperation?.(data.operation);
      },

      onPageStart: (data) => {
        setState((prev) => {
          const newState = applyOperation(prev.state, data.operation);
          const newHistory = [
            ...prev.operationHistory.slice(-(maxOperationHistory - 1)),
            data.operation,
          ];

          return {
            ...prev,
            state: newState,
            version: data.version,
            operationHistory: newHistory,
          };
        });
        callbacksRef.current.onOperation?.(data.operation);
      },

      onPageEnd: (data) => {
        setState((prev) => {
          const newHistory = [
            ...prev.operationHistory.slice(-(maxOperationHistory - 1)),
            data.operation,
          ];

          return {
            ...prev,
            version: data.version,
            operationHistory: newHistory,
          };
        });
        callbacksRef.current.onOperation?.(data.operation);
      },

      onCompleted: (data) => {
        setState((prev) => ({
          ...prev,
          version: data.version,
          isStreaming: false,
          isCompleted: true,
          epgzUrl: data.epgzUrl || null,
        }));
        callbacksRef.current.onCompleted?.(data);
      },

      onError: (error) => {
        setState((prev) => ({
          ...prev,
          error,
          isConnected: false,
        }));
        callbacksRef.current.onError?.(error);
      },

      onHeartbeat: () => {
        // Just keep connection alive, no state update needed
      },
    });

    return cleanup;
  }, [sessionId, maxOperationHistory]);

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
