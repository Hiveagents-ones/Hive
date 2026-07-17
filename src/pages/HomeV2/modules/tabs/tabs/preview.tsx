import { useChatStreamStore } from "@/features/chat/chatStreamStore";
import { DesignStreamViewer } from "@/components/DesignStreamViewer";
import type { TabDescriptor } from "../types";
import type { DesignPhase } from "@/api/design";

function mapToViewerPhase(
  phase: string
): DesignPhase | undefined {
  switch (phase) {
    case "streaming":
      return "generating";
    case "done":
      return "completed";
    default:
      return undefined;
  }
}

// eslint-disable-next-line react-refresh/only-export-components
function PreviewTab() {
  const sid = useChatStreamStore((s) => s.design.sessionId);
  const phase = useChatStreamStore((s) => s.design.phase);
  const error = useChatStreamStore((s) => s.design.error);

  // Show a friendly placeholder while design session is not yet ready,
  // so the tab feels responsive when user clicks but design hasn't begun.
  if (!sid) {
    if (error) {
      return (
        <div
          style={{
            flex: 1,
            overflow: "hidden",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            minHeight: 0,
            padding: "40px 20px",
            color: "var(--color-text-accent, #e32019)",
            fontSize: 13,
            gap: 6,
          }}
        >
          <div>设计生成失败:{error}</div>
        </div>
      );
    }
    return (
      <div
        style={{
          flex: 1,
          overflow: "hidden",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          minHeight: 0,
          padding: "40px 20px",
          color: "var(--color-text-body, #474c6b)",
          fontSize: 13,
          gap: 6,
        }}
      >
        <div>设计预览生成中…</div>
        <small style={{ color: "var(--color-text-secondary, #676d8d)" }}>
          请稍候,等待 AI 完成需求分析后会自动开始绘制
        </small>
      </div>
    );
  }

  return (
    <div style={{ flex: 1, overflow: "hidden", minHeight: 0 }}>
      <DesignStreamViewer
        sessionId={sid}
        designPhase={mapToViewerPhase(phase)}
        showControls={true}
        showPageNav={true}
      />
    </div>
  );
}

export const previewTab: TabDescriptor = {
  id: "preview",
  title: "预览",
  Component: PreviewTab,
  // Visible once user has interacted (any requirement extracted) so the tab
  // is reachable while design is being prepared — even before sessionId
  // arrives. PreviewTab itself renders a placeholder for the empty case.
  visibleWhen: (s) => !!s.design.sessionId || s.requirements.items.length > 0,
  order: 1,
};
