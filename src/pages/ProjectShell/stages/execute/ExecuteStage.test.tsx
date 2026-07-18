import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/api/execution", () => ({
  subscribeToExecution: vi.fn(() => () => {}),
  getExecutionStatus: vi.fn(() => Promise.resolve({ progress: null })),
}));

import ExecuteStage, { formatEta, formatRelativeTime } from "./ExecuteStage";
import { subscribeToExecution } from "@/api/execution";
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
    expect(screen.getByText(/开始工作/)).toBeInTheDocument();
    expect(applySpy).toHaveBeenCalledWith("agent_started");

    applySpy.mockRestore();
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

    expect(screen.getByText("圆桌协作进行中")).toBeInTheDocument();
    expect(screen.getByText(/前端 正在发言/)).toBeInTheDocument();
    const listenSpan = screen.getByText("旁听全程 →");
    expect(listenSpan.closest("a")).toBeNull();
    expect(listenSpan).toHaveAttribute("title", "新版圆桌视图开发中");
  });

  it("renders disabled drawer links for roundtable and worktree", () => {
    localStorage.setItem("project-shell:execute-expanded", "1");
    renderStage();
    const roundtableSpan = screen.getByText("旁听圆桌");
    const workTreeSpan = screen.getByText("工作树");
    expect(roundtableSpan.closest("a")).toBeNull();
    expect(workTreeSpan.closest("a")).toBeNull();
    expect(roundtableSpan).toHaveAttribute("title", "新版圆桌视图开发中");
    expect(workTreeSpan).toHaveAttribute("title", "新版圆桌视图开发中");
  });

  it("shows eta copy in calm state when etaSeconds is provided", () => {
    localStorage.removeItem("project-shell:execute-expanded");
    renderStage(7200);
    expect(screen.getByText(/预计 2 小时后完成/)).toBeInTheDocument();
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
