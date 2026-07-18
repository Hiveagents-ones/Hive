import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import ActivityFeed from "./ActivityFeed";
import type { Milestone } from "./milestones";

const baseMilestone: Milestone = {
  key: "m1",
  agentName: "前端 Agent",
  text: "产出了 App.tsx",
  tone: "done",
  at: Date.now(),
  fileName: "App.tsx",
};

describe("ActivityFeed / ActivityRow", () => {
  it("renders the artifact chip when the milestone has a fileName", () => {
    render(<ActivityFeed milestones={[baseMilestone]} />);
    expect(screen.getByText("App.tsx")).toBeInTheDocument();
  });

  it("does not render a chip when fileName is absent", () => {
    const { fileName: _fileName, ...rest } = baseMilestone;
    render(<ActivityFeed milestones={[{ ...rest, key: "m2" }]} />);
    expect(screen.queryByText("App.tsx")).not.toBeInTheDocument();
  });

  it("renders the per-agent cost badge when agentCosts has a matching entry", () => {
    render(
      <ActivityFeed
        milestones={[baseMilestone]}
        agentCosts={{ "前端 Agent": 3.2 }}
      />,
    );
    expect(screen.getByText("¥3.20")).toBeInTheDocument();
  });

  it("does not render a cost badge when the agent is missing from agentCosts", () => {
    render(<ActivityFeed milestones={[baseMilestone]} agentCosts={{}} />);
    expect(screen.queryByText(/¥/)).not.toBeInTheDocument();
  });

  it("does not render a cost badge when agentCosts is omitted entirely", () => {
    render(<ActivityFeed milestones={[baseMilestone]} />);
    expect(screen.queryByText(/¥/)).not.toBeInTheDocument();
  });
});
