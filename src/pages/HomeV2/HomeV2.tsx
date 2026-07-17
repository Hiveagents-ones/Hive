import { useEffect, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import GuidanceModal from "@/components/GuidanceModal/GuidanceModal";
import "./HomeV2.css";
import "@/pages/HomePage/HomePage.css";
import "@/components/RequirementsLayout/RequirementsLayout.css";
import { HeaderSearch, HeaderDock, TwoLevelSidebar } from "@/components";
import { DashboardGrid } from "./DashboardGrid";
import { useChatStreamStore, teamPlanToRoles } from "@/features/chat/chatStreamStore";
import * as conversationApi from "@/api/conversation";
import { projectApi } from "@/api";
import { listDesignSessions } from "@/api/design";
import { useStreamWatchdog } from "./hooks/useStreamWatchdog";
export default function HomeV2() {
  // 推送停滞兜底:流式中store长时间无变化时从REST重建会话状态
  useStreamWatchdog();

  const conversationId = useChatStreamStore((s) => s.conversation.id);
  const messageCount = useChatStreamStore((s) => s.dialog.messages.length);
  const hasConversation = !!conversationId || messageCount > 0;

  const location = useLocation();
  const [searchParams] = useSearchParams();
  const stateConvId =
    (location.state as { conversationId?: number } | null)?.conversationId ??
    null;
  const projectIdFromUrl = searchParams.get("projectId");
  const isNewChat =
    (location.state as { newChat?: boolean } | null)?.newChat ?? false;

  // 新用户首次登录引导（V1 HomePage 删除时丢失,2026-06-13 移植回来）。
  // 登录弹窗成功后 navigate("/", { state: { is_new_user: true } }) 时
  // HomeV2 已挂载不会重新初始化,所以用派生值而非 useState 初始化器。
  const isNewUser =
    (location.state as { is_new_user?: boolean } | null)?.is_new_user ?? false;
  const [guidanceDismissed, setGuidanceDismissed] = useState(false);
  const showGuidance = isNewUser && !guidanceDismissed;

  // 从 location.state.conversationId 或 URL ?projectId=... 还原历史对话。
  // 用 ref 防止 React StrictMode 双调用 + 切换对话重复加载。
  const hydratedKey = useRef<string | null>(null);
  useEffect(() => {
    if (isNewChat) {
      useChatStreamStore.getState().reset();
      hydratedKey.current = null;
      return;
    }

    const key = stateConvId
      ? `c:${stateConvId}`
      : projectIdFromUrl
        ? `p:${projectIdFromUrl}`
        : null;
    if (!key || hydratedKey.current === key) return;
    hydratedKey.current = key;

    let cancelled = false;
    (async () => {
      try {
        let conv;
        let projectId: number | null = null;
        let teamPlan: unknown = null;
        if (stateConvId) {
          conv = await conversationApi.getConversation(stateConvId);
          projectId = conv.project ?? null;
        } else if (projectIdFromUrl) {
          const proj = await projectApi.getProject(Number(projectIdFromUrl));
          if (!proj.mainConversation) return;
          conv = await conversationApi.getConversation(proj.mainConversation);
          projectId = proj.id;
          teamPlan = proj.teamPlan;
        } else {
          return;
        }
        if (cancelled) return;
        // 1. 还原 messages + requirements + blueprint(来自 conv.completenessAssessment)
        useChatStreamStore.getState().hydrateFromConversation(conv);

        // 1b. 还原团队估算:团队 tab 只认 store.teamEstimate,而它仅由实时 SSE 填充。
        //     重开历史项目时从持久化的 Project.team_plan 回填,否则团队 tab 不渲染。
        if (teamPlan == null && projectId != null) {
          try {
            const proj = await projectApi.getProject(projectId);
            teamPlan = proj.teamPlan;
          } catch {
            // 非致命:拿不到就让团队 tab 保持隐藏
          }
        }
        if (!cancelled && teamPlan != null) {
          useChatStreamStore.getState().hydrateTeamEstimate(teamPlanToRoles(teamPlan));
        }

        // 2. 还原 design session — 后端 filter 不可靠,client 端按 conversation id 过滤,
        //    取 updated_at 最新一条 session 写入 store(viewer 自动 GET state)
        if (projectId) {
          try {
            const raw = (await listDesignSessions(projectId)) as
              | unknown[]
              | { results?: unknown[] };
            const sessions = (
              Array.isArray(raw) ? raw : (raw?.results ?? [])
            ) as Array<{
              id: string;
              conversation?: number;
              status?: string;
              isStreaming?: boolean;
              updatedAt?: string;
            }>;
            if (cancelled) return;
            const matched = sessions
              .filter((s) => s.conversation === conv.id)
              .sort((a, b) =>
                String(b.updatedAt ?? "").localeCompare(
                  String(a.updatedAt ?? ""),
                ),
              );
            if (matched.length > 0) {
              const latest = matched[0];
              const store = useChatStreamStore.getState();
              store.setDesignSession(latest.id);
              if (latest.status === "completed") {
                store.setDesignPhase("done");
              } else if (latest.status === "active" || latest.isStreaming) {
                store.setDesignPhase("streaming");
              }
            }
          } catch (e) {
            console.warn("[HomeV2] hydrate design session failed:", e);
          }
        }
      } catch (e) {
        console.warn("[HomeV2] hydrate from conversation failed:", e);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [stateConvId, projectIdFromUrl, isNewChat]);

  return (
    <>
      {showGuidance && (
        <GuidanceModal
          onClose={() => setGuidanceDismissed(true)}
          onStart={() => setGuidanceDismissed(true)}
        />
      )}
      {!hasConversation && <HeaderSearch />}
      {hasConversation && <HeaderDock />}
      <TwoLevelSidebar />
      <div className="homev2-root">
        <DashboardGrid />
      </div>
    </>
  );
}
