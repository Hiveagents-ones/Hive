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

// project_attached 由后端在会话处理早期发出。留足兜底时间:即便后端把
// 建项目排在需求生成之后(历史上约 21s),也不至于提前超时降级。
const PROJECT_ID_WAIT_MS = 30000;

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
    // 不 await send 的 'done':chatStream 全程(AA 澄清回复流式)可能 20-30s,
    // 期间没必要把用户挡在首页空窗。fire 后立即并行等待 project_attached,
    // 一旦拿到 projectId 就导航到澄清页(ProjectShell/ClarifyStage 复用同一
    // 单例 chatStreamStore,继续消费同一条流,不中断)。
    void send(content);

    // project_attached 到达即导航,不再依赖 send 的 'done'。
    const projectId = await waitForProjectId();
    if (projectId) {
      navigate(`/project/${projectId}`);
    } else {
      // 超时未拿到 projectId:停留首页(不再降级到已删除的 /home-next 死路由),
      // isSending 结束后用户可重试。
      console.warn("[HomePage] project_attached 未在超时内到达,停留首页");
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
