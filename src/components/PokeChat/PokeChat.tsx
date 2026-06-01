import { Button, Input, Avatar, message as antdMessage } from "antd";
import {
  ArrowUpOutlined,
  CloseCircleFilled,
  LoadingOutlined,
} from "@ant-design/icons";
import {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
  useLayoutEffect,
} from "react";
import { Rnd } from "react-rnd";
import type { DraggableData, Position, ResizableDelta } from "react-rnd";
import type { DraggableEventHandler } from "react-draggable";
import styles from "./PokeChat.module.css";
import ProposalCard from "./ProposalCard";
import type {
  messageProps,
  PokeChatProps,
  DialogPositionProps,
  DialogSizeProps,
} from "@/type/poke";

const { TextArea } = Input;

const defaultInitialMessages: messageProps[] = [
  {
    id: 1,
    content: "您好！我是Assistant Agent，有什么可以帮助您的？",
    sender: "assistant",
    avatar: "A",
  },
];

// 对话框默认大小配置
const CHAT_DIALOG_DEFAULT = {
  width: 606,
  height: 388,
  minWidth: 400,
  minHeight: 300,
  maxWidth: 800,
  maxHeight: 600,
};

const RECORD_DIALOG_DEFAULT = {
  width: 606,
  height: 167,
  minWidth: 400,
  minHeight: 120,
  maxWidth: 800,
  maxHeight: 400,
};

const PokeChat: React.FC<PokeChatProps> = ({
  visible = true,
  showChat: externalShowChat = false,
  showRecord: externalShowRecord = false,
  onCloseChat,
  onClose,
  initialMessages = defaultInitialMessages,
  onMessageSend,
  onConfirmClick,
  onConfirmProposal,
  pokePosition = { x: 20, y: 100 },
  draggable = true,
  resizable = true,
  onRecordDialogPositionChange,
  streamingText,
  proposal,
  isWaitingAA = false,
}) => {
  const [inputValue, setInputValue] = useState("");
  const [messages, setMessages] = useState(() => initialMessages);
  const [messageId, setMessageId] = useState(() => initialMessages.length + 1);

  // 对话框显示状态 - 直接使用 props 初始化
  const [showChatDialog, setShowChatDialog] = useState(externalShowChat);
  const [showRecordDialog, setShowRecordDialog] = useState(externalShowRecord);
  const [chatOpacity, setChatOpacity] = useState(externalShowChat ? 1 : 0);
  const [recordOpacity, setRecordOpacity] = useState(
    externalShowRecord ? 1 : 0,
  );
  const [chatVisible, setChatVisible] = useState(externalShowChat);
  const [recordVisible, setRecordVisible] = useState(externalShowRecord);
  const [isResizing, setIsResizing] = useState(false);

  const [prevExternalShowChat, setPrevExternalShowChat] =
    useState(externalShowChat);
  const [prevExternalShowRecord, setPrevExternalShowRecord] =
    useState(externalShowRecord);
  const [prevProposalId, setPrevProposalId] = useState(proposal?.proposalId);
  // "继续修改" 收起当前提案卡(仅前端),用户可继续在输入框与 AA 对话;
  // AA 下次产出新 proposalId 时会重新展示。
  const [dismissedProposalId, setDismissedProposalId] = useState<string | null>(
    null,
  );

  // 对话框位置和尺寸状态
  const [chatPosition, setChatPosition] = useState<DialogPositionProps>({
    x: pokePosition.x,
    y: pokePosition.y,
  });
  const [chatSize, setChatSize] = useState<DialogSizeProps>({
    width: CHAT_DIALOG_DEFAULT.width,
    height: CHAT_DIALOG_DEFAULT.height,
  });
  const [recordPosition, setRecordPosition] = useState<DialogPositionProps>({
    x: pokePosition.x,
    y: pokePosition.y,
  });

  // Refs
  const chatBodyRef = useRef<HTMLDivElement>(null);
  const autoCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasUserMessages = useMemo(() => {
    return messages.some((msg) => msg.sender === "user");
  }, [messages]);

  const recordSize = useMemo(
    () => ({
      width: RECORD_DIALOG_DEFAULT.width,
      height: RECORD_DIALOG_DEFAULT.height,
    }),
    [],
  );

  const userMessages = useMemo(() => {
    return messages.filter((msg) => msg.sender === "user");
  }, [messages]);

  if (externalShowChat !== prevExternalShowChat) {
    setPrevExternalShowChat(externalShowChat);

    if (externalShowChat && !showChatDialog) {
      // 立即更新状态，React 会在当前渲染批处理中处理
      setChatVisible(true);
      // 使用微任务延迟其他状态更新，避免在当前渲染中多次 setState
      Promise.resolve().then(() => {
        updateChatPosition();
        setChatOpacity(1);
        setShowChatDialog(true);
      });
    } else if (!externalShowChat && showChatDialog) {
      setChatOpacity(0);
      Promise.resolve().then(() => {
        setShowChatDialog(false);
        setChatVisible(false);
      });
    }
  }

  // 在渲染期间响应 externalShowRecord 的变化
  if (externalShowRecord !== prevExternalShowRecord) {
    setPrevExternalShowRecord(externalShowRecord);

    if (externalShowRecord && !showRecordDialog) {
      setRecordVisible(true);
      Promise.resolve().then(() => {
        setRecordOpacity(1);
        setShowRecordDialog(true);
      });
    } else if (!externalShowRecord && showRecordDialog) {
      setRecordOpacity(0);
      Promise.resolve().then(() => {
        setShowRecordDialog(false);
        setRecordVisible(false);
      });
    }
  }

  // 在渲染期间响应 proposal 的变化
  if (proposal?.proposalId && proposal?.proposalId !== prevProposalId) {
    setPrevProposalId(proposal.proposalId);

    if (proposal?.explanation) {
      const aiMsg: messageProps = {
        id: messageId,
        content: proposal.explanation,
        sender: "assistant",
        avatar: "A",
      };

      // 使用微任务延迟消息更新
      Promise.resolve().then(() => {
        setMessages((prev) => [...prev, aiMsg]);
        setMessageId((prev) => prev + 1);
      });
    }
  }

  // 所有 useCallback 定义
  const handleChatResizeStart = useCallback(() => {
    setIsResizing(true);
  }, []);

  // 更新聊天对话框位置
  const updateChatPosition = useCallback(() => {
    const { width, height } = chatSize;
    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;

    let targetX = pokePosition.x - width / 2;
    let targetY = pokePosition.y - height / 2;

    targetX = Math.max(20, Math.min(screenWidth - width - 20, targetX));
    targetY = Math.max(20, Math.min(screenHeight - height - 20, targetY));

    setChatPosition({ x: targetX, y: targetY });
  }, [pokePosition, chatSize]);

  // 更新记录对话框位置
  const updateRecordPosition = useCallback(() => {
    const { width, height } = recordSize;
    const screenWidth = window.innerWidth;
    const screenHeight = window.innerHeight;

    let targetX = chatPosition.x;
    let targetY = chatPosition.y + chatSize.height + 10;

    if (targetY + height > screenHeight - 20) {
      targetY = chatPosition.y - height - 10;
    }

    targetX = Math.max(20, Math.min(screenWidth - width - 20, targetX));
    targetY = Math.max(20, Math.min(screenHeight - height - 20, targetY));

    setRecordPosition({ x: targetX, y: targetY });
  }, [chatPosition, chatSize, recordSize]);

  // 关闭记录对话框
  const handleCloseRecord = useCallback(() => {
    setRecordOpacity(0);
    setTimeout(() => {
      setShowRecordDialog(false);
      setRecordVisible(false);

      if (autoCloseTimerRef.current) {
        clearTimeout(autoCloseTimerRef.current);
        autoCloseTimerRef.current = null;
      }

      if (onClose) {
        onClose();
      }
    }, 300);
  }, [onClose]);

  // 开始自动关闭计时器
  const startAutoCloseTimer = useCallback(() => {
    if (autoCloseTimerRef.current) {
      clearTimeout(autoCloseTimerRef.current);
    }

    autoCloseTimerRef.current = setTimeout(() => {
      handleCloseRecord();
    }, 10000);
  }, [handleCloseRecord]);

  // 发送消息
  const sendMessage = useCallback(() => {
    if (!inputValue.trim()) return;

    const newMessage: messageProps = {
      id: messageId,
      content: inputValue,
      sender: "user",
      avatar: "我",
    };

    setMessages((prev) => [...prev, newMessage]);

    if (onMessageSend) {
      onMessageSend(inputValue);
    }

    setInputValue("");
    setMessageId((prev) => prev + 1);
  }, [inputValue, messageId, onMessageSend]);

  const handleConfirmProposal = useCallback(
    (proposalId: string) => {
      onConfirmProposal?.(proposalId);
    },
    [onConfirmProposal],
  );

  // 确认需求按钮点击处理
  const handleConfirm = useCallback(() => {
    console.log("hasUserMessages", hasUserMessages);
    if (!hasUserMessages) {
      antdMessage.warning("请先发送您的需求");
      return;
    }
    if (onConfirmClick) {
      onConfirmClick();
    }
    setTimeout(() => {
      setShowChatDialog(false);
      setChatVisible(false);

      updateRecordPosition();
      setRecordVisible(true);
      setTimeout(() => {
        setRecordOpacity(1);
        setShowRecordDialog(true);
        startAutoCloseTimer();
      }, 10);
    }, 300);
  }, [
    hasUserMessages,
    onConfirmClick,
    updateRecordPosition,
    startAutoCloseTimer,
  ]);

  // 手动点击关闭按钮
  const handleManualClose = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();

      if (autoCloseTimerRef.current) {
        clearTimeout(autoCloseTimerRef.current);
        autoCloseTimerRef.current = null;
      }

      const clickPosition = { x: e.clientX, y: e.clientY };

      setRecordOpacity(0);
      setTimeout(() => {
        setShowRecordDialog(false);
        setRecordVisible(false);

        if (onClose) {
          onClose();
        }

        if (onCloseChat) {
          onCloseChat(clickPosition);
        }
      }, 300);
    },
    [onClose, onCloseChat],
  );

  // 关闭聊天对话框
  const handleChatClose = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();

      const clickPosition = { x: e.clientX, y: e.clientY };

      setChatOpacity(0);
      setTimeout(() => {
        setShowChatDialog(false);
        setChatVisible(false);

        if (onCloseChat) {
          onCloseChat(clickPosition);
        }
      }, 300);
    },
    [onCloseChat],
  );

  // 处理聊天对话框拖拽
  const handleChatDragStop = useCallback(
    (
      _e: Parameters<
        NonNullable<React.ComponentProps<typeof Rnd>["onDragStop"]>
      >[0],
      d: DraggableData,
    ) => {
      setChatPosition({ x: d.x, y: d.y });
    },
    [],
  );

  // 处理聊天对话框缩放
  const handleChatResizeStop = useCallback(
    (
      _e: MouseEvent | TouchEvent,
      _direction: string,
      ref: HTMLElement,
      _delta: ResizableDelta,
      position: Position,
    ) => {
      const newWidth = parseInt(ref.style.width);
      const newHeight = parseInt(ref.style.height);

      setChatSize({
        width: Math.max(
          CHAT_DIALOG_DEFAULT.minWidth,
          Math.min(CHAT_DIALOG_DEFAULT.maxWidth, newWidth),
        ),
        height: Math.max(
          CHAT_DIALOG_DEFAULT.minHeight,
          Math.min(CHAT_DIALOG_DEFAULT.maxHeight, newHeight),
        ),
      });

      setChatPosition(position);
      setTimeout(() => setIsResizing(false), 100);
    },
    [],
  );

  // 处理记录对话框拖拽
  const handleRecordDragStop = useCallback<DraggableEventHandler>(
    (_e, d) => {
      if (d) {
        const newPosition = { x: d.x, y: d.y };
        setRecordPosition(newPosition);

        if (onRecordDialogPositionChange) {
          onRecordDialogPositionChange(newPosition);
        }
      }
    },
    [onRecordDialogPositionChange],
  );

  // 处理记录对话框鼠标按下（自定义拖拽）
  const onRecordMouseDown = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      if (!draggable) return;

      e.stopPropagation();

      const startX = e.clientX;
      const startY = e.clientY;
      const startDialogX = recordPosition.x;
      const startDialogY = recordPosition.y;

      const handleMouseMove = (moveEvent: MouseEvent) => {
        const deltaX = moveEvent.clientX - startX;
        const deltaY = moveEvent.clientY - startY;

        let newX = startDialogX + deltaX;
        let newY = startDialogY + deltaY;

        const screenWidth = window.innerWidth;
        const screenHeight = window.innerHeight;
        newX = Math.max(
          20,
          Math.min(screenWidth - recordSize.width - 20, newX),
        );
        newY = Math.max(
          20,
          Math.min(screenHeight - recordSize.height - 20, newY),
        );

        setRecordPosition({ x: newX, y: newY });
      };

      const handleMouseUp = () => {
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    },
    [draggable, recordPosition, recordSize],
  );

  // 处理键盘事件
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    },
    [sendMessage],
  );

  // 组件挂载时初始化记录对话框位置
  useEffect(() => {
    if (showRecordDialog && onRecordDialogPositionChange) {
      onRecordDialogPositionChange(recordPosition);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 当记录对话框位置变化时通知父组件
  useEffect(() => {
    if (showRecordDialog && onRecordDialogPositionChange) {
      onRecordDialogPositionChange(recordPosition);
    }
  }, [recordPosition, showRecordDialog, onRecordDialogPositionChange]);

  // 当pokePosition变化时更新位置
  useLayoutEffect(() => {
    if (showChatDialog && !isResizing) {
      requestAnimationFrame(() => {
        updateChatPosition();
      });
    }
  }, [pokePosition, showChatDialog, updateChatPosition, isResizing]);

  // 当聊天对话框位置变化时更新记录对话框位置
  useLayoutEffect(() => {
    if (showRecordDialog && showChatDialog && !isResizing) {
      requestAnimationFrame(() => {
        updateRecordPosition();
      });
    }
  }, [
    chatPosition,
    chatSize,
    showRecordDialog,
    showChatDialog,
    isResizing,
    updateRecordPosition,
  ]);

  // 滚动到底部
  useEffect(() => {
    if (chatBodyRef.current) {
      chatBodyRef.current.scrollTop = chatBodyRef.current.scrollHeight;
    }
  }, [messages, streamingText, proposal]);

  // 清理定时器
  useEffect(() => {
    return () => {
      if (autoCloseTimerRef.current) {
        clearTimeout(autoCloseTimerRef.current);
        autoCloseTimerRef.current = null;
      }
    };
  }, []);

  if (!visible) {
    return null;
  }

  return (
    <>
      {/* 聊天对话框 */}
      {chatVisible && (
        <Rnd
          size={{ width: chatSize.width, height: chatSize.height }}
          position={{ x: chatPosition.x, y: chatPosition.y }}
          onDragStop={handleChatDragStop}
          onResizeStart={handleChatResizeStart}
          onResizeStop={handleChatResizeStop}
          minWidth={CHAT_DIALOG_DEFAULT.minWidth}
          minHeight={CHAT_DIALOG_DEFAULT.minHeight}
          maxWidth={CHAT_DIALOG_DEFAULT.maxWidth}
          maxHeight={CHAT_DIALOG_DEFAULT.maxHeight}
          disableDragging={!draggable}
          enableResizing={
            resizable
              ? {
                  top: true,
                  right: true,
                  bottom: true,
                  left: true,
                  topRight: true,
                  bottomRight: true,
                  bottomLeft: true,
                  topLeft: true,
                }
              : false
          }
          bounds="window"
          style={{
            opacity: chatOpacity,
            zIndex: 10001,
            pointerEvents: "auto",
            transition: "opacity 0.3s ease",
          }}
          className={styles.pokeChatContainer}
          dragHandleClassName="custom-drag-handle"
        >
          <div className={styles.pokeChatBody}>
            {/* 自定义拖拽句柄区域 */}
            <div
              className="custom-drag-handle"
              style={{
                position: "absolute",
                top: 0,
                left: "20px",
                right: "20px",
                height: "40px",
                cursor: draggable ? "move" : "default",
                zIndex: 5,
                pointerEvents: "auto",
              }}
            />

            <div
              className={styles.closeChatIcon}
              onClick={handleChatClose}
              style={{
                cursor: "pointer",
                pointerEvents: "auto",
                zIndex: 10,
              }}
            >
              <CloseCircleFilled />
            </div>

            <div
              className={styles.title}
              style={{
                pointerEvents: "none",
              }}
            >
              正在与Assistant Agent 对话
            </div>

            {/* 聊天内容区域 */}
            <div className={styles.chatBody} ref={chatBodyRef}>
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`${styles.messageContainer} ${
                    message.sender === "user"
                      ? styles.userMessage
                      : styles.assistantMessage
                  }`}
                >
                  {message.sender === "assistant" && (
                    <div className={styles.avatarContainer}>
                      <Avatar
                        size="small"
                        style={{ backgroundColor: "#1b8dfb" }}
                      >
                        {message.avatar}
                      </Avatar>
                    </div>
                  )}

                  <div className={styles.messageContent}>
                    <div className={styles.messageBubble}>
                      <div className={styles.messageText}>
                        {message.content}
                      </div>
                    </div>
                  </div>

                  {message.sender === "user" && (
                    <div className={styles.avatarContainer}>
                      <Avatar
                        size="small"
                        style={{ backgroundColor: "#52c41a" }}
                      >
                        {message.avatar}
                      </Avatar>
                    </div>
                  )}
                </div>
              ))}

              {/* Streaming AA response */}
              {streamingText && (
                <div
                  className={`${styles.messageContainer} ${styles.assistantMessage}`}
                >
                  <div className={styles.avatarContainer}>
                    <Avatar size="small" style={{ backgroundColor: "#1b8dfb" }}>
                      A
                    </Avatar>
                  </div>
                  <div className={styles.messageContent}>
                    <div className={styles.messageBubble}>
                      <div className={styles.messageText}>{streamingText}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Waiting indicator */}
              {isWaitingAA && !streamingText && (
                <div
                  className={`${styles.messageContainer} ${styles.assistantMessage}`}
                >
                  <div className={styles.avatarContainer}>
                    <Avatar size="small" style={{ backgroundColor: "#1b8dfb" }}>
                      A
                    </Avatar>
                  </div>
                  <div className={styles.messageContent}>
                    <div className={styles.messageBubble}>
                      <div className={styles.messageText}>
                        <LoadingOutlined style={{ marginRight: 8 }} />
                        正在分析...
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* AA Proposal card */}
              {proposal && proposal.proposalId !== dismissedProposalId && (
                <ProposalCard
                  proposal={proposal}
                  onConfirm={handleConfirmProposal}
                  onContinueEdit={() =>
                    setDismissedProposalId(proposal.proposalId)
                  }
                />
              )}
            </div>

            {!proposal ? (
              <div className={styles.confimBtnBody}>
                <Button
                  type="primary"
                  onClick={handleConfirm}
                  className={styles.confimBtn}
                  disabled={!hasUserMessages}
                >
                  确认需求
                </Button>
              </div>
            ) : null}

            {/* 输入区域 */}
            <div className={styles.inputContainer}>
              <TextArea
                className={styles.chatInput}
                placeholder="请输入您的消息..."
                autoSize={false}
                rows={3}
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                onKeyDown={handleKeyDown}
              />
              <Button
                type="primary"
                shape="circle"
                className={styles.sendButton}
                icon={<ArrowUpOutlined />}
                onClick={sendMessage}
                disabled={!inputValue.trim()}
              />
            </div>
          </div>
        </Rnd>
      )}

      {/* 记录对话框 */}
      {recordVisible && (
        <Rnd
          size={{ width: recordSize.width, height: recordSize.height }}
          position={{ x: recordPosition.x, y: recordPosition.y }}
          onDragStop={handleRecordDragStop}
          minWidth={RECORD_DIALOG_DEFAULT.width}
          minHeight={RECORD_DIALOG_DEFAULT.height}
          maxWidth={RECORD_DIALOG_DEFAULT.width}
          maxHeight={RECORD_DIALOG_DEFAULT.height}
          enableResizing={false}
          disableDragging={true}
          bounds="window"
          style={{
            opacity: recordOpacity,
            zIndex: 10002,
            pointerEvents: "auto",
            transition: "opacity 0.3s ease",
          }}
          className={styles.recordLogContainer}
        >
          <div className={styles.recordLogBody}>
            {/* 自定义拖拽句柄区域 */}
            <div
              className={styles.draggableHeader}
              style={{
                cursor: draggable ? "move" : "default",
                position: "absolute",
                top: 0,
                left: 0,
                right: 0,
                height: "50px",
                zIndex: 5,
                pointerEvents: "auto",
              }}
              onMouseDown={(e) => onRecordMouseDown(e)}
            />

            <div
              className={styles.closeIcon}
              onClick={handleManualClose}
              style={{
                cursor: "pointer",
                pointerEvents: "auto",
                zIndex: 10,
              }}
            >
              <CloseCircleFilled />
            </div>

            <div className={styles.title} style={{ pointerEvents: "none" }}>
              正在与Assistant Agent 对话
            </div>

            <div className={styles.recordDetail}>
              <div className={styles.recordAvatar}>
                <Avatar style={{ backgroundColor: "#1b8dfb" }}>A</Avatar>
              </div>
              <div className={styles.recordList}>
                <div className={styles.recordListHeader}>
                  好的。我们将记录您的需求。
                </div>
                <div className={styles.recordListContent}>
                  {userMessages.map((msg, index) => (
                    <div key={msg.id} className={styles.recordItem}>
                      <div className={styles.recordInfo}>
                        <div className={styles.recordText}>
                          {index + 1}. {msg.content}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Rnd>
      )}
    </>
  );
};

export default PokeChat;
