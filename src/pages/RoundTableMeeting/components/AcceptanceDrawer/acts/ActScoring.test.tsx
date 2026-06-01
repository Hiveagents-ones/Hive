import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActScoring } from "./ActScoring";

describe("ActScoring", () => {
  it("shows the real scoring stream while deliberating (no mock deliberation lines)", () => {
    render(
      <ActScoring
        scoringStream="正在核对番茄钟倒计时需求"
        finalScore={null}
        perRequirement={null}
        status="running"
      />,
    );
    expect(screen.getByText(/合议庭 · 评分/)).toBeTruthy();
    expect(screen.getByText("正在核对番茄钟倒计时需求")).toBeTruthy();
    // Old hard-coded deliberation lines must be gone.
    expect(screen.queryByText(/XSS 防护/)).toBeNull();
    expect(screen.queryByText(/首屏加载时间/)).toBeNull();
  });

  it("renders real per-requirement modules and a status-driven grade (not always EXCELLENT)", () => {
    render(
      <ActScoring
        scoringStream=""
        finalScore={64}
        perRequirement={[
          { reqId: "倒计时", passed: true, score: 90 },
          { reqId: "模式切换", passed: false, score: 40 },
        ]}
        status="failed"
      />,
    );
    expect(screen.getAllByText("倒计时").length).toBeGreaterThan(0);
    expect(screen.getAllByText("模式切换").length).toBeGreaterThan(0);
    expect(screen.getByText("FAILED")).toBeTruthy();
    // The old fixed grade + mock module names must be gone.
    expect(screen.queryByText("EXCELLENT")).toBeNull();
    expect(screen.queryByText("UI 一致性")).toBeNull();
    expect(screen.queryByText("无障碍访问")).toBeNull();
  });
});
