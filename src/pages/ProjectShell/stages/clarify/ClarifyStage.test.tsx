import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useChatStreamStore } from "@/features/chat/chatStreamStore";
import { INITIAL_STATE } from "@/features/chat/chatStreamStore.types";

const runMock = vi.fn();
vi.mock("@/hooks/useLaunchSequence", () => ({
  useLaunchSequence: () => ({ run: runMock }),
  default: () => ({ run: runMock }),
}));

vi.mock("@/components/DesignStreamViewer", () => ({
  DesignStreamViewer: () => <div data-testid="design-stream-viewer" />,
}));

import { ClarifyStage } from "./ClarifyStage";

const doneReq = {
  id: "1",
  content: "登录功能",
  type: "requirement",
  isImplicit: false,
  deliveryStandards: ["支持手机号登录"],
};
const pendingReq = {
  id: "2",
  content: "支付功能",
  type: "requirement",
  isImplicit: false,
  deliveryStandards: [],
};

function renderStage() {
  return render(
    <MemoryRouter>
      <ClarifyStage projectId={7} conversationId={42} />
    </MemoryRouter>,
  );
}

describe("ClarifyStage", () => {
  beforeEach(() => {
    useChatStreamStore.setState({ ...INITIAL_STATE }, true);
    runMock.mockReset();
    runMock.mockResolvedValue({ executionRoundId: null });
  });

  it("renders the three-column layout with chat, preview placeholder and requirement card", () => {
    useChatStreamStore.setState({
      requirements: { ...INITIAL_STATE.requirements, items: [doneReq, pendingReq] },
      dialog: {
        ...INITIAL_STATE.dialog,
        messages: [
          { id: "u-1", role: "user", content: "帮我做个电商网站", createdAt: 1 },
          { id: "a-1", role: "assistant", content: "好的,我先梳理一下需求", createdAt: 2 },
        ],
      },
    });

    renderStage();

    expect(screen.getByText("设计预览")).toBeInTheDocument();
    expect(screen.getByText("随对话实时更新")).toBeInTheDocument();
    expect(screen.getByText("预览将随需求澄清自动生成")).toBeInTheDocument();
    expect(screen.getByText("帮我做个电商网站")).toBeInTheDocument();
    expect(screen.getByText("好的,我先梳理一下需求")).toBeInTheDocument();
    expect(screen.getByText("需求卡片")).toBeInTheDocument();
    expect(screen.getByText("还差 1 项即可开工")).toBeInTheDocument();
    expect(screen.getByText("确认并开工")).toBeDisabled();
  });

  it("shows the design preview once a design session id is set", () => {
    useChatStreamStore.setState({
      design: { ...INITIAL_STATE.design, sessionId: "sess-1", phase: "streaming" },
    });
    renderStage();
    expect(screen.getByTestId("design-stream-viewer")).toBeInTheDocument();
  });

  it("confirms and runs the launch sequence when all requirements are satisfied", () => {
    useChatStreamStore.setState({
      requirements: { ...INITIAL_STATE.requirements, items: [doneReq] },
      dialog: {
        ...INITIAL_STATE.dialog,
        messages: [{ id: "u-1", role: "user", content: "帮我做个电商网站", createdAt: 1 }],
      },
    });

    renderStage();

    const btn = screen.getByText("确认并开工");
    expect(btn).toBeEnabled();
    fireEvent.click(btn);

    expect(runMock).toHaveBeenCalledTimes(1);
    expect(runMock).toHaveBeenCalledWith({
      projectId: 7,
      conversationId: 42,
      requirementText: "帮我做个电商网站",
      slotCards: [],
    });
  });

  it("keeps a completed old requirement locked while a new response is streaming", () => {
    useChatStreamStore.setState({
      conversation: {
        ...INITIAL_STATE.conversation,
        id: 42,
        status: "streaming",
      },
      requirements: { ...INITIAL_STATE.requirements, items: [doneReq] },
      dialog: {
        ...INITIAL_STATE.dialog,
        messages: [
          { id: "u-1", role: "user", content: "旧需求", createdAt: 1 },
          { id: "u-2", role: "user", content: "再补充一个新需求", createdAt: 2 },
        ],
      },
    });

    renderStage();

    const button = screen.getByRole("button", { name: "需求更新中…" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(runMock).not.toHaveBeenCalled();
  });
});
