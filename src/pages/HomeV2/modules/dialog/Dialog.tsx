import { useState, useRef, useEffect, useCallback, useMemo } from "react";
import ReactMarkdown from "react-markdown";
import { DownCircleOutlined } from "@ant-design/icons";
import { Avatar } from "@/components/Avatar";
import InputBox from "./InputBox";
import type { Message,  } from "../types";
import type {  AnalysisPhase } from "@/api/conversation";
import "./dialog.css";
import {
  ChevronRight,
  ChevronDown,
} from "lucide-react";
export interface DialogProps {
  messages: Message[];
  inputValue?: string;
  onInputChange?: (value: string) => void;
  onSendMessage?: () => void;
  isSending?: boolean;
  analysisPhase?: AnalysisPhase | null;
  fileList?: any[];
  onFileChange?: (info: any) => void;
  isUploading?: boolean;
  showBackToBottom?: boolean;
  onBackToBottom?: () => void;
  externalMessagesRef?: React.RefObject<HTMLDivElement | null>;
  isChatContentCollapsed: boolean;
  onChatCollapseToggle: () => void;
}

export function Dialog({
  messages,
  inputValue,
  onInputChange,
  onSendMessage,
  isSending,
  analysisPhase,
  fileList,
  onFileChange,
  isUploading,
  showBackToBottom = false,
  onBackToBottom,
  externalMessagesRef: propsExternalMessagesRef,  // ✅ 正确：冒号用于重命名
  isChatContentCollapsed,
  onChatCollapseToggle,
}: DialogProps) {
  const externalMessagesRef = useMemo(
    () => propsExternalMessagesRef,
    [propsExternalMessagesRef],
  );
  const internalMessagesRef = useRef<HTMLDivElement>(null);
  const [messagesAtBottom, setMessagesAtBottom] = useState(true);
  const [messagesAtTop, setMessagesAtTop] = useState(true);

  useEffect(() => {
    if (externalMessagesRef && internalMessagesRef.current) {
      externalMessagesRef.current = internalMessagesRef.current;
    }
  }, [externalMessagesRef, internalMessagesRef]);

  useEffect(() => {
    return () => {
      if (externalMessagesRef) {
        externalMessagesRef.current = null;
      }
    };
  }, [externalMessagesRef]);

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
    const handleMessagesScroll = () =>
      checkScrollPosition(messagesEl, setMessagesAtBottom, setMessagesAtTop);

    handleMessagesScroll();
    messagesEl?.addEventListener("scroll", handleMessagesScroll);

    return () => {
      messagesEl?.removeEventListener("scroll", handleMessagesScroll);
    };
  }, [checkScrollPosition, messages]);

  const scrollToBottom = () => {
    if (internalMessagesRef.current) {
      const container = internalMessagesRef.current;
      container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
    }
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, analysisPhase]);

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

  const shouldShowTyping = !!analysisPhase && isSending;

  return (
    <div className="dialog-section">
      <div className="dialog-header">
        <h2>对话区</h2>
        <button
          className="dialog-collapse-btn"
          onClick={onChatCollapseToggle}
          title={isChatContentCollapsed ? "展开对话" : "收起对话"}
        >
          {isChatContentCollapsed ? (
              <ChevronRight
                size={20}
                style={{ color: "var(--color-text-heading)" }}
              />
            ) : (
              <ChevronDown
                size={20}
                style={{ color: "var(--color-text-heading)" }}
              />
            )}
        </button>
      </div>

      {!isChatContentCollapsed && (
        <div className="dialog-content">
          <div
            ref={internalMessagesRef}
            className={`dialog-messages ${!messagesAtBottom ? "dialog-messages--has-more-below" : ""} ${!messagesAtTop ? "dialog-messages--has-more-above" : ""}`}
          >
            {messages.map((message) => {
              const isEmptyAssistant =
                message.type === "assistant" && !message.content;
              if (isEmptyAssistant && shouldShowTyping) {
                return (
                  <div key={message.id} className="dialog-typing-wrapper">
                    <Avatar fallback="AI" className="dialog-message-avatar" />
                    <div className="dialog-typing-indicator">
                      <div className="dialog-typing-dots">
                        <span className="dialog-typing-dot" />
                        <span className="dialog-typing-dot" />
                        <span className="dialog-typing-dot" />
                      </div>
                      <span className="dialog-typing-label">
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
                  className={`dialog-message-wrapper ${
                    message.type === "user"
                      ? "dialog-message-wrapper--user"
                      : "dialog-message-wrapper--assistant"
                  }`}
                >
                  {message.type === "assistant" && (
                    <Avatar fallback="AI" className="dialog-message-avatar" />
                  )}
                  <div
                    className={`dialog-message ${
                      message.type === "user"
                        ? "dialog-message--user"
                        : "dialog-message--assistant"
                    }`}
                  >
                    <ReactMarkdown>{message.content}</ReactMarkdown>
                  </div>
                </div>
              );
            })}
            {showBackToBottom && (
              <div className="dialog-back-to-bottom">
                <button
                  className="dialog-back-to-bottom-btn"
                  onClick={onBackToBottom}
                  title="返回底部"
                >
                  <DownCircleOutlined />
                </button>
              </div>
            )}
          </div>

          {onSendMessage && (
            <div className="dialog-input-compact">
              <InputBox
                inputValue={inputValue}
                onInputChange={onInputChange}
                onSendMessage={onSendMessage}
                isSending={isSending}
                isUploading={isUploading}
                fileList={fileList}
                onFileChange={onFileChange}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}