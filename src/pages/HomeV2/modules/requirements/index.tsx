import { useMemo } from "react";
import { useChatStreamStore } from "@/features/chat/chatStreamStore";
import type { ModuleDescriptor } from "../types";
import { RequirementsModule, type Requirement } from "./Requirements";

// re-export RequirementsModule 让既有 import 路径仍可用
export { RequirementsModule };

// 把 store Requirement (英文 type) 适配到作者写的 RequirementsModule 期望的形态
const REQ_TYPE_MAP: Record<string, Requirement["type"]> = {
  requirement: "需求",
  constraint: "约束",
  goal: "需求",
  preference: "偏好",
  delivery: "交付标准",
};

function RequirementsModuleContainer() {
  const storeReqs = useChatStreamStore((s) => s.requirements.items);
  const streamingId = useChatStreamStore((s) => s.requirements.streamingId);

  const requirements: Requirement[] = useMemo(
    () =>
      storeReqs.map((r) => ({
        id: r.id,
        content: r.content,
        type: REQ_TYPE_MAP[r.type] ?? "需求",
        deliveryStandards: r.deliveryStandards,
        isImplicit: r.isImplicit,
        reason: r.reason,
        isStreaming: r.id === streamingId,
      })),
    [storeReqs, streamingId],
  );

  const streamingIdx = useMemo(
    () =>
      streamingId == null
        ? null
        : storeReqs.findIndex((r) => r.id === streamingId),
    [storeReqs, streamingId],
  );

  return (
    <RequirementsModule
      requirements={requirements}
      streamingRequirementIndex={streamingIdx}
      isChatContentCollapsed={false}
    />
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export const requirementsDescriptor: ModuleDescriptor = {
  id: "requirements",
  title: "你的需求",
  Component: RequirementsModuleContainer,
  visibleWhen: (s) => s.requirements.items.length > 0,
  defaultColumn: "left",
  defaultOrder: 2,
  defaultHeightWeight: 40,
};
