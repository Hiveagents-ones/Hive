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

const PROJECT_ID_WAIT_MS = 30000;
const PROJECT_ID_POLL_MS = 1200;

/**
 * Resolve the project id for a freshly-started conversation, up to `timeoutMs`.
 *
 * Two sources race — whichever lands first wins:
 * 1. The `project_attached` realtime event (chatStreamStore.projectId).
 * 2. Polling `GET /conversations/{id}/` for its `project` field.
 *
 * The poll is essential: the backend now creates the project before the
 * parallel workers (~50ms into the task), which can publish `project_attached`
 * *before* the browser has finished subscribing to the Centrifugo chat channel
 * — that event is then missed (no history recovery). Polling the REST resource
 * is not subject to that subscribe/publish race.
 *
 * 来源: src/features/chat/chatStreamStore.ts:111 (projectId field),
 * :387/:398 (subscribe); src/api/conversation.ts:61 (getConversation → project).
 */
function waitForProjectId(
  conversationId: number | null,
  timeoutMs = PROJECT_ID_WAIT_MS,
): Promise<number | null> {
  const existing = useChatStreamStore.getState().projectId;
  if (existing) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let settled = false;
    let unsubscribe: () => void = () => {};
    const finish = (id: number | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      clearInterval(poll);
      unsubscribe();
      resolve(id);
    };

    // 1. realtime project_attached
    unsubscribe = useChatStreamStore.subscribe((state) => {
      if (state.projectId) finish(state.projectId);
    });

    // 2. REST poll fallback (immune to the subscribe/publish race)
    const poll = setInterval(() => {
      if (conversationId == null) return;
      void conversationApi
        .getConversation(conversationId)
        .then((conv) => {
          if (conv.project) finish(conv.project);
        })
        .catch(() => {
          /* transient poll error — retry on next tick or fall through to timeout */
        });
    }, PROJECT_ID_POLL_MS);

    const timer = setTimeout(() => finish(null), timeoutMs);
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
    // 传 conversationId 以便在实时事件 miss 时轮询 REST 兜底。
    const projectId = await waitForProjectId(id);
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
