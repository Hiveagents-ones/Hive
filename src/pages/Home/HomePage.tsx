import { useCallback, useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import * as conversationApi from "@/api/conversation";
import { useChatStreamStore } from "@/features/chat/chatStreamStore";
import { useChatStream } from "@/features/chat/useChatStream";
import { Hero } from "./sections/Hero";
import { ProcessBand } from "./sections/ProcessBand";
import { CaseWall } from "./sections/CaseWall";
import { VisionBand } from "./sections/VisionBand";
import { WizardModal } from "./wizard/WizardModal";
import styles from "./HomePage.module.css";

const PROJECT_ID_WAIT_MS = 5000;

/**
 * Wait for `chatStreamStore.projectId` to be populated by the `project_attached`
 * SSE event, up to `timeoutMs`. Resolves immediately if already set.
 *
 * 来源: src/features/chat/chatStreamStore.ts:111 (projectId field),
 * :387/:398 (subscribe, bound zustand vanilla-store API — listener receives
 * the full (state, prevState) pair, returns an unsubscribe function).
 */
function waitForProjectId(timeoutMs = PROJECT_ID_WAIT_MS): Promise<number | null> {
  const existing = useChatStreamStore.getState().projectId;
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let settled = false;
    const unsubscribe = useChatStreamStore.subscribe((state) => {
      if (!settled && state.projectId) {
        settled = true;
        clearTimeout(timer);
        unsubscribe();
        resolve(state.projectId);
      }
    });
    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        unsubscribe();
        resolve(null);
      }
    }, timeoutMs);
  });
}

export default function HomePage() {
  const [inputValue, setInputValue] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // 来源: src/pages/Explore/ExplorePage.tsx —— "用这个开头" 通过
  // navigate(`/?prefill=...`) 传值,此处在挂载时读回填入输入框。
  useEffect(() => {
    const prefill = searchParams.get("prefill");
    if (prefill) setInputValue(prefill);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // 来源: src/features/chat/chatStreamStore.ts:71 (setConversationId) / 174-176
  const conversationId = useChatStreamStore((s) => s.conversation.id);
  const setConversationId = useChatStreamStore((s) => s.setConversationId);
  // 来源: src/features/chat/useChatStream.ts:14-44
  const { send, isSending } = useChatStream();

  const handleSubmit = useCallback(async () => {
    const content = inputValue.trim();
    if (!content || isSending) return;

    let id = conversationId;
    if (!id) {
      // 来源: src/pages/HomeV2/modules/dialog/index.tsx:46-59 提交次序原样照抄
      const conv = await conversationApi.createConversation({
        title: content.slice(0, 50),
      });
      id = conv.id;
      setConversationId(id);
    }
    await send(content);

    // 来源: src/api/conversation.ts:542-554,623-624 —— chatStream 在 'done' 事件即
    // resolveStream() 并在 streamDone 后立刻 centrifugoCleanup(),断开 Centrifugo 订阅。
    // 若 project_attached 晚于 done 到达,send() resolve 那一刻的一次性快照可能仍是
    // null。此处改为短暂等待(最多 5s)store.projectId 被写入,而不是只读一次快照。
    const projectId = await waitForProjectId();
    if (projectId) {
      navigate(`/project/${projectId}`);
    } else {
      console.warn(
        "[HomePage] project_attached 未在超时内到达,降级导航到 /home-next",
      );
      navigate("/home-next");
    }
  }, [inputValue, conversationId, isSending, send, setConversationId, navigate]);

  const handleUsePrefill = useCallback((text: string) => {
    setInputValue(text);
  }, []);

  const handleWizardFinish = useCallback((draft: string) => {
    setInputValue(draft);
  }, []);

  return (
    <div className={styles.root}>
      <Hero
        value={inputValue}
        onChange={setInputValue}
        onSubmit={handleSubmit}
        isSending={isSending}
        onOpenWizard={() => setWizardOpen(true)}
      />
      <ProcessBand />
      <CaseWall onUsePrefill={handleUsePrefill} />
      <VisionBand />
      <WizardModal
        open={wizardOpen}
        onClose={() => setWizardOpen(false)}
        onFinish={handleWizardFinish}
      />
    </div>
  );
}
