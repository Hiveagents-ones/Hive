import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import TrustHeader, { phaseToSegment } from "./TrustHeader";

describe("TrustHeader", () => {
  it("renders round and requirement progress", () => {
    render(
      <TrustHeader
        roundNumber={2}
        passed={3}
        total={5}
        etaText={null}
        phase="executing"
        totalCost={null}
      />,
    );
    expect(screen.getByText("第 2 轮 · 已完成 3/5 项需求")).toBeInTheDocument();
  });

  it("hides the cost row when totalCost is null", () => {
    render(
      <TrustHeader
        roundNumber={1}
        passed={0}
        total={0}
        etaText={null}
        phase="executing"
        totalCost={null}
      />,
    );
    expect(screen.queryByText(/本轮成本/)).not.toBeInTheDocument();
  });

  it("shows round-total cost when provided", () => {
    render(
      <TrustHeader
        roundNumber={1}
        passed={0}
        total={0}
        etaText={null}
        phase="executing"
        totalCost={12.5}
      />,
    );
    expect(screen.getByText("本轮成本 ¥12.50")).toBeInTheDocument();
  });

  it("marks the develop segment current when phase is executing", () => {
    render(
      <TrustHeader
        roundNumber={1}
        passed={0}
        total={0}
        etaText={null}
        phase="executing"
        totalCost={null}
      />,
    );
    expect(screen.getByText("开发").closest("div")).toHaveAttribute("data-state", "current");
    expect(screen.getByText("共识").closest("div")).toHaveAttribute("data-state", "done");
    expect(screen.getByText("验收").closest("div")).toHaveAttribute("data-state", "future");
  });

  it("shows startup label and greys all segments before consensus starts", () => {
    render(
      <TrustHeader
        roundNumber={1}
        passed={0}
        total={0}
        etaText={null}
        phase="queued"
        totalCost={null}
      />,
    );
    expect(screen.getByText("环境启动中")).toBeInTheDocument();
    expect(screen.getByText("共识").closest("div")).toHaveAttribute("data-state", "future");
  });
});

describe("phaseToSegment", () => {
  it("buckets consensus/planning/executing/acceptance/finalizing phases", () => {
    expect(phaseToSegment("consensus_r1")).toBe(0);
    expect(phaseToSegment("planning")).toBe(1);
    expect(phaseToSegment("task_graph_build")).toBe(1);
    expect(phaseToSegment("agents_running")).toBe(2);
    expect(phaseToSegment("acceptance_ux")).toBe(3);
    expect(phaseToSegment("finalizing")).toBe(4);
  });

  it("returns -1 for startup and unknown phases", () => {
    expect(phaseToSegment("queued")).toBe(-1);
    expect(phaseToSegment("ecs_launching")).toBe(-1);
    expect(phaseToSegment("")).toBe(-1);
    expect(phaseToSegment("completed")).toBe(-1);
  });
});
