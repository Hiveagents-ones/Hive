import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { useChatStreamStore } from "@/features/chat/chatStreamStore";
import { INITIAL_STATE } from "@/features/chat/chatStreamStore.types";

const runMock = vi.fn();
const { getConversationMock } = vi.hoisted(() => ({
  getConversationMock: vi.fn(),
}));

vi.mock("@/api/conversation", () => ({
  getConversation: getConversationMock,
}));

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
    getConversationMock.mockReset();
    getConversationMock.mockImplementation(() => new Promise(() => {}));
  });

  it("renders the three-column layout with chat, preview placeholder and requirement card", async () => {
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
    getConversationMock.mockResolvedValueOnce({
      id: 42,
      messages: [
        { id: 1, type: "user", content: "帮我做个电商网站" },
        { id: 2, type: "assistant", content: "好的,我先梳理一下需求" },
      ],
      requirements: [
        { ...doneReq, status: "active" },
        { ...pendingReq, status: "active" },
      ],
    });

    renderStage();

    expect(screen.getByText("设计预览")).toBeInTheDocument();
    expect(screen.getByText("随对话实时更新")).toBeInTheDocument();
    expect(screen.getByText("预览将随需求澄清自动生成")).toBeInTheDocument();
    expect(screen.getByText("帮我做个电商网站")).toBeInTheDocument();
    expect(screen.getByText("好的,我先梳理一下需求")).toBeInTheDocument();
    expect(screen.getByText("需求卡片")).toBeInTheDocument();
    expect(await screen.findByText("还差 1 项即可开工")).toBeInTheDocument();
    expect(screen.getByText("确认并开工")).toBeDisabled();
  });

  it("shows the design preview once a design session id is set", () => {
    useChatStreamStore.setState({
      design: { ...INITIAL_STATE.design, sessionId: "sess-1", phase: "streaming" },
    });
    renderStage();
    expect(screen.getByTestId("design-stream-viewer")).toBeInTheDocument();
  });

  it("launches from current structured requirements instead of chat history", async () => {
    useChatStreamStore.setState({
      requirements: { ...INITIAL_STATE.requirements, items: [doneReq] },
      dialog: {
        ...INITIAL_STATE.dialog,
        messages: [
          { id: "u-1", role: "user", content: "已作废的历史需求", createdAt: 1 },
        ],
      },
    });
    getConversationMock.mockResolvedValueOnce({
      id: 42,
      messages: [
        { id: 1, type: "user", content: "已作废的历史需求" },
      ],
      requirements: [{ ...doneReq, status: "active" }],
    });

    renderStage();

    const btn = await screen.findByText("确认并开工");
    expect(btn).toBeEnabled();
    fireEvent.click(btn);

    expect(runMock).toHaveBeenCalledTimes(1);
    expect(runMock).toHaveBeenCalledWith({
      projectId: 7,
      conversationId: 42,
      requirementText: [
        "当前待执行的结构化需求：",
        "1. 登录功能",
        "   验收标准：",
        "   - 支持手机号登录",
      ].join("\n"),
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

  it("hydrates the conversation and requirements after a direct project reload", async () => {
    getConversationMock.mockResolvedValueOnce({
      id: 42,
      project: 7,
      linkedProjectId: 7,
      title: "咖啡项目",
      createdAt: "2026-07-28T00:00:00Z",
      updatedAt: "2026-07-28T00:00:00Z",
      messages: [
        {
          id: 1,
          type: "user",
          content: "P0P4-R15-0728：花香耶加雪菲已上新",
          createdAt: "2026-07-28T00:00:00Z",
        },
      ],
      requirements: [
        {
          id: 10,
          content: "展示三张咖啡豆卡片",
          type: "requirement",
          status: "active",
          deliveryStandards: [{ id: 1, content: "三张卡片可见", order: 1 }],
          createdAt: "2026-07-28T00:00:00Z",
        },
        {
          id: 9,
          content: "旧公告需求",
          type: "requirement",
          status: "passed",
          deliveryStandards: [{ id: 2, content: "旧公告可见", order: 1 }],
          createdAt: "2026-07-27T00:00:00Z",
        },
      ],
    });

    renderStage();

    expect(getConversationMock).toHaveBeenCalledOnce();
    expect(getConversationMock).toHaveBeenCalledWith(42);
    expect(
      await screen.findByText("P0P4-R15-0728：花香耶加雪菲已上新"),
    ).toBeInTheDocument();
    expect(screen.getByText("展示三张咖啡豆卡片")).toBeInTheDocument();
    expect(screen.queryByText("旧公告需求")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "确认并开工" })).toBeEnabled();
  });

  it("refreshes persisted requirement statuses when local history is stale", async () => {
    useChatStreamStore.setState({
      conversation: { ...INITIAL_STATE.conversation, id: 42, status: "idle" },
      requirements: {
        ...INITIAL_STATE.requirements,
        items: [{ ...doneReq, content: "上轮已交付需求" }],
      },
      dialog: {
        ...INITIAL_STATE.dialog,
        messages: [{ id: "old", role: "user", content: "上轮对话", createdAt: 1 }],
      },
    });
    getConversationMock.mockResolvedValueOnce({
      id: 42,
      messages: [
        { id: 2, type: "user", content: "本轮对话", createdAt: "2026-07-28T00:00:00Z" },
      ],
      requirements: [
        {
          id: 1,
          content: "上轮已交付需求",
          type: "requirement",
          status: "passed",
          deliveryStandards: [{ content: "旧标准" }],
        },
        {
          id: 2,
          content: "本轮待执行需求",
          type: "requirement",
          status: "active",
          deliveryStandards: [{ content: "新标准" }],
        },
      ],
    });

    renderStage();

    expect(getConversationMock).toHaveBeenCalledWith(42);
    expect(await screen.findByText("本轮待执行需求")).toBeInTheDocument();
    expect(screen.queryByText("上轮已交付需求")).not.toBeInTheDocument();
  });

  it("blocks launch while persisted requirements are refreshing", () => {
    useChatStreamStore.setState({
      conversation: { ...INITIAL_STATE.conversation, id: 42, status: "idle" },
      requirements: { ...INITIAL_STATE.requirements, items: [doneReq] },
    });

    renderStage();

    const button = screen.getByRole("button", { name: "需求更新中…" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(runMock).not.toHaveBeenCalled();
  });

  it("discards a hydration response after local conversation state changes", async () => {
    let resolveConversation: (value: unknown) => void = () => {};
    getConversationMock.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveConversation = resolve;
      }),
    );
    useChatStreamStore.setState({
      conversation: { ...INITIAL_STATE.conversation, id: 42, status: "idle" },
      requirements: { ...INITIAL_STATE.requirements, items: [doneReq] },
      dialog: {
        ...INITIAL_STATE.dialog,
        messages: [{ id: "old", role: "user", content: "本地基线", createdAt: 1 }],
      },
    });
    renderStage();

    act(() => {
      useChatStreamStore.getState().startSend("本地新消息");
      useChatStreamStore.getState().markDone({});
    });
    await act(async () => {
      resolveConversation({
        id: 42,
        messages: [{ id: 99, type: "user", content: "过期服务端消息" }],
        requirements: [],
      });
      await Promise.resolve();
    });

    expect(screen.getByText("本地新消息")).toBeInTheDocument();
    expect(screen.queryByText("过期服务端消息")).not.toBeInTheDocument();
  });
});
