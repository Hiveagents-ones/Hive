import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const navigateSpy = vi.fn();

vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => navigateSpy,
  };
});

import SubpageChrome from "./SubpageChrome";

function renderChrome(children = <div>内容</div>, right?: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={["/project/7/worktree"]}>
      <Routes>
        <Route
          path="/project/:projectId/worktree"
          element={
            <SubpageChrome title="工作树" right={right}>
              {children}
            </SubpageChrome>
          }
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("SubpageChrome", () => {
  it("renders logo, breadcrumb title and children", () => {
    renderChrome();
    expect(screen.getByText("ONES")).toBeInTheDocument();
    expect(screen.getByText(/团队围观/)).toBeInTheDocument();
    expect(screen.getByText("工作树")).toBeInTheDocument();
    expect(screen.getByText("内容")).toBeInTheDocument();
  });

  it("navigates back to project shell on breadcrumb click", () => {
    renderChrome();
    fireEvent.click(screen.getByText(/团队围观/));
    expect(navigateSpy).toHaveBeenCalledWith("/project/7");
  });

  it("renders right slot when provided", () => {
    renderChrome(<div>内容</div>, <span>操作</span>);
    expect(screen.getByText("操作")).toBeInTheDocument();
  });
});
