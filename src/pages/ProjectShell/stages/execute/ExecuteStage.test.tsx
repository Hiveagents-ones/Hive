import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/api/execution", () => ({
  subscribeToExecution: vi.fn(() => () => {}),
  getExecutionStatus: vi.fn(() => Promise.resolve({ roundNumber: 1, progress: null })),
  getExecutionRound: vi.fn(() =>
    Promise.resolve({ status: "running", user_gate: null }),
  ),
  getAgentUsage: vi.fn(() => Promise.reject(new Error("no usage endpoint"))),
  getExecutionArtifacts: vi.fn(() => Promise.resolve([])),
  postUserGateReply: vi.fn(() => Promise.resolve({})),
}));

vi.mock("@/api/collab", () => ({
  listCollaborations: vi.fn(() => Promise.resolve([])),
}));

import ExecuteStage, { formatEta, formatRelativeTime } from "./ExecuteStage";
import { subscribeToExecution, getExecutionStatus, getAgentUsage, getExecutionArtifacts } from "@/api/execution";
import { listCollaborations } from "@/api/collab";
import { useLifecycleStore } from "../../store/lifecycleStore";

type SubscribeHandlers = Parameters<typeof subscribeToExecution>[1];

function renderStage(etaSeconds: number | null = null) {
  return render(
    <MemoryRouter>
      <ExecuteStage roundId="r-1" projectId="7" etaSeconds={etaSeconds} />
    </MemoryRouter>,
  );
}

describe("ExecuteStage", () => {
  it("renders calm state by default", () => {
    localStorage.removeItem("project-shell:execute-expanded");
    renderStage();
    expect(screen.getByText("AI 团队工作中")).toBeInTheDocument();
    expect(screen.getByText(/可以关闭页面/)).toBeInTheDocument();
    expect(screen.queryByText("团队动态")).not.toBeInTheDocument();
  });

  it("expands to feed view on toggle and persists preference", () => {
    localStorage.removeItem("project-shell:execute-expanded");
    renderStage();
    fireEvent.click(screen.getByText(/看看团队在干嘛/));
    expect(screen.getByText("团队动态")).toBeInTheDocument();
    expect(localStorage.getItem("project-shell:execute-expanded")).toBe("1");
  });

  it("keeps the meaningful stage phase when transient activity tags arrive", () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    renderStage();
    const handlers = vi.mocked(subscribeToExecution).mock.calls.at(-1)![1] as SubscribeHandlers;
    act(() => {
      handlers.onProgress?.({
        executionRoundId: "r-1", status: "running", phase: "executing",
        currentAgent: "", currentTask: "", progressPercent: 30,
        completedTasks: 1, totalTasks: 3, message: "",
      });
    });
    expect(screen.getByText("开发").closest("div")).toHaveAttribute("data-state", "current");
    act(() => {
      handlers.onProgress?.({
        executionRoundId: "r-1", status: "running", phase: "cli_activity",
        currentAgent: "", currentTask: "", progressPercent: 31,
        completedTasks: 1, totalTasks: 3, message: "",
      });
    });
    // transient tag must NOT knock the track back to the all-grey startup state
    expect(screen.getByText("开发").closest("div")).toHaveAttribute("data-state", "current");
    expect(screen.queryByText("环境启动中")).not.toBeInTheDocument();
  });

  it("wires a named ExecutionHandlers callback to milestone push and lifecycle stage advance", () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    const applySpy = vi.spyOn(useLifecycleStore, "applyExecutionEvent");
    const subscribeMock = vi.mocked(subscribeToExecution);

    renderStage();

    const lastCall = subscribeMock.mock.calls[subscribeMock.mock.calls.length - 1];
    const handlers = lastCall[1] as SubscribeHandlers;
    act(() => {
      handlers.onAgentStart?.({
        executionRoundId: "r-1",
        agentName: "前端 Agent",
        task: "构建组件",
      });
    });

    expect(screen.getAllByText(/前端 Agent/).length).toBeGreaterThan(0);
    expect(screen.getByText(/开始:构建组件/)).toBeInTheDocument();
    expect(applySpy).toHaveBeenCalledWith("agent_started");

    applySpy.mockRestore();
  });

  it("forwards the agent event's task text into the rendered milestone detail", () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    renderStage();
    const handlers = vi.mocked(subscribeToExecution).mock.calls.at(-1)![1] as SubscribeHandlers;
    act(() => {
      handlers.onAgentComplete?.({
        executionRoundId: "r-1",
        agentName: "后端 Agent",
        task: "实现登录接口",
      });
    });

    expect(screen.getByText(/后端 Agent 完成了:实现登录接口/)).toBeInTheDocument();
  });

  it("renders an artifact_created event as a file-name chip row", () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    renderStage();
    const handlers = vi.mocked(subscribeToExecution).mock.calls.at(-1)![1] as SubscribeHandlers;
    act(() => {
      handlers.onArtifactCreated?.({
        executionRoundId: "r-1",
        artifactType: "code",
        filePath: "src/App.tsx",
        fileName: "App.tsx",
        language: "tsx",
        sizeBytes: 100,
        generatedBy: "前端 Agent",
      });
    });

    expect(screen.getByText(/前端 Agent 产出了 App\.tsx/)).toBeInTheDocument();
  });

  it("reloads lifecycle when round_completed arrives", async () => {
    const loadSpy = vi
      .spyOn(useLifecycleStore, "load")
      .mockResolvedValue(undefined);
    renderStage();
    const handlers = vi.mocked(subscribeToExecution).mock.calls.at(-1)![1] as SubscribeHandlers;
    act(() => {
      handlers.onRoundCompleted?.({
        executionRoundId: "r-1",
        roundNumber: 1,
        status: "completed",
        totalRequirements: 5,
        passedRequirements: 5,
        failedRequirements: 0,
        summary: "",
      });
    });
    expect(loadSpy).toHaveBeenCalledWith("7");
    loadSpy.mockRestore();
  });

  it("reloads lifecycle when delivery_ready arrives", async () => {
    const loadSpy = vi
      .spyOn(useLifecycleStore, "load")
      .mockResolvedValue(undefined);
    renderStage();
    const handlers = vi.mocked(subscribeToExecution).mock.calls.at(-1)![1] as SubscribeHandlers;
    act(() => {
      handlers.onDeliveryReady?.({ executionRoundId: "r-1", projectId: "7" });
    });
    expect(loadSpy).toHaveBeenCalledWith("7");
    loadSpy.mockRestore();
  });

  it("renders a live roundtable card in expanded view on collaboration_message", () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    renderStage();
    const handlers = vi.mocked(subscribeToExecution).mock.calls.at(-1)![1] as SubscribeHandlers;
    act(() => {
      handlers.onCollaborationMessage?.({
        executionRoundId: "r-1",
        senderAgentId: "a1",
        senderRole: "前端",
        msgType: "broadcast",
        content: "讨论菜单区移动端布局",
      });
    });

    expect(screen.getByText(/圆桌会议进行中/)).toBeInTheDocument();
    // card-structured viewpoints render the speaker and body as separate nodes
    expect(screen.getAllByText("前端").length).toBeGreaterThan(0);
    expect(screen.getByText(/讨论菜单区移动端布局/)).toBeInTheDocument();
    const listenLink = screen.getByText("旁听全程 →");
    expect(listenLink.closest("a")).toHaveAttribute("href", "/project/7/replay");
  });

  it("renders entry cards linking to worktree, replay and files subpages", () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    renderStage();
    const workTree = screen.getByText("工作树");
    const logs = screen.getByText("完整日志");
    const files = screen.getByText("产出文件");
    expect(workTree.closest("a")).toHaveAttribute("href", "/project/7/worktree");
    expect(logs.closest("a")).toHaveAttribute("href", "/project/7/replay");
    expect(files.closest("a")).toHaveAttribute("href", "/project/7/files");
  });

  it("shows eta copy in calm state when etaSeconds is provided", () => {
    localStorage.removeItem("project-shell:execute-expanded");
    renderStage(7200);
    expect(screen.getByText(/预计 2 小时后完成/)).toBeInTheDocument();
  });

  it("renders TrustHeader with round/requirement progress from getExecutionStatus seed", async () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    vi.mocked(getExecutionStatus).mockResolvedValueOnce({
      id: "r-1",
      status: "running",
      roundNumber: 3,
      startedAt: null,
      completedAt: null,
      durationSeconds: null,
      summary: "",
      errorMessage: "",
      usage: { totalTokens: 0, totalCostUsd: 0, totalLlmCalls: 0 },
      progress: {
        currentPhase: "executing",
        currentAgent: "",
        currentTask: "",
        progressPercent: 40,
        completedTasks: 2,
        totalTasks: 5,
        completedRequirements: 2,
        totalRequirements: 5,
        lastEvent: "",
        lastEventData: {},
        updatedAt: "",
      },
    });
    renderStage();
    expect(await screen.findByText("第 3 轮 · 已完成 2/5 项需求")).toBeInTheDocument();
    expect(screen.getByText("开发").closest("div")).toHaveAttribute("data-state", "current");
  });

  it("shows the round-total cost row when getAgentUsage resolves", async () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    vi.mocked(getAgentUsage).mockResolvedValueOnce({
      agents: [{ agent_name: "前端 Agent", total_tokens: 1000, cost: 3.2 }],
      round_total_cost: 8.4,
    });
    renderStage();
    expect(await screen.findByText("本轮成本 ¥8.40")).toBeInTheDocument();
  });

  it("hides the cost row when getAgentUsage fails", async () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    vi.mocked(getAgentUsage).mockRejectedValueOnce(new Error("no usage"));
    renderStage();
    await screen.findByText("团队动态");
    expect(screen.queryByText(/本轮成本/)).not.toBeInTheDocument();
  });

  it("merges backfilled artifacts/collaborations into an empty feed", async () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    vi.mocked(getExecutionArtifacts).mockResolvedValueOnce([
      {
        id: "a1",
        execution_round: "r-1",
        artifact_type: "code",
        file_path: "src/App.tsx",
        file_name: "App.tsx",
        language: "tsx",
        content_hash: "",
        size_bytes: 10,
        s3_key: "",
        storage_type: "database",
        download_url: null,
        generated_by_agent: null,
        generated_by_agent_name: null,
        created_at: "2026-07-18T01:00:00.000Z",
        updated_at: "",
        author_agent_name: "前端 Agent",
      },
    ] as never);
    // Both ExecuteStage's own backfill fetch and RoundtableCard's fetch call
    // listCollaborations independently, so use a non-once resolution to
    // satisfy every call rather than just the first.
    vi.mocked(listCollaborations).mockResolvedValue([
      {
        id: 1,
        content: "采用 REST 而非 GraphQL",
        tag: "decision",
        agentNo: "后端 Agent",
        innerRoundNumber: 1,
        createdAt: "2026-07-18T02:00:00.000Z",
      },
    ]);
    renderStage();
    expect(await screen.findByText("产出了 App.tsx")).toBeInTheDocument();
    expect(await screen.findByText(/达成决策/)).toBeInTheDocument();
  });

  it("does not merge backfill once realtime events have already populated the feed", async () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    vi.mocked(getExecutionArtifacts).mockResolvedValueOnce([
      {
        id: "a1",
        execution_round: "r-1",
        artifact_type: "code",
        file_path: "src/App.tsx",
        file_name: "App.tsx",
        language: "tsx",
        content_hash: "",
        size_bytes: 10,
        s3_key: "",
        storage_type: "database",
        download_url: null,
        generated_by_agent: null,
        generated_by_agent_name: null,
        created_at: "2026-07-18T01:00:00.000Z",
        updated_at: "",
        author_agent_name: "前端 Agent",
      },
    ] as never);

    renderStage();
    const handlers = vi.mocked(subscribeToExecution).mock.calls.at(-1)![1] as SubscribeHandlers;
    act(() => {
      handlers.onAgentStart?.({
        executionRoundId: "r-1",
        agentName: "前端 Agent",
        task: "构建组件",
      });
    });

    await screen.findByText(/前端 Agent 开始:构建组件/);
    expect(screen.queryByText("产出了 App.tsx")).not.toBeInTheDocument();
  });

  it("hydrates a pending user gate from the round detail after reload", async () => {
    const { getExecutionRound } = await import("@/api/execution");
    vi.mocked(getExecutionRound).mockResolvedValueOnce({
      status: "waiting_user",
      user_gate: {
        question: "要采用方案 A 吗?",
        agent_id: "builder-1",
        task_id: "t-9",
        request_id: "req-abc",
        requested_at: "2026-07-26T00:00:00Z",
      },
    } as never);

    renderStage();
    await screen.findByText("要采用方案 A 吗?");
    expect(
      screen.getByText(/执行环境按实际规格与时长计费/),
    ).toBeInTheDocument();
  });

  it("renders the orchestrator gate owner as a user-facing AA name", () => {
    renderStage();
    const handlers = vi.mocked(subscribeToExecution).mock.calls.at(-1)![1] as SubscribeHandlers;

    act(() => {
      handlers.onUserGateRequest?.({
        executionRoundId: "r-1",
        question: "允许开始修改吗?",
        agentId: "orchestrator",
        agentName: "orchestrator",
        taskId: "task-1",
        requestId: "request-1",
      });
    });

    expect(screen.getByText("允许开始修改吗?")).toBeInTheDocument();
    expect(screen.getByText("AA 主持人")).toBeInTheDocument();
    expect(screen.queryByText("orchestrator")).not.toBeInTheDocument();
  });

  it("drops the gate card when the reply fails because the gate went stale", async () => {
    const { getExecutionRound, postUserGateReply } = await import("@/api/execution");
    vi.mocked(getExecutionRound).mockResolvedValueOnce({
      status: "waiting_user",
      user_gate: {
        question: "过期的确认?",
        agent_id: "a", task_id: "t", request_id: "r",
        requested_at: "2026-07-26T00:00:00Z",
      },
    } as never);
    vi.mocked(postUserGateReply).mockRejectedValueOnce(new Error("400"));
    // Status re-check after the failed reply: round moved on.
    vi.mocked(getExecutionRound).mockResolvedValueOnce({
      status: "cancelled", user_gate: null,
    } as never);

    renderStage();
    await screen.findByText("过期的确认?");
    fireEvent.click(screen.getByText("确认"));
    await waitFor(() =>
      expect(screen.queryByText("过期的确认?")).not.toBeInTheDocument(),
    );
    expect(screen.queryByText("提交失败，请重试")).not.toBeInTheDocument();
  });

  it("shows a retryable error when the reply fails but the gate is still live", async () => {
    const { getExecutionRound, postUserGateReply } = await import("@/api/execution");
    const gateRound = {
      status: "waiting_user",
      user_gate: {
        question: "还在等的确认?",
        agent_id: "a", task_id: "t", request_id: "r",
        requested_at: "2026-07-26T00:00:00Z",
      },
    } as never;
    vi.mocked(getExecutionRound).mockResolvedValue(gateRound);
    vi.mocked(postUserGateReply).mockRejectedValueOnce(new Error("network"));

    renderStage();
    await screen.findByText("还在等的确认?");
    fireEvent.click(screen.getByText("确认"));
    await screen.findByText("提交失败，请重试");
    expect(screen.getByText("还在等的确认?")).toBeInTheDocument();
    expect(screen.getByText("确认")).not.toBeDisabled();
  });
});

describe("formatEta", () => {
  it("returns null when etaSeconds is null", () => {
    expect(formatEta(null)).toBeNull();
  });

  it("returns within-1-hour copy when under an hour", () => {
    expect(formatEta(1800)).toBe("预计 1 小时内完成");
  });

  it("rounds up to the nearest hour otherwise", () => {
    expect(formatEta(2.4 * 3600)).toBe("预计 3 小时后完成");
  });
});

describe("formatRelativeTime", () => {
  it("returns '刚刚' for events within 30 seconds", () => {
    const now = 1000000;
    const at = now - 30 * 1000;
    expect(formatRelativeTime(at, now)).toBe("刚刚");
  });

  it("returns minutes for events between 1 and 60 minutes ago", () => {
    const now = 1000000;
    const at = now - 5 * 60 * 1000;
    expect(formatRelativeTime(at, now)).toBe("5 分钟前");
  });

  it("returns hours for events 60+ minutes ago", () => {
    const now = 1000000;
    const at = now - 3 * 60 * 60 * 1000;
    expect(formatRelativeTime(at, now)).toBe("3 小时前");
  });
});
