import { useState, useCallback } from "react";
import * as conversationApi from "@/api/conversation";
import type { UploadProps, UploadFile } from "antd";
import type { UploadChangeParam } from "antd/es/upload";
import { useChatStreamStore } from "../../store/chatStreamStore";
import { useChatStream } from "../../hooks/useChatStream";
import type { ModuleDescriptor, Message } from "../types";
import { Dialog } from "./Dialog";
import { DialogEmptyState } from "./DialogEmptyState";

// re-export Dialog 让既有 import 路径仍可用
export { Dialog };

function DialogModule() {
  const storeMessages = useChatStreamStore((s) => s.dialog.messages);
  const streamingContent = useChatStreamStore((s) => s.dialog.streamingContent);
  const streamingMessageId = useChatStreamStore(
    (s) => s.dialog.streamingMessageId,
  );
  const inputValue = useChatStreamStore((s) => s.dialog.inputValue);
  const setInput = useChatStreamStore((s) => s.setInputValue);
  const fileList = useChatStreamStore((s) => s.dialog.fileList);
  const setFileList = useChatStreamStore((s) => s.setFileList);
  const setConvId = useChatStreamStore((s) => s.setConversationId);
  const conversationId = useChatStreamStore((s) => s.conversation.id);
  // HomeV2 当前没有 PricingModal 状态机，预检失败仅控制台告警，
  // 后端 chat_stream view 的守卫层仍会兜底拦截。
  // TODO: 接入 PricingModal 后改成 () => setShowPricingModal(true)。
  const { send, isSending } = useChatStream({
    currentProjectId: null,
    openPricingModal: () => {
      console.warn(
        "[HomeV2.DialogModule] Insufficient balance — wire PricingModal",
      );
    },
  });

  const [isChatContentCollapsed, setIsChatContentCollapsed] = useState(false);

  // 把 store Message (role) 转成 Dialog 期望的 Message (type)
  const messages: Message[] = storeMessages.map((m) => ({
    id: m.id,
    type: m.role,
    content: m.content,
  }));
  if (streamingContent) {
    messages.push({
      id: streamingMessageId ?? "streaming",
      type: "assistant",
      content: streamingContent,
    });
  }

  const isUploading = fileList?.some((f) => f.status === "uploading") ?? false;

  const onSendMessage = useCallback(async () => {
    const content = inputValue?.trim();
    if (!content) return;
    let id = conversationId;
    if (!id) {
      const conv = await conversationApi.createConversation({
        title: content.slice(0, 50),
      });
      id = conv.id;
      setConvId(id);
    }
    setInput("");
    await send(content);
  }, [inputValue, conversationId, send, setConvId, setInput]);

  const onInputChange = useCallback(
    (v: string) => setInput(v),
    [setInput],
  );
  const onFileChange: UploadProps["onChange"] = useCallback(
    (info: UploadChangeParam<UploadFile>) => setFileList(info.fileList),
    [setFileList],
  );
  const onChatCollapseToggle = useCallback(
    () => setIsChatContentCollapsed((c) => !c),
    [],
  );

  // 空状态：未启动会话且无消息 → 显示居中欢迎页 + 输入框
  const isEmpty =
    !conversationId && storeMessages.length === 0 && !streamingContent;

  if (isEmpty) {
    return (
      <DialogEmptyState
        inputValue={inputValue}
        onInputChange={onInputChange}
        onSendMessage={onSendMessage}
        isSending={isSending}
        isUploading={isUploading}
        fileList={fileList}
        onFileChange={onFileChange}
      />
    );
  }

  return (
    <Dialog
      messages={messages}
      inputValue={inputValue}
      onInputChange={onInputChange}
      onSendMessage={onSendMessage}
      isSending={isSending}
      analysisPhase={null}
      fileList={fileList}
      onFileChange={onFileChange}
      isUploading={isUploading}
      showBackToBottom={false}
      isChatContentCollapsed={isChatContentCollapsed}
      onChatCollapseToggle={onChatCollapseToggle}
    />
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const dialogDescriptor: ModuleDescriptor = {
  id: "dialog",
  title: "对话",
  Component: DialogModule,
  visibleWhen: () => true,
  defaultColumn: "left",
  defaultOrder: 1,
  defaultHeightWeight: 60,
};
