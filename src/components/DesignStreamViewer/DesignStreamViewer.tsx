/**
 * DesignStreamViewer - Real-time design preview component
 *
 * Renders design elements on an SVG canvas with support for:
 * - Real-time streaming updates from LLM
 * - Multiple pages with navigation
 * - Zoom and pan controls
 * - Element animations via framer-motion
 */

import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { AnimatePresence } from 'framer-motion';
import { useDesignStream } from '@/hooks/useDesignStream';
import type {
  DesignState,
  DesignConnectedEvent,
  DesignCompletedEvent,
} from '@/api/design';
import DesignElementRenderer from './DesignElement';
import './DesignStreamViewer.css';

export interface DesignStreamViewerProps {
  /** Design session ID for SSE subscription */
  sessionId?: string | null;
  /** Static design state (when not using SSE) */
  staticState?: DesignState;
  /** Initial zoom level (default: 1) */
  initialZoom?: number;
  /** Callback when design completes */
  onCompleted?: (data: DesignCompletedEvent) => void;
  /** Callback when connection established */
  onConnected?: (data: DesignConnectedEvent) => void;
  /** Show zoom controls */
  showControls?: boolean;
  /** Show page navigation */
  showPageNav?: boolean;
  /** Custom class name */
  className?: string;
  /** Set of selected element IDs */
  selectedElementIds?: Set<string>;
  /** Callback when an element is clicked */
  onElementClick?: (element: import('@/api/design').DesignElement) => void;
}

/**
 * DesignStreamViewer component
 */
export function DesignStreamViewer({
  sessionId,
  staticState,
  initialZoom = 1,
  onCompleted,
  onConnected,
  showControls = true,
  showPageNav = true,
  className = '',
  selectedElementIds,
  onElementClick,
}: DesignStreamViewerProps) {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [zoom, setZoom] = useState(initialZoom);
  const containerRef = useRef<HTMLDivElement>(null);

  // Use SSE stream or local state
  const streamState = useDesignStream(sessionId || null, {
    onConnected,
    onCompleted,
  });

  const state = sessionId ? streamState.state : (staticState || { pages: [], elements: {} });
  const isStreaming = sessionId ? streamState.isStreaming : false;
  const isConnected = sessionId ? streamState.isConnected : true;
  const error = sessionId ? streamState.error : null;

  // Get current page — infer from elements if page list hasn't populated yet
  const currentPage = useMemo(() => {
    if (state.pages.length > 0) {
      return state.pages[Math.min(currentPageIndex, state.pages.length - 1)];
    }
    // Fallback: infer pageId from the first element that has one
    const firstPageId = Object.values(state.elements).find((el) => el.pageId)?.pageId;
    return { id: firstPageId || 'default', name: 'Default', width: 1440, height: 900 };
  }, [state.pages, currentPageIndex, state.elements]);

  // Collect IDs of elements that are children of a group (to avoid double-rendering)
  const groupChildIds = useMemo(() => {
    const ids = new Set<string>();
    for (const el of Object.values(state.elements)) {
      if (el.type === 'group' && el.children) {
        for (const childId of el.children) {
          ids.add(childId);
        }
      }
    }
    return ids;
  }, [state.elements]);

  // Get top-level elements for current page (exclude group children)
  const pageElements = useMemo(() => {
    const isSinglePage = state.pages.length <= 1;
    return Object.values(state.elements).filter(
      (el) =>
        (isSinglePage || el.pageId === currentPage.id || !el.pageId) &&
        !groupChildIds.has(el.id)
    );
  }, [state.elements, currentPage.id, groupChildIds, state.pages.length]);

  // Handle zoom
  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.1, 3));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.1, 0.1));
  const handleZoomReset = () => setZoom(1);

  // Track whether user manually navigated (to avoid auto-switch overriding)
  const userNavigatedRef = useRef(false);

  // Handle page navigation (marks as user-initiated)
  const handlePrevPage = () => {
    userNavigatedRef.current = true;
    setCurrentPageIndex((i) => Math.max(0, i - 1));
  };
  const handleNextPage = () => {
    userNavigatedRef.current = true;
    setCurrentPageIndex((i) => Math.min(state.pages.length - 1, i + 1));
  };

  // Track previous page count to detect new pages
  const prevPageCountRef = useRef(state.pages.length);

  // Reset user navigation flag when streaming starts
  useEffect(() => {
    if (isStreaming) {
      userNavigatedRef.current = false;
    }
  }, [isStreaming]);

  useEffect(() => {
    const prevCount = prevPageCountRef.current;
    const newCount = state.pages.length;
    prevPageCountRef.current = newCount;

    if (newCount === 0) return;

    if (isStreaming && newCount > prevCount && !userNavigatedRef.current) {
      // Auto-switch to the latest page during streaming (unless user navigated)
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCurrentPageIndex(newCount - 1);
    } else if (currentPageIndex >= newCount) {
      // Clamp index if pages were removed
      setCurrentPageIndex(newCount - 1);
    }
  }, [state.pages.length, isStreaming, currentPageIndex]);

  // Auto-fit zoom when first page appears
  const hasAutoFittedRef = useRef(false);
  useEffect(() => {
    if (hasAutoFittedRef.current) return;
    if (state.pages.length === 0) return;
    const wrapper = containerRef.current?.querySelector('.design-viewer__canvas-wrapper');
    if (!wrapper) return;

    const wrapperW = wrapper.clientWidth - 48; // subtract horizontal padding
    const wrapperH = wrapper.clientHeight - 72; // subtract padding + bottom tab space
    if (wrapperW <= 0 || wrapperH <= 0) return;

    const page = state.pages[0];
    const fitZoom = Math.min(wrapperW / page.width, wrapperH / page.height, 1);
    // Round to nearest 0.05 for clean display
    const rounded = Math.round(fitZoom * 20) / 20;
    if (rounded > 0 && rounded !== 1) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setZoom(rounded);
    }
    hasAutoFittedRef.current = true;
}, [state.pages, zoom]);

  // Reset auto-fit flag when session changes
  useEffect(() => {
    hasAutoFittedRef.current = false;
  }, [sessionId]);

  // Loading state
  if (sessionId && !isConnected) {
    return (
      <div className={`design-viewer design-viewer--loading ${className}`}>
        <div className="design-viewer__loading">
          <div className="design-viewer__spinner" />
          <span>Connecting to design session...</span>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={`design-viewer design-viewer--error ${className}`}>
        <div className="design-viewer__error">
          <span className="design-viewer__error-icon">!</span>
          <span>{error.message}</span>
        </div>
      </div>
    );
  }

  return (
    <div className={`design-viewer ${className}`} ref={containerRef}>
      {/* Controls */}
      {showControls && (
        <div className="design-viewer__controls">
          <button
            className="design-viewer__control-btn"
            onClick={handleZoomOut}
            disabled={zoom <= 0.1}
            title="Zoom out"
          >
            -
          </button>
          <button
            className="design-viewer__control-btn design-viewer__control-btn--reset"
            onClick={handleZoomReset}
            title="Reset zoom"
          >
            {Math.round(zoom * 100)}%
          </button>
          <button
            className="design-viewer__control-btn"
            onClick={handleZoomIn}
            disabled={zoom >= 3}
            title="Zoom in"
          >
            +
          </button>
        </div>
      )}

      {/* Streaming indicator */}
      {isStreaming && (
        <div className="design-viewer__streaming">
          <div className="design-viewer__streaming-dot" />
          <span>Generating design...</span>
        </div>
      )}

      {/* Canvas */}
      <div className="design-viewer__canvas-wrapper">
        <svg
          className="design-viewer__canvas"
          width={currentPage.width * zoom}
          height={currentPage.height * zoom}
          viewBox={`0 0 ${currentPage.width} ${currentPage.height}`}
        >
          {/* Background */}
          <rect
            x="0"
            y="0"
            width={currentPage.width}
            height={currentPage.height}
            fill="#FFFFFF"
            className="design-viewer__background"
          />

          {/* Elements with animation */}
          <AnimatePresence>
            {pageElements.map((element, index) => (
              <DesignElementRenderer
                key={element.id}
                element={element}
                index={index}
                isStreaming={isStreaming}
                allElements={state.elements}
                isSelected={selectedElementIds?.has(element.id) ?? false}
                onElementClick={onElementClick ? (_el) => onElementClick(_el) : undefined}
              />
            ))}
          </AnimatePresence>
        </svg>
      </div>

      {/* Page navigation */}
      {showPageNav && state.pages.length > 1 && (
        <div className="design-viewer__page-nav">
          <button
            className="design-viewer__page-btn"
            onClick={handlePrevPage}
            disabled={currentPageIndex === 0}
          >
            &lt;
          </button>
          <span className="design-viewer__page-info">
            {currentPageIndex + 1} / {state.pages.length}
          </span>
          <button
            className="design-viewer__page-btn"
            onClick={handleNextPage}
            disabled={currentPageIndex >= state.pages.length - 1}
          >
            &gt;
          </button>
        </div>
      )}

      {/* Page tabs */}
      {showPageNav && state.pages.length > 0 && (
        <div className="design-viewer__page-tabs">
          {state.pages.map((page, index) => (
            <button
              key={page.id}
              className={`design-viewer__page-tab ${
                index === currentPageIndex ? 'design-viewer__page-tab--active' : ''
              }`}
              onClick={() => {
                userNavigatedRef.current = true;
                setCurrentPageIndex(index);
              }}
            >
              {page.name}
            </button>
          ))}
        </div>
      )}

      {/* Stats */}
      <div className="design-viewer__stats">
        <span>
          {pageElements.length} elements | {currentPage.width}x{currentPage.height}
        </span>
      </div>
    </div>
  );
}

export default DesignStreamViewer;
