import { describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/api/execution", () => ({
  subscribeToExecution: vi.fn(() => () => {}),
}));

import ExecuteStage from "./ExecuteStage";
import { subscribeToExecution } from "@/api/execution";
import { useLifecycleStore } from "../../store/lifecycleStore";

type SubscribeHandlers = Parameters<typeof subscribeToExecution>[1];

function renderStage() {
  return render(
    <MemoryRouter>
      <ExecuteStage roundId="r-1" />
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
});
