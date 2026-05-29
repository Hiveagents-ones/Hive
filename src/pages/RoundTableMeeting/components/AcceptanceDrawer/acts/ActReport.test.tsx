import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ActReport } from "./ActReport";

describe("ActReport", () => {
  it("shows final score + status + Desk link", () => {
    render(
      <MemoryRouter>
        <ActReport
          finalScore={87.5}
          status="passed"
          perRequirement={null}
          roundId="rid-1"
        />
      </MemoryRouter>
    );
    expect(screen.getByText(/87\.5/)).toBeTruthy();
    expect(screen.getByText(/PASSED/i)).toBeTruthy();
    const cta = screen.getByText(/查看完整报告/) as HTMLAnchorElement;
    expect(cta.getAttribute("href")).toBe("/desk/rid-1");
  });

  it("renders FAILED status when acceptance failed", () => {
    render(
      <MemoryRouter>
        <ActReport
          finalScore={42}
          status="failed"
          perRequirement={null}
          roundId="rid-2"
        />
      </MemoryRouter>
    );
    expect(screen.getByText(/FAILED/i)).toBeTruthy();
  });

  it("renders one PASS/FAIL chip per real requirement, not mock dimensions", () => {
    render(
      <MemoryRouter>
        <ActReport
          finalScore={75}
          status="passed"
          perRequirement={[
            { reqId: "REQ-1", passed: true, score: 1 },
            { reqId: "REQ-2", passed: false, score: 0 },
          ]}
          roundId="rid-3"
        />
      </MemoryRouter>
    );
    expect(screen.getByText(/REQ-1 PASS/)).toBeTruthy();
    expect(screen.getByText(/REQ-2 FAIL/)).toBeTruthy();
    // The old hard-coded mock dimensions must be gone.
    expect(screen.queryByText(/接口/)).toBeNull();
  });
});
