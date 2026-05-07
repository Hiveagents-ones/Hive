import { useChatStreamStore } from "../../../store/chatStreamStore";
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
  return (
    <DesignStreamViewer
      sessionId={sid}
      designPhase={mapToViewerPhase(phase)}
      showControls={true}
      showPageNav={true}
    />
  );
}

export const previewTab: TabDescriptor = {
  id: "preview",
  title: "预览",
  Component: PreviewTab,
  visibleWhen: (s) => !!s.design.sessionId,
  order: 1,
};
