import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ProcessSteps } from "./ProcessSteps";

describe("ProcessSteps", () => {
  it("renders all 5 step titles", () => {
    render(<ProcessSteps />);
    for (const title of ["说出需求", "明确需求", "团队工作", "自动验收", "交付上线"]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
  });

  it("renders the total time badge", () => {
    render(<ProcessSteps />);
    expect(
      screen.getByText("一般项目从说出需求到上线，约 2~4 小时"),
    ).toBeInTheDocument();
  });

  it("renders per-step notes and times", () => {
    render(<ProcessSteps />);
    expect(screen.getByText("不达标自动返工")).toBeInTheDocument();
    expect(screen.getByText("1~3 小时")).toBeInTheDocument();
  });
});
