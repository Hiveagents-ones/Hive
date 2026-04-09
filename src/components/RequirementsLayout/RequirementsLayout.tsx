import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  ChevronRight,
  ChevronDown,
  Send,
  Loader2,
  Plus,
  MessageSquarePlus,
  FileText,
  Lightbulb,
  ChevronsUpDown,
  ChevronsDownUp
} from "lucide-react";
import type { Deliverable, AnalysisPhase } from "@/api/conversation";
import ReactMarkdown from "react-markdown";
import { Upload, message as antMessage } from "antd";
import { DownCircleOutlined } from "@ant-design/icons";
import { cn } from "@/lib/utils";
import { Avatar } from "../Avatar";
import { DesignStreamViewer } from "../DesignStreamViewer/DesignStreamViewer";
import { MagicCard } from "../MagicCard/MagicCard";
import { RainbowButton } from "../RainbowButton/RainbowButton";
import type { UploadFile, UploadProps } from "antd";
import { MAX_FILE_SIZE } from "@/api/file";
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
  type: "需求" | "交付标准" | "约束" | "偏好";
  deliveryStandards?: string[];
  isStreaming?: boolean; 
  rawJson?: string;
  isImplicit?: boolean; 
  reason?: string; // 隐式需求的推断原因
}

export interface RequirementsLayoutProps {
  messages: Message[];
  requirements: Requirement[];
  deliverables?: Deliverable[];
  streamingRequirementIndex?: number | null; // Index of requirement currently being streamed
  className?: string;
  externalMessagesRef?: React.RefObject<HTMLDivElement | null>;

  // V2 Props - 原型预览和内嵌输入框
  showPrototypePreview?: boolean; // 是否显示原型预览
  designSessionId?: string | null; // 设计会话 ID
  isDesignGenerating?: boolean; // 是否正在生成设计
  designEpgzUrl?: string | null; // EPGZ 下载链接
  designViewerKey?: number; // 强制重新渲染 DesignStreamViewer 的 key
  designAction?: "create" | "modify"; // 当前设计操作类型
  inputValue?: string; // 输入框值
  onInputChange?: (value: string) => void; // 输入框变化
  onSendMessage?: () => void; // 发送消息
  isSending?: boolean; // 发送中状态
  analysisPhase?: AnalysisPhase | null; // 当前分析阶段
  fileList?: UploadFile[]; // 上传文件列表
  onFileChange?: UploadProps["onChange"]; // 文件变化回调
  onNewConversation?: () => void; // 新建对话回调
  isUploading?: boolean; // 是否正在上传文件
  showBackToBottom?: boolean; // 是否显示返回底部按钮
  onBackToBottom?: () => void; // 返回底部点击回调
  selectedElementIds?: Set<string>; // 选中的设计元素 ID
  onElementClick?: (element: import("@/api/design").DesignElement) => void; // 元素点击回调
  designPhase?: import("@/api/design").DesignPhase; // 设计生成阶段
  onDesignBackground?: () => void; // 后台生成回调
  onDesignStop?: () => void; // 停止生成回调
}

/**
 * RequirementsLayout - 需求展示页面布局组件
 *
 * V2 布局:
 * - 左侧：原型预览（上，约70%）+ 对话面板（下，约30%，可收起）
 * - 右侧：需求面板（保持不变）
 * - 移除 Drawer，原型预览直接嵌入左侧
 */
export function RequirementsLayout({
  messages,
  requirements,
  deliverables = [],
  streamingRequirementIndex,
  className,
  externalMessagesRef: propsExternalMessagesRef,
  // V2 Props
  showPrototypePreview = false,
  designSessionId,
  isDesignGenerating,
  designEpgzUrl,
  designViewerKey,
  designAction,
  inputValue,
  onInputChange,
  onSendMessage,
  isSending,
  analysisPhase,
  fileList,
  onFileChange,
  onNewConversation,
  isUploading,
  showBackToBottom = false,
  onBackToBottom,
  selectedElementIds,
  onElementClick,
  designPhase,
  onDesignBackground,
  onDesignStop,
}: RequirementsLayoutProps) {
  const externalMessagesRef = useMemo(
    () => propsExternalMessagesRef,
    [propsExternalMessagesRef],
  );

  // V2: 对话面板收起状态
  const [isChatCollapsed, setIsChatCollapsed] = useState(false);
  // V2: 未读消息计数（收起时累计）
  const [unreadCount, setUnreadCount] = useState(0);
  const prevMessagesLengthRef = useRef(messages.length);

  const [expandedRequirements, setExpandedRequirements] = useState<Set<string>>(
    new Set(),
  );
  const [expandedDeliverables, setExpandedDeliverables] = useState<Set<number>>(
    new Set(),
  );
  const [messagesAtBottom, setMessagesAtBottom] = useState(true);
  const [messagesAtTop, setMessagesAtTop] = useState(true);
  const [requirementsAtBottom, setRequirementsAtBottom] = useState(true);
  const [requirementsAtTop, setRequirementsAtTop] = useState(true);

  const [shouldKeepPanelExpanded, setShouldKeepPanelExpanded] = useState(false);
  const shrinkTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // const messagesRef = useRef<HTMLDivElement>(null);
  const requirementsRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const internalMessagesRef = useRef<HTMLDivElement>(null);

  // 检查是否有需求
  const hasRequirements = useMemo(
    () => requirements.length > 0,
    [requirements],
  );

  // 检查是否有展开的需求
  const hasExpanded = useMemo(
    () => expandedRequirements.size > 0,
    [expandedRequirements],
  );

  // 统计明确提及/猜您想要的数量
  const explicitCount = useMemo(
    () => requirements.filter((req) => !req.isImplicit).length,
    [requirements],
  );
  const implicitCount = useMemo(
    () => requirements.filter((req) => req.isImplicit).length,
    [requirements],
  );

  // V2: 追踪未读消息（对话收起时）
  useEffect(() => {
    if (isChatCollapsed && messages.length > prevMessagesLengthRef.current) {
      // 收起状态下有新消息，增加未读计数
      setUnreadCount(
        (prev) => prev + (messages.length - prevMessagesLengthRef.current),
      );
    }
    prevMessagesLengthRef.current = messages.length;
  }, [messages.length, isChatCollapsed]);

  // V2: 展开对话时清空未读
  useEffect(() => {
    if (!isChatCollapsed) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setUnreadCount(0);
    }
  }, [isChatCollapsed]);

  // V2: 后台生成 / 停止时自动展开对话面板（用户不再盯着预览，方便继续对话）
  useEffect(() => {
    if (designPhase === "background" || designPhase === "stopped") {
      setIsChatCollapsed(false);
    }
  }, [designPhase]);

  // V2: 处理输入框键盘事件
  const handleInputKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        onSendMessage?.();
      }
    },
    [onSendMessage],
  );

  // 同步 ref 到外部
  useEffect(() => {
    if (externalMessagesRef && internalMessagesRef.current) {
      externalMessagesRef.current = internalMessagesRef.current;
    }
  }, [externalMessagesRef, internalMessagesRef]);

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
      // eslint-disable-next-line react-hooks/set-state-in-effect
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

  // V2: 判断是否使用新布局
  const useV2Layout = showPrototypePreview || isDesignGenerating;

  // 计算CSS类名
  const layoutClassNames = cn(
    useV2Layout ? "requirements-layout-v2" : "requirements-layout",
    // V1: 有需求时保持面板展开
    !useV2Layout &&
      shouldKeepPanelExpanded &&
      "requirements-layout--has-requirements",
    // V1: 有展开的需求时（可选）
    !useV2Layout && hasExpanded && "requirements-layout--has-expanded",
    // V1: 没有需求时只显示聊天
    !useV2Layout && !hasRequirements && "requirements-layout--chat-only",
    className,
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
    const messagesEl = internalMessagesRef.current;
    const requirementsEl = requirementsRef.current;

    const handleMessagesScroll = () =>
      checkScrollPosition(messagesEl, setMessagesAtBottom, setMessagesAtTop);
    const handleRequirementsScroll = () =>
      checkScrollPosition(
        requirementsEl,
        setRequirementsAtBottom,
        setRequirementsAtTop,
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
      // eslint-disable-next-line react-hooks/set-state-in-effect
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
        (req) => req.isStreaming === true,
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

  const toggleDeliverable = (index: number) => {
    const newExpanded = new Set(expandedDeliverables);
    if (newExpanded.has(index)) {
      newExpanded.delete(index);
    } else {
      newExpanded.add(index);
    }
    setExpandedDeliverables(newExpanded);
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
  }, [messages, analysisPhase]);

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
          (req) => req.deliveryStandards && req.deliveryStandards.length > 0,
        )
        .map((req) => req.id),
    [requirements],
  );

  const allExpanded =
    expandableIds.length > 0 &&
    expandableIds.every((id) => expandedRequirements.has(id));

  // 分析阶段文字映射
  const phaseMessages: Record<AnalysisPhase, string> = {
    preparing: "正在准备上下文...",
    thinking: "正在分析需求...",
    streaming: "正在生成回复...",
    inspecting_design: "正在查看设计概览...",
    inspecting_page: "正在查看页面元素...",
    inspecting_element: "正在查看元素详情...",
    extracting: "正在提取需求列表...",
    deciding: "正在做功能决策...",
  };

  // 判断是否应该显示 typing indicator
  // 当 analysisPhase 存在且正在发送时显示（覆盖所有阶段，避免 phase 切换时气泡闪烁消失）
  const shouldShowTyping = !!analysisPhase && isSending;

  // ================== 需求面板 ==================
  const renderRequirementsPanel = () => {
    return (
      <div className="requirements-layout-v2__panel--new-style requirements-layout__panel--new-style">
        {/* 面板头部 */}
        <div className="requirements-layout-v2__panel-header--new-style requirements-layout__panel-header--new-style">
          <h2 className="requirements-layout-v2__panel-title--new-style requirements-layout__panel-title--new-style">
            你的需求
          </h2>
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

        {/* 标签栏：明确提及 / 猜您想要 */}
        <div className="requirements-layout-v2__tabs-bar--new-style requirements-layout__tabs-bar--new-style">
          <div
            className={cn(
              "requirements-layout-v2__tab--new-style requirements-layout__tab--new-style",
              "requirements-layout-v2__tab--explicit requirements-layout__tab--explicit",
            )}
          >
            <span className="requirements-layout-v2__tab-dot--explicit requirements-layout__tab-dot--explicit">
              ●
            </span>
            明确提及 {explicitCount}
          </div>
          <div
            className={cn(
              "requirements-layout-v2__tab--new-style requirements-layout__tab--new-style",
              "requirements-layout-v2__tab--implicit requirements-layout__tab--implicit",
            )}
          >
            <span className="requirements-layout-v2__tab-dot--implicit requirements-layout__tab-dot--implicit">
              ▲
            </span>
            猜您想要 {implicitCount}
          </div>
        </div>
        <div
          style={{
            background: "var(--color-brand-primary-lighter)",
            height: "2px",
            width:'90%',
            marginLeft:'20px'
          }}
        ></div>

        {/* 需求列表 */}
        <div
          ref={requirementsRef}
          className={cn(
            "requirements-layout-v2__requirements--new-style requirements-layout__requirements--new-style",
            !requirementsAtBottom &&
              "requirements-layout__requirements--has-more-below",
            !requirementsAtTop &&
              "requirements-layout__requirements--has-more-above",
          )}
        >
          {requirements.map((req) => (
            <div
              key={req.id}
              className={cn(
                "requirements-layout-v2__req-card--new-style requirements-layout__req-card--new-style",
                req.isImplicit
                  ? "requirements-layout-v2__req-card--implicit requirements-layout__req-card--implicit"
                  : "",
              )}
            >
              {/* 需求头部 */}
              <div
                className="requirements-layout-v2__req-header--new-style requirements-layout__req-header--new-style"
                onClick={() =>
                  req.deliveryStandards && toggleRequirement(req.id)
                }
              >
                <span
                  className={cn(
                    "requirements-layout-v2__req-icon--new-style requirements-layout__req-icon--new-style",
                    req.isImplicit
                      ? "requirements-layout-v2__req-icon--implicit requirements-layout__req-icon--implicit"
                      : "requirements-layout-v2__req-icon--explicit requirements-layout__req-icon--explicit",
                  )}
                >
                  {req.isImplicit ? "▲" : "●"}
                </span>
                <span className="requirements-layout-v2__req-text--new-style requirements-layout__req-text--new-style">
                  {req.content || "处理中..."}
                </span>
                <span
                  className={cn(
                    "requirements-layout-v2__req-tag--new-style requirements-layout__req-tag--new-style",
                    req.isImplicit
                      ? "requirements-layout-v2__req-tag--implicit requirements-layout__req-tag--implicit"
                      : "requirements-layout-v2__req-tag--explicit requirements-layout__req-tag--explicit",
                  )}
                >
                  {req.isImplicit ? "推测" : "明确"}
                </span>
                {req.deliveryStandards && req.deliveryStandards.length > 0 && (
                  <span className="requirements-layout-v2__req-toggle--new-style requirements-layout__req-toggle--new-style">
                    {expandedRequirements.has(req.id) ? (
                      <ChevronDown size={16} />
                    ) : (
                      <ChevronRight size={16} />
                    )}
                  </span>
                )}
              </div>

              {/* 展开内容：交付标准 + 推断原因 */}
              {expandedRequirements.has(req.id) && (
                <div className="requirements-layout-v2__req-expand--new-style requirements-layout__req-expand--new-style">
                  {/* 交付标准列表 */}
                  {req.deliveryStandards &&
                    req.deliveryStandards.length > 0 && (
                      <div className="requirements-layout-v2__req-standards--new-style requirements-layout__req-standards--new-style">
                        {req.deliveryStandards.map((standard, idx) => (
                          <div
                            key={idx}
                            className="requirements-layout-v2__req-standard-item--new-style requirements-layout__req-standard-item--new-style"
                          >
                             <span className="requirements-layout__standard-bullet">
                              •
                            </span>
                            {standard}
                          </div>
                        ))}
                      </div>
                    )}

                  {/* 隐式需求的推断原因 */}

                  {req.isImplicit && req.reason && (
                    <div className="requirements-layout-v2__req-reason--new-style requirements-layout__req-reason--new-style">
                      <Lightbulb
                        size={16}
                        className="requirements-layout-v2__req-reason-icon--new-style requirements-layout__req-reason-icon--new-style"
                      />
                      <span className="requirements-layout-v2__req-reason-text--new-style requirements-layout__req-reason-text--new-style">
                        想要原因：{req.reason}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* 预计交付物 */}
        {deliverables.length > 0 && (
          <div className="requirements-layout-v2__deliverables-section--new-style">
            <div className="requirements-layout-v2__deliverables-title--new-style">
              预计交付物 · {deliverables.length}个文件
            </div>
            <div className="requirements-layout-v2__deliverables-list--new-style">
              {deliverables.map((item, index) => (
                <div
                  key={index}
                  className="requirements-layout-v2__deliverable-card--final"
                >
                  {/* 标题行：图标 + 文字 + 箭头（一行显示） */}
                  <div
                    className="requirements-layout-v2__deliverable-header--final"
                    onClick={() => toggleDeliverable(index)}
                  >
                    <FileText
                      size={16}
                      className="requirements-layout-v2__deliverable-icon--final"
                    />
                    <span className="requirements-layout-v2__deliverable-text--final">
                      {item.name}
                    </span>
                    <span className="requirements-layout-v2__deliverable-toggle--final">
                      {expandedDeliverables.has(index) ? (
                        <ChevronDown size={16} />
                      ) : (
                        <ChevronRight size={16} />
                      )}
                    </span>
                  </div>

                  {/* 展开内容：format + description */}
                  {expandedDeliverables.has(index) && (
                    <div className="requirements-layout-v2__deliverable-expand--final">
                      <span className="requirements-layout-v2__deliverable-format--final">
                        {item.format}
                      </span>
                      <span className="requirements-layout-v2__deliverable-desc--final">
                        {item.description}
                      </span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  // V2 布局：包含原型预览和可收起的对话面板
  if (useV2Layout) {
    return (
      <div ref={containerRef} className={layoutClassNames}>
        {/* 左侧主区域 */}
        <div className="requirements-layout-v2__left">
          {/* 原型预览区域 - 占满左侧全高 */}
          <div className="requirements-layout-v2__preview">
            <div className="requirements-layout-v2__preview-header">
              <h3 className="requirements-layout-v2__preview-title">
                设计预览
              </h3>
              <div className="requirements-layout-v2__preview-actions">
                {designEpgzUrl && (
                  <a
                    href={designEpgzUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="requirements-layout-v2__download-link"
                  >
                    下载 EPGZ
                  </a>
                )}
              </div>
            </div>
            <div className="requirements-layout-v2__preview-content">
              {isDesignGenerating && !designSessionId ? (
                <div className="requirements-layout-v2__preview-loading">
                  <Loader2 size={48} className="animate-spin" />
                  <span>正在生成设计...</span>
                </div>
              ) : designSessionId ? (
                <DesignStreamViewer
                  key={designViewerKey}
                  sessionId={designSessionId}
                  showControls={true}
                  showPageNav={true}
                  selectedElementIds={selectedElementIds}
                  onElementClick={onElementClick}
                  action={designAction}
                  designPhase={designPhase}
                  onBackground={onDesignBackground}
                  onStop={onDesignStop}
                />
              ) : (
                <div className="requirements-layout-v2__preview-empty">
                  等待设计生成...
                </div>
              )}
            </div>
          </div>

          {/* 悬浮对话面板 - 右下角叠加在预览上方 */}
          {/* FAB 按钮（收起态） */}
          <button
            className={cn(
              "requirements-layout-v2__chat-fab",
              !isChatCollapsed && "requirements-layout-v2__chat-fab--hidden",
            )}
            onClick={() => setIsChatCollapsed(false)}
            title="展开对话"
          >
            <MessageSquarePlus size={20} />
            {unreadCount > 0 && (
              <span className="requirements-layout-v2__fab-badge">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>
          {/* 悬浮面板（展开态） — 后台生成/停止时自动放大 */}
          <div
            className={cn(
              "requirements-layout-v2__chat requirements-layout-v2__chat--floating",
              isChatCollapsed && "requirements-layout-v2__chat--collapsed",
              (designPhase === "background" || designPhase === "stopped") &&
                "requirements-layout-v2__chat--expanded",
            )}
          >
            {/* 标题栏 - 点击收起 */}
            <div
              className="requirements-layout-v2__chat-header"
              onClick={() => setIsChatCollapsed(true)}
            >
              <div className="requirements-layout-v2__chat-header-left">
                <h3 className="requirements-layout-v2__chat-title">对话</h3>
              </div>
              <ChevronDown
                size={20}
                className="requirements-layout-v2__collapse-icon"
              />
            </div>

            {/* 对话内容区域 */}
            {!isChatCollapsed && (
              <div className="requirements-layout-v2__chat-body">
                {/* 消息列表 */}
                <div
                  ref={internalMessagesRef}
                  className="requirements-layout-v2__messages"
                >
                  {messages.map((message) => {
                    // 空的 assistant 消息 + typing 状态：渲染 typing indicator 替代空气泡
                    const isEmptyAssistant =
                      message.type === "assistant" && !message.content;
                    if (isEmptyAssistant && shouldShowTyping) {
                      return (
                        <div
                          key={message.id}
                          className="requirements-layout__typing-wrapper"
                        >
                          <Avatar
                            fallback="AI"
                            className="requirements-layout-v2__message-avatar"
                          />
                          <div className="requirements-layout__typing-indicator">
                            <div className="requirements-layout__typing-dots">
                              <span className="requirements-layout__typing-dot" />
                              <span className="requirements-layout__typing-dot" />
                              <span className="requirements-layout__typing-dot" />
                            </div>
                            <span className="requirements-layout__typing-label">
                              {analysisPhase
                                ? phaseMessages[analysisPhase]
                                : ""}
                            </span>
                          </div>
                        </div>
                      );
                    }
                    // 空的 assistant 消息但没有 typing 状态：跳过渲染
                    if (isEmptyAssistant) return null;
                    return (
                      <div
                        key={message.id}
                        className={cn(
                          "requirements-layout-v2__message-wrapper",
                          message.type === "user"
                            ? "requirements-layout-v2__message-wrapper--user"
                            : "requirements-layout-v2__message-wrapper--assistant",
                        )}
                      >
                        {message.type === "assistant" && (
                          <Avatar
                            fallback="AI"
                            className="requirements-layout-v2__message-avatar"
                          />
                        )}
                        <div
                          className={cn(
                            "requirements-layout-v2__message",
                            message.type === "user"
                              ? "requirements-layout-v2__message--user"
                              : "requirements-layout-v2__message--assistant",
                          )}
                        >
                          <ReactMarkdown>{message.content}</ReactMarkdown>
                        </div>
                      </div>
                    );
                  })}
                  {/* 返回底部按钮 - 放在消息列表内部底部 */}
                  {showBackToBottom && (
                    <div className="requirements-layout__back-to-bottom">
                      <button
                        className="requirements-layout__back-to-bottom-btn"
                        onClick={onBackToBottom}
                        title="返回底部"
                      >
                        <DownCircleOutlined />
                      </button>
                    </div>
                  )}
                </div>

                {/* V2 内嵌输入框 - 与 V1 保持一致的设计 */}
                <div className="requirements-layout-v2__input">
                  <MagicCard
                    className="requirements-layout-v2__input-card"
                    gradientSize={200}
                    gradientColor="#37D4CF"
                    gradientOpacity={0.15}
                    gradientFrom="#14C9C9"
                    gradientTo="#5EDFD6"
                  >
                    <div className="requirements-layout-v2__input-content">
                      <textarea
                        className="requirements-layout-v2__input-textarea"
                        value={inputValue || ""}
                        onChange={(e) => onInputChange?.(e.target.value)}
                        onKeyDown={handleInputKeyDown}
                        placeholder="输入消息..."
                        rows={1}
                      />
                      <div className="requirements-layout-v2__input-actions">
                        <Upload
                          accept="image/*,.pdf,.doc,.docx,.txt,.md"
                          beforeUpload={(file) => {
                            if (file.size > MAX_FILE_SIZE) {
                              antMessage.error(
                                `文件过大（${(file.size / 1024 / 1024).toFixed(0)}MB），最大支持 2GB`,
                              );
                              return Upload.LIST_IGNORE;
                            }
                            return false;
                          }}
                          fileList={fileList}
                          onChange={onFileChange}
                          showUploadList={false}
                          multiple
                        >
                          <button
                            className="requirements-layout-v2__action-btn"
                            type="button"
                          >
                            <Plus size={18} />
                          </button>
                        </Upload>
                        {onNewConversation && (
                          <button
                            className="requirements-layout-v2__action-btn"
                            onClick={onNewConversation}
                            title="新建对话"
                            type="button"
                          >
                            <MessageSquarePlus size={18} />
                          </button>
                        )}
                        <RainbowButton
                          className="requirements-layout-v2__submit-btn"
                          onClick={onSendMessage}
                          disabled={
                            isSending || isUploading || !inputValue?.trim()
                          }
                        >
                          {isSending || isUploading ? (
                            <Loader2 size={16} className="animate-spin" />
                          ) : (
                            <>
                              send
                              <Send size={16} />
                            </>
                          )}
                        </RainbowButton>
                      </div>
                    </div>
                  </MagicCard>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* 右侧需求面板（图2样式，背景白色） */}
        {hasRequirements && renderRequirementsPanel()}
      </div>
    );
  }

  // V1 原布局：左侧聊天，右侧需求面板
  return (
    <div ref={containerRef} className={layoutClassNames}>
      {/* Chat Section */}
      <div className="requirements-layout__chat">
        <h2 className="requirements-layout__chat-title">对话</h2>

        <div
          ref={internalMessagesRef}
          className={cn(
            "requirements-layout__messages",
            !messagesAtBottom &&
              "requirements-layout__messages--has-more-below",
            !messagesAtTop && "requirements-layout__messages--has-more-above",
          )}
        >
          {messages.map((message) => {
            const isEmptyAssistant =
              message.type === "assistant" && !message.content;
            if (isEmptyAssistant && shouldShowTyping) {
              return (
                <div
                  key={message.id}
                  className="requirements-layout__typing-wrapper"
                >
                  <Avatar
                    fallback="AI"
                    className="requirements-layout__message-avatar"
                  />
                  <div className="requirements-layout__typing-indicator">
                    <div className="requirements-layout__typing-dots">
                      <span className="requirements-layout__typing-dot" />
                      <span className="requirements-layout__typing-dot" />
                      <span className="requirements-layout__typing-dot" />
                    </div>
                    <span className="requirements-layout__typing-label">
                      {analysisPhase ? phaseMessages[analysisPhase] : ""}
                    </span>
                  </div>
                </div>
              );
            }
            if (isEmptyAssistant) return null;
            return (
              <div
                key={message.id}
                className={cn(
                  "requirements-layout__message-wrapper",
                  message.type === "user"
                    ? "requirements-layout__message-wrapper--user"
                    : "requirements-layout__message-wrapper--assistant",
                )}
              >
                {message.type === "assistant" && (
                  <Avatar
                    fallback="AI"
                    className="requirements-layout__message-avatar"
                  />
                )}
                <div
                  className={cn(
                    "requirements-layout__message",
                    message.type === "user"
                      ? "requirements-layout__message--user"
                      : "requirements-layout__message--assistant",
                  )}
                >
                  <ReactMarkdown>{message.content}</ReactMarkdown>
                </div>
              </div>
            );
          })}
          {showBackToBottom && (
            <div className="requirements-layout-v2__back-to-bottom">
              <button
                className="requirements-layout-v2__back-to-bottom-btn"
                onClick={onBackToBottom}
                title="返回底部"
              >
                <DownCircleOutlined />
              </button>
            </div>
          )}
        </div>

        {/* V1 内嵌输入框 - 需求模式下显示，与欢迎页输入框设计保持一致 */}
        {onSendMessage && (
          <div className="requirements-layout__input">
            <MagicCard
              className="requirements-layout__input-card"
              gradientSize={200}
              gradientColor="#37D4CF"
              gradientOpacity={0.15}
              gradientFrom="#14C9C9"
              gradientTo="#5EDFD6"
            >
              <div className="requirements-layout__input-content">
                <textarea
                  className="requirements-layout__input-textarea"
                  value={inputValue || ""}
                  onChange={(e) => onInputChange?.(e.target.value)}
                  onKeyDown={handleInputKeyDown}
                  placeholder="输入消息..."
                  rows={1}
                />
                <div className="requirements-layout__input-actions">
                  <Upload
                    accept="image/*,.pdf,.doc,.docx,.txt,.md"
                    beforeUpload={(file) => {
                      if (file.size > MAX_FILE_SIZE) {
                        antMessage.error(
                          `文件过大（${(file.size / 1024 / 1024).toFixed(0)}MB），最大支持 2GB`,
                        );
                        return Upload.LIST_IGNORE;
                      }
                      return false;
                    }}
                    fileList={fileList}
                    onChange={onFileChange}
                    showUploadList={false}
                    multiple
                  >
                    <button
                      className="requirements-layout__action-btn"
                      type="button"
                    >
                      <Plus size={18} />
                    </button>
                  </Upload>
                  {onNewConversation && (
                    <button
                      className="requirements-layout__action-btn"
                      onClick={onNewConversation}
                      title="新建对话"
                      type="button"
                    >
                      <MessageSquarePlus size={18} />
                    </button>
                  )}
                  <RainbowButton
                    className="requirements-layout__submit-btn"
                    onClick={onSendMessage}
                    disabled={isSending || isUploading || !inputValue?.trim()}
                  >
                    {isSending || isUploading ? (
                      <Loader2 size={16} className="animate-spin" />
                    ) : (
                      <>
                        send
                        <Send size={16} />
                      </>
                    )}
                  </RainbowButton>
                </div>
              </div>
            </MagicCard>
          </div>
        )}
      </div>

      {/* Divider */}
      {hasRequirements && <div className="requirements-layout__divider" />}

      {/* Requirements Panel */}
      {hasRequirements && (
        <div className="requirements-layout__panel">
          <div className="requirements-layout__panel-header">
            <h2 className="requirements-layout__panel-title">你的需求</h2>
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
                "requirements-layout__requirements--has-more-above",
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
                    <span className={`requirements-layout__requirement-icon${req.isImplicit ? ' requirements-layout__requirement-icon--implicit' : ''}`}>
                      ◎
                    </span>
                    <span className="requirements-layout__requirement-content">
                      {req.content || "处理中..."}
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
                    Array.isArray(req.deliveryStandards) && req.deliveryStandards.length > 0 && (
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

          {/* Deliverables Section */}
          {deliverables.length > 0 && (
            <>
              <div className="requirements-layout__deliverables-divider" />
              <div className="requirements-layout__deliverables-header">
                <h3 className="requirements-layout__deliverables-title">
                  预计交付物
                  <span className="requirements-layout__deliverables-count">
                    {deliverables.length}个文件
                  </span>
                </h3>
              </div>
              <div className="requirements-layout__deliverables">
                {deliverables.map((item, index) => (
                  <div
                    key={index}
                    className="requirements-layout__deliverable"
                    style={{ animationDelay: `${index * 0.1}s` }}
                  >
                    <div
                      className="requirements-layout__deliverable-header"
                      onClick={() => toggleDeliverable(index)}
                    >
                      <span className="requirements-layout__deliverable-icon">
                        <FileText size={14} />
                      </span>
                      <span className="requirements-layout__deliverable-name">
                        {item.name}
                      </span>
                      <span className="requirements-layout__deliverable-toggle">
                        {expandedDeliverables.has(index) ? (
                          <ChevronDown size={14} />
                        ) : (
                          <ChevronRight size={14} />
                        )}
                      </span>
                    </div>

                    {expandedDeliverables.has(index) && (
                      <div className="requirements-layout__deliverable-detail">
                        <span className="requirements-layout__deliverable-format">
                          {item.format}
                        </span>
                        <span className="requirements-layout__deliverable-desc">
                          {item.description}
                        </span>
                      </div>
                    )}

                    {index < deliverables.length - 1 && (
                      <div className="requirements-layout__requirement-separator" />
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default RequirementsLayout;
