import { describe, it, expect, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { Scoreboard } from "./Scoreboard";

describe("Scoreboard", () => {
  it("renders 0 initially, animates to final score", () => {
    vi.useFakeTimers();
    render(
      <Scoreboard
        finalScore={87.5}
        perRequirement={[
          { reqId: "r1", passed: true, score: 95 },
          { reqId: "r2", passed: false, score: 42 },
        ]}
      />
    );
    // Initial 0
    expect(screen.getByTestId("scoreboard-value").textContent).toBe("0");
    act(() => { vi.advanceTimersByTime(1200); });
    expect(screen.getByTestId("scoreboard-value").textContent).toMatch(/87|88/);
    vi.useRealTimers();
  });

  it("renders per_req pills with pass/fail color", () => {
    render(
      <Scoreboard
        finalScore={87}
        perRequirement={[
          { reqId: "r1", passed: true, score: 95 },
          { reqId: "r2", passed: false, score: 42 },
        ]}
      />
    );
    expect(screen.getByTestId("req-pill-r1").className).toMatch(/pass/i);
    expect(screen.getByTestId("req-pill-r2").className).toMatch(/fail/i);
  });
});
