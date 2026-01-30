import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  ChevronRight,
  ChevronDown,
  ChevronsUpDown,
  ChevronsDownUp,
} from "lucide-react";
import ReactMarkdown from "react-markdown";
import { cn } from "@/lib/utils";
import { Avatar } from "../Avatar";
import {
  ClarificationQuestions,
  type ClarificationQuestion,
} from "../ClarificationQuestions";
import "./RequirementsLayout.css";

// Types
export interface Message {
  id: string;
  type: "user" | "assistant";
  content: string;
}

export interface Requirement {
  id: string;
  content: string;
  type: "需求" | "交付标准";
  deliveryStandards?: string[];
  isStreaming?: boolean; // Whether this requirement is currently being streamed
  rawJson?: string;
}

export interface RequirementsLayoutProps {
  messages: Message[];
  requirements: Requirement[];
  streamingRequirementIndex?: number | null; // Index of requirement currently being streamed
  className?: string;
  externalMessagesRef?: React.RefObject<HTMLDivElement | null>;
  /** 澄清问题列表，显示在最后一条 assistant 消息后 */
  clarificationQuestions?: ClarificationQuestion[];
  /** 问卷提交回调 */
  onClarificationSubmit?: (answers: string) => void;
  /** 是否正在发送消息 */
  isSending?: boolean;
}

/**
 * RequirementsLayout - 需求展示页面布局组件
 * 左侧为聊天区域，右侧为需求列表（可展开查看交付标准）
 */
export function RequirementsLayout({
  messages,
  requirements,
  streamingRequirementIndex,
  className,
  externalMessagesRef: propsExternalMessagesRef,
  clarificationQuestions = [],
  onClarificationSubmit,
  isSending = false,
}: RequirementsLayoutProps) {
  const externalMessagesRef = useMemo(
    () => propsExternalMessagesRef,
    [propsExternalMessagesRef]
  );

  const [expandedRequirements, setExpandedRequirements] = useState<Set<string>>(
    new Set()
  );
  const [messagesAtBottom, setMessagesAtBottom] = useState(true);
  const [messagesAtTop, setMessagesAtTop] = useState(true);
  const [requirementsAtBottom, setRequirementsAtBottom] = useState(true);
  const [requirementsAtTop, setRequirementsAtTop] = useState(true);

  // 新增：跟踪面板是否应该保持展开状态
  const [shouldKeepPanelExpanded, setShouldKeepPanelExpanded] = useState(false);
  // 新增：延迟收起的定时器
  const shrinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // const messagesRef = useRef<HTMLDivElement>(null);
  const requirementsRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const internalMessagesRef = useRef<HTMLDivElement>(null);

  // 检查是否有需求
  const hasRequirements = useMemo(
    () => requirements.length > 0,
    [requirements]
  );

  // 检查是否有展开的需求
  const hasExpanded = useMemo(
    () => expandedRequirements.size > 0,
    [expandedRequirements]
  );

  // 检查是否有正在流式传输的需求
  // const hasStreamingRequirements = useMemo(
  //   () => requirements.some((req) => req.isStreaming === true),
  //   [requirements]
  // );

  // 同步 ref 到外部
  useEffect(() => {
    if (externalMessagesRef && internalMessagesRef.current) {
      externalMessagesRef.current = internalMessagesRef.current;
    }
  }, [externalMessagesRef, internalMessagesRef.current]);

  // 只在组件卸载时清理
  useEffect(() => {
    return () => {
      if (externalMessagesRef) {
        externalMessagesRef.current = null;
      }
    };
  }, [externalMessagesRef]);

  // 监听需求状态变化，控制面板展开/收起
  useEffect(() => {
    if (!hasRequirements) {
      // 没有需求时，立即取消保持展开状态
      setShouldKeepPanelExpanded(false);
      return;
    }

    // 如果有需求（无论是否展开），保持面板展开
    setShouldKeepPanelExpanded(true);

    // 检查是否所有需求都已完成且没有展开的需求
    const allCompleted = requirements.every((req) => !req.isStreaming);
    const noExpanded = expandedRequirements.size === 0;

    if (allCompleted && noExpanded) {
      // 清除之前的定时器
      if (shrinkTimerRef.current) {
        clearTimeout(shrinkTimerRef.current);
      }

      // 延迟500ms后收起面板
      shrinkTimerRef.current = setTimeout(() => {
        setShouldKeepPanelExpanded(false);
      }, 500);
    }

    // 清理定时器
    return () => {
      if (shrinkTimerRef.current) {
        clearTimeout(shrinkTimerRef.current);
      }
    };
  }, [requirements, expandedRequirements, hasRequirements]);

  // 清理定时器
  useEffect(() => {
    return () => {
      if (shrinkTimerRef.current) {
        clearTimeout(shrinkTimerRef.current);
      }
    };
  }, []);

  // Auto-expand panel when any requirement is expanded
  // const isExpanded = expandedRequirements.size > 0;

  // 计算CSS类名
  const layoutClassNames = cn(
    "requirements-layout",
    // 有需求时保持面板展开
    shouldKeepPanelExpanded && "requirements-layout--has-requirements",
    // 有展开的需求时（可选）
    hasExpanded && "requirements-layout--has-expanded",
    // 没有需求时只显示聊天
    !hasRequirements && "requirements-layout--chat-only",
    className
  );

  const checkScrollPosition = useCallback(
    (
      element: HTMLElement | null,
      setAtBottom: (value: boolean) => void,
      setAtTop: (value: boolean) => void
    ) => {
      if (!element) return;
      const { scrollTop, scrollHeight, clientHeight } = element;
      const isAtBottom = scrollHeight - scrollTop - clientHeight < 10;
      const isAtTop = scrollTop < 10;
      setAtBottom(isAtBottom);
      setAtTop(isAtTop);
    },
    []
  );

  useEffect(() => {
    const messagesEl = internalMessagesRef.current;
    const requirementsEl = requirementsRef.current;

    const handleMessagesScroll = () =>
      checkScrollPosition(messagesEl, setMessagesAtBottom, setMessagesAtTop);
    const handleRequirementsScroll = () =>
      checkScrollPosition(
        requirementsEl,
        setRequirementsAtBottom,
        setRequirementsAtTop
      );

    handleMessagesScroll();
    handleRequirementsScroll();

    messagesEl?.addEventListener("scroll", handleMessagesScroll);
    requirementsEl?.addEventListener("scroll", handleRequirementsScroll);

    return () => {
      messagesEl?.removeEventListener("scroll", handleMessagesScroll);
      requirementsEl?.removeEventListener("scroll", handleRequirementsScroll);
    };
  }, [checkScrollPosition, messages, requirements]);

  // 流式传输时的展开逻辑
  useEffect(() => {
    if (requirements.length === 0) {
      setExpandedRequirements(new Set<string>());
      return;
    }

    // 查找当前正在流式传输的需求
    let streamingIndex = -1;

    if (
      streamingRequirementIndex !== null &&
      streamingRequirementIndex !== undefined
    ) {
      streamingIndex = streamingRequirementIndex;
    } else {
      // 查找第一个还在流式传输的需求
      streamingIndex = requirements.findIndex(
        (req) => req.isStreaming === true
      );
    }

    if (streamingIndex >= 0 && streamingIndex < requirements.length) {
      const streamingReq = requirements[streamingIndex];

      // 只展开当前流式需求
      setExpandedRequirements((_prev) => {
        const newSet = new Set<string>();

        // 如果有交付标准，就展开
        if (
          streamingReq.deliveryStandards &&
          streamingReq.deliveryStandards.length > 0
        ) {
          newSet.add(streamingReq.id);
        }

        return newSet;
      });
    } else {
      // 检查是否所有需求都已完成
      const allCompleted = requirements.every((req) => !req.isStreaming);

      if (allCompleted) {
        // 所有需求完成后，延迟500ms收起所有展开的需求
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

  // 滚动到底部
  const scrollToBottom = () => {
    if (internalMessagesRef.current) {
      const container = internalMessagesRef.current;
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    }
  };

  const scrollToBottomRight = () => {
    if (requirementsRef.current) {
      const container = requirementsRef.current;
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    }
  };

  // 监听消息列表变化，DOM更新完成后自动滚动
  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  useEffect(() => {
    if (requirements.length > 0) {
      scrollToBottomRight();
    }
  }, [requirements]);

  // Get all expandable requirement IDs
  const expandableIds = useMemo(
    () =>
      requirements
        .filter(
          (req) => req.deliveryStandards && req.deliveryStandards.length > 0
        )
        .map((req) => req.id),
    [requirements]
  );

  const allExpanded =
    expandableIds.length > 0 &&
    expandableIds.every((id) => expandedRequirements.has(id));

  return (
    <div ref={containerRef} className={layoutClassNames}>
      {/* Chat Section */}
      <div className="requirements-layout__chat">
        <h2 className="requirements-layout__chat-title">Chat</h2>

        <div
          ref={internalMessagesRef}
          className={cn(
            "requirements-layout__messages",
            !messagesAtBottom &&
              "requirements-layout__messages--has-more-below",
            !messagesAtTop && "requirements-layout__messages--has-more-above"
          )}
        >
          {messages.map((message, index) => {
            const isLastAssistantMessage =
              message.type === "assistant" &&
              index === messages.length - 1;
            const showClarificationQuestions =
              isLastAssistantMessage &&
              clarificationQuestions.length > 0 &&
              !isSending;

            return (
              <div
                key={message.id}
                className={cn(
                  "requirements-layout__message-wrapper",
                  message.type === "user"
                    ? "requirements-layout__message-wrapper--user"
                    : "requirements-layout__message-wrapper--assistant"
                )}
              >
                {message.type === "assistant" && (
                  <Avatar
                    fallback="AI"
                    className="requirements-layout__message-avatar"
                  />
                )}
                <div className="requirements-layout__message-content">
                  <div
                    className={cn(
                      "requirements-layout__message",
                      message.type === "user"
                        ? "requirements-layout__message--user"
                        : "requirements-layout__message--assistant"
                    )}
                  >
                    <ReactMarkdown>{message.content}</ReactMarkdown>
                  </div>
                  {/* 澄清问题组件 - 作为消息气泡的附加内容 */}
                  {showClarificationQuestions && onClarificationSubmit && (
                    <div className="requirements-layout__clarification">
                      <ClarificationQuestions
                        questions={clarificationQuestions}
                        onSubmit={onClarificationSubmit}
                        disabled={isSending}
                      />
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Divider */}
      {hasRequirements && <div className="requirements-layout__divider" />}

      {/* Requirements Panel */}
      {hasRequirements && (
        <div className="requirements-layout__panel">
          <div className="requirements-layout__panel-header">
            <h2 className="requirements-layout__panel-title">Your Demands</h2>
            {expandableIds.length > 0 && (
              <div className="requirements-layout__toggle-buttons">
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
            ref={requirementsRef}
            className={cn(
              "requirements-layout__requirements",
              !requirementsAtBottom &&
                "requirements-layout__requirements--has-more-below",
              !requirementsAtTop &&
                "requirements-layout__requirements--has-more-above"
            )}
          >
            {requirements.map((req, index) => {
              return (
                <div
                  key={req.id}
                  className="requirements-layout__requirement"
                  style={{ animationDelay: `${index * 0.1}s` }}
                >
                  <div
                    className="requirements-layout__requirement-header"
                    onClick={() =>
                      req.deliveryStandards && toggleRequirement(req.id)
                    }
                  >
                    <span className="requirements-layout__requirement-icon">
                      ◎
                    </span>
                    <span className="requirements-layout__requirement-content">
                      {req.content || "处理中..."}（{req.type}）
                    </span>
                    {req.deliveryStandards &&
                      req.deliveryStandards.length > 0 && (
                        <span className="requirements-layout__requirement-toggle">
                          {expandedRequirements.has(req.id) ? (
                            <ChevronDown size={16} />
                          ) : (
                            <ChevronRight size={16} />
                          )}
                        </span>
                      )}
                  </div>

                  {/* Delivery Standards */}
                  {expandedRequirements.has(req.id) &&
                    req.deliveryStandards && (
                      <div className="requirements-layout__delivery-standards">
                        {req.deliveryStandards.map((standard, idx) => (
                          <div
                            key={idx}
                            className="requirements-layout__delivery-standard"
                          >
                            <span className="requirements-layout__standard-bullet">
                              •
                            </span>
                            {standard}
                          </div>
                        ))}
                      </div>
                    )}

                  {/* Separator line */}
                  {index < requirements.length - 1 && (
                    <div className="requirements-layout__requirement-separator" />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default RequirementsLayout;
