import { describe, it, expect, beforeAll } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RequirementsLayout } from "./RequirementsLayout";
import type { Requirement } from "./RequirementsLayout";

beforeAll(() => {
  // jsdom 不实现 Element.prototype.scrollTo
  if (!Element.prototype.scrollTo) {
    Element.prototype.scrollTo = () => {};
  }
});

const baseProps = {
  messages: [],
  requirements: [
    { id: "r1", content: "login", type: "需求" as const, isImplicit: false },
    { id: "r2", content: "guess1", type: "需求" as const, isImplicit: true },
  ] satisfies Requirement[],
  // 强制走 V2 布局以渲染需求面板（含三个 tab）
  showPrototypePreview: true,
};

describe("RequirementsLayout team tab", () => {
  it("renders three tabs with counts", () => {
    render(<RequirementsLayout {...baseProps} estimatedRoles={[]} />);
    expect(screen.getByText(/明确提及 1/)).toBeInTheDocument();
    expect(screen.getByText(/猜您想要 1/)).toBeInTheDocument();
    expect(screen.getByText(/团队 0/)).toBeInTheDocument();
  });

  it("disables the team tab when no roles and not loading", () => {
    render(<RequirementsLayout {...baseProps} estimatedRoles={[]} />);
    const teamTab = screen.getByRole("button", { name: /团队/ });
    expect(teamTab).toBeDisabled();
  });

  it("enables the team tab when isTeamEstimating is true", () => {
    render(
      <RequirementsLayout
        {...baseProps}
        estimatedRoles={[]}
        isTeamEstimating
      />,
    );
    const teamTab = screen.getByRole("button", { name: /团队/ });
    expect(teamTab).not.toBeDisabled();
  });

  it("switches active tab when team tab is clicked (with roles)", () => {
    render(
      <RequirementsLayout
        {...baseProps}
        estimatedRoles={[
          {
            name: "前端工程师",
            brief: "搭建页面与交互",
            assignedRequirementIds: ["r1"],
          },
        ]}
      />,
    );
    const teamTab = screen.getByRole("button", { name: /团队 1/ });
    expect(teamTab).not.toBeDisabled();
    fireEvent.click(teamTab);
    expect(screen.getByText("前端工程师")).toBeInTheDocument();
    expect(screen.getByText("搭建页面与交互")).toBeInTheDocument();
  });

  it("shows error message when teamEstimateError is set", () => {
    render(
      <RequirementsLayout
        {...baseProps}
        estimatedRoles={[]}
        teamEstimateError="LLM timeout"
      />,
    );
    const teamTab = screen.getByRole("button", { name: /团队/ });
    fireEvent.click(teamTab);
    expect(screen.getByText(/团队估算失败/)).toBeInTheDocument();
  });
});
