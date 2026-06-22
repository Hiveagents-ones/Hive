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
  DesignElement,
  DesignConnectedEvent,
  DesignCompletedEvent,
  DesignOperation,
  DesignPhase,
} from '@/api/design';
import DesignElementRenderer from './DesignElement';
import { HtmlPageRenderer } from './HtmlPageRenderer';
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
  /** Current design action ('create' or 'modify') */
  action?: 'create' | 'modify';
  /** Current design phase from parent state machine */
  designPhase?: DesignPhase;
  /** Callback to move generation to background */
  onBackground?: () => void;
  /** Callback to stop generation */
  onStop?: () => void;
}

/** Calculate bounding box for a design element in design coordinates. */
function calcElementBBox(el: DesignElement): { x: number; y: number; w: number; h: number } {
  switch (el.type) {
    case 'circle': {
      const cx = el.cx ?? el.x ?? 0;
      const cy = el.cy ?? el.y ?? 0;
      const r = el.r ?? 50;
      return { x: cx - r, y: cy - r, w: r * 2, h: r * 2 };
    }
    case 'line': {
      const x1 = el.x1 ?? el.x ?? 0;
      const y1 = el.y1 ?? el.y ?? 0;
      const x2 = el.x2 ?? x1 + 100;
      const y2 = el.y2 ?? y1;
      return {
        x: Math.min(x1, x2), y: Math.min(y1, y2),
        w: Math.abs(x2 - x1) || 1, h: Math.abs(y2 - y1) || 1,
      };
    }
    case 'text':
      return {
        x: el.x ?? 0,
        y: (el.y ?? 0) - (el.fontSize ?? 14),
        w: (el.text?.length ?? 4) * (el.fontSize ?? 14) * 0.6,
        h: (el.fontSize ?? 14) * 1.4,
      };
    case 'icon':
      return { x: el.x ?? 0, y: el.y ?? 0, w: el.size ?? 24, h: el.size ?? 24 };
    default:
      return { x: el.x ?? 0, y: el.y ?? 0, w: el.w ?? 100, h: el.h ?? 50 };
  }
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
  action,
  designPhase,
  onBackground,
  onStop,
}: DesignStreamViewerProps) {
  const [currentPageIndex, setCurrentPageIndex] = useState(0);
  const [zoom, setZoom] = useState(initialZoom);
  const containerRef = useRef<HTMLDivElement>(null);

  // ========== Refs for latest values in async callbacks ==========
  const stateRef = useRef<DesignState>({ pages: [], elements: {} });
  const currentPageIndexRef = useRef(0);
  const zoomRef = useRef(initialZoom);

  // ========== Modify Focus Tracking ==========
  const pendingFocusRef = useRef<Array<{ id: string; pageId: string }>>([]);
  const focusAnimatingRef = useRef(false);
  const focusBatchTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Ref to always call the latest version of processNextBatch
  const processNextBatchRef = useRef<() => void>(() => {});

  /** Smooth-scroll (and optionally zoom) the canvas to center on a set of elements. */
  function scrollToElements(elementIds: string[]) {
    const wrapper = containerRef.current?.querySelector(
      '.design-viewer__canvas-wrapper',
    ) as HTMLElement | null;
    if (!wrapper) return;

    const curState = stateRef.current;
    const curZoom = zoomRef.current;

    // Calculate union bounding box
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const id of elementIds) {
      const el = curState.elements[id];
      if (!el) continue;
      const b = calcElementBBox(el);
      minX = Math.min(minX, b.x);
      minY = Math.min(minY, b.y);
      maxX = Math.max(maxX, b.x + b.w);
      maxY = Math.max(maxY, b.y + b.h);
    }
    if (!isFinite(minX)) return;

    // Add padding (design coords)
    const PAD = 60;
    minX -= PAD; minY -= PAD; maxX += PAD; maxY += PAD;

    const bboxCenterX = (minX + maxX) / 2;
    const bboxCenterY = (minY + maxY) / 2;
    const bboxW = maxX - minX;
    const bboxH = maxY - minY;

    // If bbox overflows viewport at current zoom, zoom out to fit
    let targetZoom = curZoom;
    const vw = wrapper.clientWidth;
    const vh = wrapper.clientHeight;
    if (bboxW * curZoom > vw || bboxH * curZoom > vh) {
      targetZoom = Math.min(vw / bboxW, vh / bboxH) * 0.9;
      targetZoom = Math.max(0.15, Math.round(targetZoom * 20) / 20);
    }

    const doScroll = (z: number) => {
      const svg = wrapper.querySelector('svg');
      if (!svg) return;
      const svgRect = svg.getBoundingClientRect();
      const wrapperRect = wrapper.getBoundingClientRect();
      const ox = svgRect.left - wrapperRect.left + wrapper.scrollLeft;
      const oy = svgRect.top - wrapperRect.top + wrapper.scrollTop;
      wrapper.scrollTo({
        left: Math.max(0, ox + bboxCenterX * z - vw / 2),
        top: Math.max(0, oy + bboxCenterY * z - vh / 2),
        behavior: 'smooth',
      });
    };

    if (targetZoom !== curZoom) {
      const svg = wrapper.querySelector('svg');
      svg?.classList.add('design-viewer__canvas--transitioning');
      setZoom(targetZoom);
      zoomRef.current = targetZoom;
      // Scroll after CSS zoom transition settles
      setTimeout(() => {
        doScroll(targetZoom);
        svg?.classList.remove('design-viewer__canvas--transitioning');
      }, 350);
    } else {
      doScroll(curZoom);
    }
  }

  /** Process page batches sequentially with animation gaps. */
  function runFocusBatches(batches: [string, string[]][], index: number) {
    if (index >= batches.length) {
      focusAnimatingRef.current = false;
      // Drain anything that arrived during animation
      if (pendingFocusRef.current.length > 0) processNextBatchRef.current();
      return;
    }

    focusAnimatingRef.current = true;
    const [pageId, elementIds] = batches[index];
    const curState = stateRef.current;

    // Switch page if needed
    const pageIdx = curState.pages.findIndex(p => p.id === pageId);
    if (pageIdx >= 0 && pageIdx !== currentPageIndexRef.current) {
      // eslint-disable-next-line react-hooks/rules-of-hooks -- userNavigatedRef is declared later but always initialised before this runs
      userNavigatedRef.current = true;
      setCurrentPageIndex(pageIdx);
      // Wait two frames for React render + layout
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          scrollToElements(elementIds);
          setTimeout(() => runFocusBatches(batches, index + 1), 700);
        });
      });
    } else {
      scrollToElements(elementIds);
      setTimeout(() => runFocusBatches(batches, index + 1), 700);
    }
  }

  /** Dequeue pending items, group by page, kick off sequential animation. */
  function processNextBatch() {
    const items = pendingFocusRef.current;
    pendingFocusRef.current = [];
    if (items.length === 0) return;

    const seen = new Set<string>();
    const byPage = new Map<string, string[]>();
    for (const { id, pageId } of items) {
      if (seen.has(id)) continue;
      seen.add(id);
      if (!byPage.has(pageId)) byPage.set(pageId, []);
      byPage.get(pageId)!.push(id);
    }

    runFocusBatches(Array.from(byPage.entries()), 0);
  }

  // Keep ref pointing to the latest version of processNextBatch
  processNextBatchRef.current = processNextBatch;

  /** Intercept streaming operations for modify focus tracking. */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const handleStreamOperation = useCallback(
    (operation: DesignOperation) => {
      if (action !== 'modify') return;
      if (operation.event !== 'element') return;

      let id: string | undefined;
      let pageId: string | undefined;

      if (operation.op === 'add' && 'element' in operation) {
        id = operation.element.id;
        pageId = operation.element.pageId;
      } else if (operation.op === 'update' && 'elementId' in operation) {
        id = operation.elementId;
        pageId = stateRef.current.elements[operation.elementId]?.pageId;
      }
      // Skip delete — nothing to focus on

      if (id && pageId) {
        pendingFocusRef.current.push({ id, pageId });
        if (!focusAnimatingRef.current) {
          if (focusBatchTimerRef.current) clearTimeout(focusBatchTimerRef.current);
          focusBatchTimerRef.current = setTimeout(
            () => processNextBatchRef.current(),
            250,
          );
        }
      }
    },
    [action],
  );

  // Cleanup focus tracking timer
  useEffect(() => {
    return () => {
      if (focusBatchTimerRef.current) clearTimeout(focusBatchTimerRef.current);
    };
  }, []);

  // ========== SSE Stream ==========
  const streamState = useDesignStream(sessionId || null, {
    onConnected,
    onCompleted,
    onOperation: handleStreamOperation,
  });

  const state = sessionId ? streamState.state : (staticState || { pages: [], elements: {} });
  const isStreaming = sessionId ? streamState.isStreaming : false;
  const isConnected = sessionId ? streamState.isConnected : true;
  const error = sessionId ? streamState.error : null;

  // Keep refs updated with latest values
  stateRef.current = state;
  currentPageIndexRef.current = currentPageIndex;
  zoomRef.current = zoom;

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

      {/* Phase indicator with action buttons */}
      {designPhase === 'generating' && (
        <div className="design-viewer__phase design-viewer__phase--generating">
          <div className="design-viewer__streaming-dot" />
          <span>{action === 'modify' ? '正在修改设计...' : '正在生成设计...'}</span>
          {onBackground && (
            <button className="design-viewer__phase-btn design-viewer__phase-btn--bg" onClick={onBackground}>
              后台生成
            </button>
          )}
          {onStop && (
            <button className="design-viewer__phase-btn design-viewer__phase-btn--stop" onClick={onStop}>
              停止
            </button>
          )}
        </div>
      )}
      {designPhase === 'background' && (
        <div className="design-viewer__phase design-viewer__phase--background">
          <div className="design-viewer__streaming-dot design-viewer__streaming-dot--bg" />
          <span>后台生成中...</span>
          {onStop && (
            <button className="design-viewer__phase-btn design-viewer__phase-btn--stop" onClick={onStop}>
              停止
            </button>
          )}
        </div>
      )}
      {designPhase === 'stopped' && (
        <div className="design-viewer__phase design-viewer__phase--stopped">
          <span>已停止（部分完成）</span>
        </div>
      )}
      {/* Fallback: show old streaming indicator when designPhase not provided */}
      {!designPhase && isStreaming && (
        <div className="design-viewer__streaming">
          <div className="design-viewer__streaming-dot" />
          <span>{action === 'modify' ? '正在修改设计...' : '正在生成设计...'}</span>
        </div>
      )}

      {/* Canvas */}
      <div className="design-viewer__canvas-wrapper">
        {currentPage.type === 'html' ? (
          <HtmlPageRenderer
            html={currentPage.html || ''}
            zoom={zoom}
            isComplete={!isStreaming}
          />
        ) : (
          <svg
            className="design-viewer__canvas"
            width={currentPage.width * zoom}
            height={currentPage.height * zoom}
            viewBox={`0 0 ${currentPage.width} ${currentPage.height}`}
          >
            <rect
              x="0"
              y="0"
              width={currentPage.width}
              height={currentPage.height}
              fill="#FFFFFF"
              className="design-viewer__background"
            />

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
        )}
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
              className={`design-viewer__page-tab design-viewer__page-tab--${
                page.type || 'svg'
              } ${index === currentPageIndex ? 'design-viewer__page-tab--active' : ''}`}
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
      {currentPage.type !== 'html' && (
        <div className="design-viewer__stats">
          <span>
            {pageElements.length} elements | {currentPage.width}x{currentPage.height}
          </span>
        </div>
      )}
    </div>
  );
}

export default DesignStreamViewer;
