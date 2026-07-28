import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getConversation } from "@/api/conversation";
import { uploadFile } from "@/api/file";
import { useChatStreamStore } from "@/features/chat/chatStreamStore";
import type { Requirement } from "@/features/chat/chatStreamStore.types";
import { useChatStream } from "@/features/chat/useChatStream";
import { useLaunchSequence } from "@/hooks/useLaunchSequence";
import { DesignStreamViewer } from "@/components/DesignStreamViewer";
import { MarkdownText } from "@/components/MarkdownText/MarkdownText";
import type { DesignPhase } from "@/api/design";
import { RequirementCard } from "./RequirementCard";
import { useLifecycleStore } from "../../store/lifecycleStore";
import styles from "./ClarifyStage.module.css";

// 来源: src/pages/HomeV2/modules/tabs/tabs/preview.tsx:6-17(mapToViewerPhase)
function mapToViewerPhase(phase: string): DesignPhase | undefined {
  switch (phase) {
    case "streaming":
      return "generating";
    case "done":
      return "completed";
    default:
      return undefined;
  }
}

function buildExecutionRequirementText(items: Requirement[]): string {
  const lines = ["当前待执行的结构化需求："];
  items.forEach((item, index) => {
    lines.push(`${index + 1}. ${item.content}`);
    if (item.role) {
      lines.push(`   负责人领域：${item.role}`);
    }
    if (item.deliveryStandards.length > 0) {
      lines.push("   验收标准：");
      item.deliveryStandards.forEach((standard) => {
        lines.push(`   - ${standard}`);
      });
    }
  });
  return lines.join("\n");
}

export interface ClarifyStageProps {
  projectId: number | string;
  conversationId: number | null;
}

export function ClarifyStage({ projectId, conversationId }: ClarifyStageProps) {
  const navigate = useNavigate();
  const messages = useChatStreamStore((s) => s.dialog.messages);
  const streamingContent = useChatStreamStore((s) => s.dialog.streamingContent);
  const items = useChatStreamStore((s) => s.requirements.items);
  const sessionId = useChatStreamStore((s) => s.design.sessionId);
  const phase = useChatStreamStore((s) => s.design.phase);
  const setConversationId = useChatStreamStore((s) => s.setConversationId);
  const { send, isSending } = useChatStream();
  const launch = useLaunchSequence({ navigate });
  const [inputValue, setInputValue] = useState("");
  const [hydratedConversationId, setHydratedConversationId] = useState<
    number | null
  >(null);
  const isHydrating =
    conversationId != null && hydratedConversationId !== conversationId;
  // 待发送附件:先经 uploadFile 传到 S3/OSS 拿 file id,发送时随消息带上
  const [pendingFiles, setPendingFiles] = useState<
    { id: number; name: string }[]
  >([]);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handlePickFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!files.length) return;
    setUploading(true);
    try {
      for (const f of files) {
        // 来源: src/api/file.ts:518 (uploadFile) / src/api/types.ts:353 (File.id)
        const uploaded = await uploadFile(f);
        setPendingFiles((prev) => [...prev, { id: uploaded.id, name: uploaded.name }]);
      }
    } catch (err) {
      console.error("[ClarifyStage] 附件上传失败", err);
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => {
    if (conversationId == null) return;
    setConversationId(conversationId);

    const snapshot = useChatStreamStore.getState();
    if (
      snapshot.conversation.status === "sending" ||
      snapshot.conversation.status === "streaming"
    ) {
      return;
    }
    const baselineMessages = snapshot.dialog.messages;
    const baselineRequirements = snapshot.requirements.items;

    let cancelled = false;
    void getConversation(conversationId)
      .then((conversation) => {
        if (cancelled) return;
        const current = useChatStreamStore.getState();
        if (
          current.conversation.id !== conversationId ||
          current.conversation.status === "sending" ||
          current.conversation.status === "streaming" ||
          current.dialog.messages !== baselineMessages ||
          current.requirements.items !== baselineRequirements
        ) {
          return;
        }
        current.hydrateFromConversation(conversation);
      })
      .catch((err) => {
        if (!cancelled) {
          console.error("[ClarifyStage] 恢复历史对话失败", err);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setHydratedConversationId(conversationId);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [conversationId, isSending, setConversationId]);

  const handleSend = () => {
    const content = inputValue.trim();
    if (!content || isSending || uploading) return;
    setInputValue("");
    const fileIds = pendingFiles.map((f) => f.id);
    setPendingFiles([]);
    void send(content, fileIds.length ? fileIds : undefined);
  };

  const handleConfirm = async () => {
    if (isSending || isHydrating) return;
    const requirementText = buildExecutionRequirementText(items);
    const { executionRoundId } = await launch.run({
      projectId: Number(projectId),
      conversationId,
      requirementText,
      slotCards: [],
    });
    // launch 内部 navigate 到当前 /project/:id 是 no-op(URL 未变),无法触发壳
    // 重新拉 lifecycle。开工成功后后端已建 execution round,主动 reload 让壳
    // 从澄清阶段切到执行阶段(拿到 round → 渲染 ExecuteStage)。
    if (executionRoundId) {
      await useLifecycleStore.load(Number(projectId));
    }
  };

  return (
    <div className={styles.shell}>
      <div className={styles.chatCol}>
        <div className={styles.chatMessages}>
          {messages.map((m) =>
            m.role === "user" ? (
              <div key={m.id} className={styles.userMsg}>
                {m.content}
              </div>
            ) : (
              <div key={m.id} className={styles.aaMsg}>
                <div className={styles.aaMsgLabel}>AA · 需求助理</div>
                <MarkdownText className={styles.aaMsgBody} text={m.content} />
              </div>
            ),
          )}
          {streamingContent && (
            <div className={styles.aaMsg}>
              <div className={styles.aaMsgLabel}>AA · 需求助理</div>
              <MarkdownText className={styles.aaMsgBody} text={streamingContent} />
            </div>
          )}
        </div>
        {pendingFiles.length > 0 && (
          <div className={styles.attachChips}>
            {pendingFiles.map((f) => (
              <span key={f.id} className={styles.attachChip}>
                {f.name}
                <button
                  type="button"
                  className={styles.attachChipRemove}
                  aria-label={`移除附件 ${f.name}`}
                  onClick={() =>
                    setPendingFiles((prev) => prev.filter((p) => p.id !== f.id))
                  }
                >
                  ✕
                </button>
              </span>
            ))}
          </div>
        )}
        <div className={styles.chatInputBar}>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            style={{ display: "none" }}
            onChange={handlePickFiles}
          />
          <button
            type="button"
            className={styles.attachBtn}
            disabled={uploading}
            aria-label="添加附件"
            title={uploading ? "上传中…" : "添加附件"}
            onClick={() => fileInputRef.current?.click()}
          >
            {uploading ? "⋯" : "📎"}
          </button>
          <input
            className={styles.chatInput}
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleSend();
            }}
            placeholder="继续补充,或直接确认预览…"
          />
          <button type="button" className={styles.sendBtn} onClick={handleSend}>
            发送
          </button>
        </div>
      </div>

      <div className={styles.previewCol}>
        <div className={styles.previewHead}>
          <span>设计预览</span>
          <span className={styles.previewHint}>随对话实时更新</span>
        </div>
        <div className={styles.browserFrame}>
          <div className={styles.browserBar}>
            <span className={styles.browserDot} />
            <span className={styles.browserDot} />
            <span className={styles.browserDot} />
          </div>
          <div className={styles.browserBody}>
            {sessionId ? (
              <DesignStreamViewer
                sessionId={sessionId}
                designPhase={mapToViewerPhase(phase)}
                showControls
                showPageNav
              />
            ) : (
              <div className={styles.previewPlaceholder}>
                预览将随需求澄清自动生成
              </div>
            )}
          </div>
        </div>
      </div>

      <RequirementCard
        items={items}
        onConfirm={handleConfirm}
        isSending={isSending || isHydrating}
        launching={
          launch.phase === "confirming" ||
          launch.phase === "starting" ||
          launch.phase === "subscribing"
        }
        error={launch.error}
      />
    </div>
  );
}

export default ClarifyStage;
