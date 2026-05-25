import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActScoring } from "./ActScoring";

describe("ActScoring", () => {
  it("shows scoring stream when finalScore is null", () => {
    render(
      <ActScoring scoringStream="aggregating..." finalScore={null} perRequirement={null} />
    );
    expect(screen.getByText(/合议庭 · 评分/)).toBeTruthy();
    expect(screen.getByText(/aggregating/)).toBeTruthy();
  });

  it("shows Scoreboard when finalScore is set", () => {
    render(
      <ActScoring
        scoringStream="x"
        finalScore={87}
        perRequirement={[{ reqId: "r1", passed: true, score: 95 }]}
      />
    );
    expect(screen.getByTestId("scoreboard-value")).toBeTruthy();
  });
});
