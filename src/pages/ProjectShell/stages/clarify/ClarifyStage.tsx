import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useChatStreamStore } from "@/features/chat/chatStreamStore";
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

  useEffect(() => {
    if (conversationId != null) setConversationId(conversationId);
  }, [conversationId, setConversationId]);

  const handleSend = () => {
    const content = inputValue.trim();
    if (!content || isSending) return;
    setInputValue("");
    void send(content);
  };

  const handleConfirm = async () => {
    // requirementText 组装方式来源: src/pages/HomeV2/modules/coupling/CouplingModule.tsx:114
    const requirementText = messages.map((m) => m.content).join("\n");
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
        <div className={styles.chatInputBar}>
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
