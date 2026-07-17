import { useState, useRef, useMemo, useCallback, useEffect } from "react";
import {
  ChevronRight,
  ChevronDown,
  Lightbulb,
  ChevronsUpDown,
  ChevronsDownUp,
} from "lucide-react";
import type { Deliverable } from "@/api/conversation";
import "./requirements.css";
import { cn } from "@/lib/utils";
import { cleanRequirementContent } from "@/features/chat/cleanRequirementContent";
export interface Requirement {
  id: string;
  content: string;
  type: "需求" | "交付标准" | "约束" | "偏好";
  deliveryStandards?: string[];
  isStreaming?: boolean;
  rawJson?: string;
  isImplicit?: boolean;
  reason?: string;
}

interface RequirementsPanelProps {
  requirements: Requirement[];
  deliverables?: Deliverable[];
  streamingRequirementIndex?: number | null;
  isChatContentCollapsed: boolean;
  onDragStart?: (e: React.MouseEvent) => void;
  onRequirementsTopDragStart?: (e: React.MouseEvent) => void;
  isDraggingRequirements?: boolean;
  isHoveringRequirementsTop?: boolean;
  onHoverRequirementsTop?: (hovering: boolean) => void;
}

export function RequirementsModule({
  requirements,
  streamingRequirementIndex,
  isChatContentCollapsed,
  // onDragStart,
  onRequirementsTopDragStart,
  isDraggingRequirements = false,
  isHoveringRequirementsTop = false,
  onHoverRequirementsTop,
}: RequirementsPanelProps) {
  const [expandedRequirements, setExpandedRequirements] = useState<Set<string>>(
    new Set(),
  );
  const [requirementsAtBottom, setRequirementsAtBottom] = useState(true);
  const [requirementsAtTop, setRequirementsAtTop] = useState(true);
  const requirementsRef = useRef<HTMLDivElement>(null);
  const [, setShouldKeepPanelExpanded] = useState(false);
  const shrinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasRequirements = useMemo(
    () => requirements.length > 0,
    [requirements],
  );

  const explicitCount = useMemo(
    () => requirements.filter((req) => !req.isImplicit).length,
    [requirements],
  );
  const implicitCount = useMemo(
    () => requirements.filter((req) => req.isImplicit).length,
    [requirements],
  );

  const checkScrollPosition = useCallback(
    (
      element: HTMLElement | null,
      setAtBottom: (value: boolean) => void,
      setAtTop: (value: boolean) => void,
    ) => {
      if (!element) return;
      const { scrollTop, scrollHeight, clientHeight } = element;
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 10;
      const isAtTop = scrollTop < 10;
      setAtBottom(isAtBottom);
      setAtTop(isAtTop);
    },
    [],
  );

  useEffect(() => {
    const requirementsEl = requirementsRef.current;
    const handleRequirementsScroll = () =>
      checkScrollPosition(
        requirementsEl,
        setRequirementsAtBottom,
        setRequirementsAtTop,
      );

    handleRequirementsScroll();
    requirementsEl?.addEventListener("scroll", handleRequirementsScroll);

    return () => {
      requirementsEl?.removeEventListener("scroll", handleRequirementsScroll);
    };
  }, [checkScrollPosition, requirements]);

  useEffect(() => {
    if (!hasRequirements) {
      setShouldKeepPanelExpanded(false);
      return;
    }
    setShouldKeepPanelExpanded(true);
    const allCompleted = requirements.every((req) => !req.isStreaming);
    const noExpanded = expandedRequirements.size === 0;

    if (allCompleted && noExpanded) {
      if (shrinkTimerRef.current) {
        clearTimeout(shrinkTimerRef.current);
      }
      shrinkTimerRef.current = setTimeout(() => {
        setShouldKeepPanelExpanded(false);
      }, 500);
    }

    return () => {
      if (shrinkTimerRef.current) {
        clearTimeout(shrinkTimerRef.current);
      }
    };
  }, [requirements, expandedRequirements, hasRequirements]);

  useEffect(() => {
    if (requirements.length === 0) {
      setExpandedRequirements(new Set<string>());
      return;
    }

    let streamingIndex = -1;

    if (
      streamingRequirementIndex !== null &&
      streamingRequirementIndex !== undefined
    ) {
      streamingIndex = streamingRequirementIndex;
    } else {
      streamingIndex = requirements.findIndex(
        (req) => req.isStreaming === true,
      );
    }

    if (streamingIndex >= 0 && streamingIndex < requirements.length) {
      const streamingReq = requirements[streamingIndex];

      setExpandedRequirements((_prev) => {
        const newSet = new Set<string>();

        if (
          streamingReq.deliveryStandards &&
          streamingReq.deliveryStandards.length > 0
        ) {
          newSet.add(streamingReq.id);
        }

        return newSet;
      });
    } else {
      const allCompleted = requirements.every((req) => !req.isStreaming);

      if (allCompleted) {
        const timer = setTimeout(() => {
          setExpandedRequirements(new Set<string>());
        }, 300);

        return () => clearTimeout(timer);
      }
    }
  }, [requirements, streamingRequirementIndex]);

  const toggleRequirement = (id: string) => {
    const newExpanded = new Set(expandedRequirements);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRequirements(newExpanded);
  };

  const scrollToBottomRight = () => {
    if (requirementsRef.current) {
      const container = requirementsRef.current;
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    }
  };

  useEffect(() => {
    if (requirements.length > 0) {
      scrollToBottomRight();
    }
  }, [requirements]);

  const expandableIds = useMemo(
    () =>
      requirements
        .filter(
          (req) => req.deliveryStandards && req.deliveryStandards.length > 0,
        )
        .map((req) => req.id),
    [requirements],
  );

  const allExpanded =
    expandableIds.length > 0 &&
    expandableIds.every((id) => expandedRequirements.has(id));

  if (!hasRequirements) {
    return null;
  }

  return (
    <div
      ref={requirementsRef}
      className="panel--new-style requirements-layout__panel--new-style"
      style={{
        height: "100%",
        overflow: "hidden",
        display: "flex",
        flexDirection: "column",
        position: "relative",
      }}
    >
      {/* 需求区域顶部拖拽手柄 */}
      {hasRequirements && onRequirementsTopDragStart && (
        <div
          className="requirements-layout__top-drag-handle"
          onMouseDown={onRequirementsTopDragStart}
          onMouseEnter={() => onHoverRequirementsTop?.(true)}
          onMouseLeave={() => onHoverRequirementsTop?.(false)}
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "2px",
            cursor: isChatContentCollapsed ? "ns-resize" : "ns-resize",
            zIndex: 1000,
            backgroundColor: isHoveringRequirementsTop
              ? "var(--color-brand-primary, #37D4CF)"
              : "transparent",
            opacity: isHoveringRequirementsTop ? 0.5 : 0,
            transition: "background-color 0.2s ease, opacity 0.2s ease",
          }}
        />
      )}

      {/* 拖动时的指示线 */}
      {isDraggingRequirements && (
        <div
          style={{
            position: "absolute",
            top: "-2px",
            left: 0,
            right: 0,
            height: "2px",
            backgroundColor: "var(--color-brand-primary, #37D4CF)",
            zIndex: 1001,
            boxShadow: "0 0 8px rgba(55, 212, 207, 0.8)",
          }}
        />
      )}

      <div
        className="requirements-layout__tabs-bar--new-style"
        style={{ alignItems: "center" }}
      >
        <div
          className={cn(
            "requirements-layout__tab--new-style",
            "requirements-layout__tab--explicit",
          )}
        >
          <span className="requirements-layout__tab-dot--explicit">●</span>
          明确提及 {explicitCount}
        </div>
        <div
          className={cn(
            "requirements-layout__tab--new-style",
            "requirements-layout__tab--implicit",
          )}
        >
          <span className="requirements-layout__tab-dot--implicit">▲</span>
          猜您想要 {implicitCount}
        </div>
        {expandableIds.length > 0 && (
          <div
            className="requirements-layout__toggle-buttons"
            style={{ marginLeft: "auto", display: "flex", gap: 4 }}
          >
            <button
              className="requirements-layout__toggle-btn"
              onClick={() =>
                setExpandedRequirements(new Set<string>(expandableIds))
              }
              disabled={allExpanded}
              title="展开全部"
            >
              <ChevronsUpDown size={14} />
            </button>
            <button
              className="requirements-layout__toggle-btn"
              onClick={() => setExpandedRequirements(new Set<string>())}
              disabled={expandedRequirements.size === 0}
              title="收起全部"
            >
              <ChevronsDownUp size={14} />
            </button>
          </div>
        )}
      </div>

      <div
        className={cn(
          "requirements-layout__requirements--new-style",
          !requirementsAtBottom &&
            "requirements-layout__requirements--has-more-below",
          !requirementsAtTop &&
            "requirements-layout__requirements--has-more-above",
        )}
        style={{ flex: 1, overflow: "auto" }}
      >
        {requirements.map((req) => (
          <div
            key={req.id}
            className={cn(
              "requirements-layout__req-card--new-style",
              req.isImplicit ? "requirements-layout__req-card--implicit" : "",
            )}
          >
            <div
              className="requirements-layout__req-header--new-style"
              onClick={() => {
                const expandable =
                  (req.deliveryStandards && req.deliveryStandards.length > 0) ||
                  !!req.reason;
                if (expandable) toggleRequirement(req.id);
              }}
            >
              <span
                className={cn(
                  "requirements-layout__req-icon--new-style",
                  req.isImplicit
                    ? "requirements-layout__req-icon--implicit"
                    : "requirements-layout__req-icon--explicit",
                )}
              >
                {req.isImplicit ? "▲" : "●"}
              </span>
              <span className="requirements-layout__req-text--new-style">
                {cleanRequirementContent(req.content) || "处理中..."}
              </span>
              <span
                className={cn(
                  "requirements-layout__req-tag--new-style",
                  req.isImplicit
                    ? "requirements-layout__req-tag--implicit"
                    : "requirements-layout__req-tag--explicit",
                )}
              >
                {req.isImplicit ? "推测" : "明确"}
              </span>
              {((req.deliveryStandards && req.deliveryStandards.length > 0) ||
                req.reason) && (
                <span className="requirements-layout__req-toggle--new-style">
                  {expandedRequirements.has(req.id) ? (
                    <ChevronDown size={16} />
                  ) : (
                    <ChevronRight size={16} />
                  )}
                </span>
              )}
            </div>
            {expandedRequirements.has(req.id) && (
              <div className="requirements-layout__req-expand--new-style">
                {req.deliveryStandards && req.deliveryStandards.length > 0 && (
                  <div className="requirements-layout__req-standards--new-style">
                    {req.deliveryStandards.map((standard, idx) => (
                      <div
                        key={idx}
                        className="requirements-layout__req-standard-item--new-style"
                      >
                        <span className="requirements-layout__standard-bullet">
                          •
                        </span>
                        {standard}
                      </div>
                    ))}
                  </div>
                )}
                {req.reason && (
                  <div className="requirements-layout__req-reason--new-style">
                    <Lightbulb
                      size={16}
                      className="requirements-layout__req-reason-icon--new-style"
                    />
                    <span className="requirements-layout__req-reason-text--new-style">
                      想要原因：{req.reason}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
