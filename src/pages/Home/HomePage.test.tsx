import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useParams } from "react-router-dom";
import HomePage from "./HomePage";
import * as conversationApi from "@/api/conversation";
import { useChatStreamStore } from "@/pages/HomeV2/store/chatStreamStore";

vi.mock("@/api/conversation", async () => {
  const actual = await vi.importActual<typeof conversationApi>(
    "@/api/conversation",
  );
  return {
    ...actual,
    createConversation: vi.fn(),
  };
});

vi.mock("@/pages/HomeV2/hooks/useChatStream", () => ({
  useChatStream: vi.fn(),
}));

import { useChatStream } from "@/pages/HomeV2/hooks/useChatStream";

function LocationDisplay() {
  const { projectId } = useParams();
  return <div>project-route:{projectId}</div>;
}

function renderHomePage() {
  return render(
    <MemoryRouter initialEntries={["/home-next"]}>
      <Routes>
        <Route path="/home-next" element={<HomePage />} />
        <Route
          path="/project/:projectId"
          element={<LocationDisplay />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("HomePage", () => {
  beforeEach(() => {
    useChatStreamStore.setState({
      conversation: { id: null, status: "idle", error: null },
      projectId: null,
    } as unknown as ReturnType<typeof useChatStreamStore.getState>);
    vi.mocked(useChatStream).mockReturnValue({
      send: vi.fn().mockResolvedValue(undefined),
      status: "idle",
      isSending: false,
    });
  });

  it("renders the four sections' key copy", () => {
    renderHomePage();
    expect(screen.getByText("说出需求，")).toBeInTheDocument();
    expect(screen.getByText("成品")).toBeInTheDocument();
    expect(
      screen.getByText("从需求到上线，约 2~4 小时"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("它们都是这样被做出来的"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("软件，只是这支团队学会的第一件事。"),
    ).toBeInTheDocument();
  });

  it("prefills the hero textarea when a case card's '用这个开头' is clicked", () => {
    renderHomePage();
    const buttons = screen.getAllByText("用这个开头 →");
    fireEvent.click(buttons[0]);
    const textarea = screen.getByPlaceholderText(
      "描述你想要的东西，越具体越好。比如：给我的咖啡店做个官网 / 帮我调研华东地区的包装供应商，出一份比价报告…",
    ) as HTMLTextAreaElement;
    expect(textarea.value).toBe(
      "做一个咖啡店官网，首页展示咖啡菜单（品类、价格、图片，支持分类筛选），支持在线预约座位和下单购物车，并配一个商户管理后台管理菜单和订单。",
    );
  });

  it("submits in order: createConversation -> setConversationId -> send, then navigates by projectId", async () => {
    vi.mocked(conversationApi.createConversation).mockResolvedValue({
      id: 42,
      project: null,
      linkedProjectId: null,
      title: "t",
      messages: [],
      requirements: [],
      createdAt: "",
      updatedAt: "",
    });
    const sendMock = vi.fn().mockImplementation(async () => {
      useChatStreamStore.getState().setProjectId(7);
    });
    vi.mocked(useChatStream).mockReturnValue({
      send: sendMock,
      status: "idle",
      isSending: false,
    });

    renderHomePage();
    const textarea = screen.getByPlaceholderText(
      "描述你想要的东西，越具体越好。比如：给我的咖啡店做个官网 / 帮我调研华东地区的包装供应商，出一份比价报告…",
    );
    fireEvent.change(textarea, { target: { value: "帮我做个网站" } });
    fireEvent.click(screen.getByText("开始"));

    await waitFor(() =>
      expect(conversationApi.createConversation).toHaveBeenCalledWith({
        title: "帮我做个网站",
      }),
    );
    expect(sendMock).toHaveBeenCalledWith("帮我做个网站");
    const callOrder = [
      vi.mocked(conversationApi.createConversation).mock.invocationCallOrder[0],
      sendMock.mock.invocationCallOrder[0],
    ];
    expect(callOrder[0]).toBeLessThan(callOrder[1]);
    expect(useChatStreamStore.getState().conversation.id).toBe(42);
  });

  it("waits for a late project_attached event after send() resolves before navigating", async () => {
    vi.mocked(conversationApi.createConversation).mockResolvedValue({
      id: 43,
      project: null,
      linkedProjectId: null,
      title: "t",
      messages: [],
      requirements: [],
      createdAt: "",
      updatedAt: "",
    });
    // Simulates api/conversation.ts:542-554,623-624: chatStream resolves on
    // 'done' and immediately disconnects, but 'project_attached' can still be
    // in flight — the store field lands a tick later than send()'s promise.
    const sendMock = vi.fn().mockImplementation(async () => {
      setTimeout(() => {
        useChatStreamStore.getState().setProjectId(9);
      }, 20);
    });
    vi.mocked(useChatStream).mockReturnValue({
      send: sendMock,
      status: "idle",
      isSending: false,
    });

    renderHomePage();
    const textarea = screen.getByPlaceholderText(
      "描述你想要的东西，越具体越好。比如：给我的咖啡店做个官网 / 帮我调研华东地区的包装供应商，出一份比价报告…",
    );
    fireEvent.change(textarea, { target: { value: "帮我做个网站" } });
    fireEvent.click(screen.getByText("开始"));

    await waitFor(() =>
      expect(screen.getByText("project-route:9")).toBeInTheDocument(),
    );
  });
});
