import './HomeV2.css';
import '@/pages/HomePage/HomePage.css';
import '@/components/RequirementsLayout/RequirementsLayout.css';
import { HeaderSearch, HeaderDock, TwoLevelSidebar } from '@/components';
import { DashboardGrid } from './DashboardGrid';
import { useChatStreamStore } from './store/chatStreamStore';

export default function HomeV2() {
  const conversationId = useChatStreamStore(s => s.conversation.id);
  const messageCount = useChatStreamStore(s => s.dialog.messages.length);
  const hasConversation = !!conversationId || messageCount > 0;

  return (
    <>
      {!hasConversation && <HeaderSearch />}
      {hasConversation && <HeaderDock />}
      <TwoLevelSidebar />
      <div className="homev2-root">
        <DashboardGrid />
      </div>
    </>
  );
}
