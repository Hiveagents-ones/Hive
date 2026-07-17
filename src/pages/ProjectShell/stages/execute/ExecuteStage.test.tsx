import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/api/execution", () => ({
  subscribeToExecution: vi.fn(() => () => {}),
}));

import ExecuteStage from "./ExecuteStage";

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
});
