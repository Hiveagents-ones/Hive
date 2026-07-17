import { useCallback, useState } from "react";
import { useNavigate } from "react-router-dom";
import * as conversationApi from "@/api/conversation";
import { useChatStreamStore } from "@/pages/HomeV2/store/chatStreamStore";
import { useChatStream } from "@/pages/HomeV2/hooks/useChatStream";
import { Hero } from "./sections/Hero";
import { ProcessBand } from "./sections/ProcessBand";
import { CaseWall } from "./sections/CaseWall";
import { VisionBand } from "./sections/VisionBand";
import { WizardModal } from "./wizard/WizardModal";
import styles from "./HomePage.module.css";

export default function HomePage() {
  const [inputValue, setInputValue] = useState("");
  const [wizardOpen, setWizardOpen] = useState(false);
  const navigate = useNavigate();
  // 来源: src/pages/HomeV2/store/chatStreamStore.ts:71 (setConversationId) / 174-176
  const conversationId = useChatStreamStore((s) => s.conversation.id);
  const setConversationId = useChatStreamStore((s) => s.setConversationId);
  // 来源: src/pages/HomeV2/hooks/useChatStream.ts:14-44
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

    // 来源: src/pages/HomeV2/store/chatStreamStore.ts:111 projectId 由 project_attached
    // SSE 事件在 send() 期间写入(store 内 setProjectId),send resolve 后读取即为最新值。
    const projectId = useChatStreamStore.getState().projectId;
    if (projectId) {
      navigate(`/project/${projectId}`);
    } else {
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
