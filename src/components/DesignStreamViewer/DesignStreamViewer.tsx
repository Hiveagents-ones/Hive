/**
 * DesignStreamViewer - Real-time design preview component
 *
 * Renders design elements on an SVG canvas with support for:
 * - Real-time streaming updates from LLM
 * - Multiple pages with navigation
 * - Zoom and pan controls
 * - Element animations via framer-motion
 */

import { useState, useMemo, useRef, useEffect } from 'react';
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

  // Get current page
  const currentPage = useMemo(() => {
    if (state.pages.length === 0) {
      return { id: 'default', name: 'Default', width: 1440, height: 900 };
    }
    return state.pages[Math.min(currentPageIndex, state.pages.length - 1)];
  }, [state.pages, currentPageIndex]);

  // Get elements for current page
  const pageElements = useMemo(() => {
    return Object.values(state.elements).filter(
      (el) => el.pageId === currentPage.id || !el.pageId
    );
  }, [state.elements, currentPage.id]);

  // Handle zoom
  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.1, 3));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.1, 0.1));
  const handleZoomReset = () => setZoom(1);

  // Handle page navigation
  const handlePrevPage = () => {
    setCurrentPageIndex((i) => Math.max(0, i - 1));
  };
  const handleNextPage = () => {
    setCurrentPageIndex((i) => Math.min(state.pages.length - 1, i + 1));
  };

  // Reset page index when pages change
  useEffect(() => {
    if (currentPageIndex >= state.pages.length && state.pages.length > 0) {
      setCurrentPageIndex(state.pages.length - 1);
    }
  }, [state.pages.length, currentPageIndex]);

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
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
          }}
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
              onClick={() => setCurrentPageIndex(index)}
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
