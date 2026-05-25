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
          roundId="rid-1"
        />
      </MemoryRouter>
    );
    expect(screen.getByText(/87\.5/)).toBeTruthy();
    expect(screen.getByText(/PASSED/i)).toBeTruthy();
    const cta = screen.getByText(/查看完整报告/) as HTMLAnchorElement;
    expect(cta.getAttribute("href")).toBe("/desk/rid-1");
  });

  it("renders FAILED status in red", () => {
    render(
      <MemoryRouter>
        <ActReport finalScore={42} status="failed" roundId="rid-2" />
      </MemoryRouter>
    );
    expect(screen.getByText(/FAILED/i)).toBeTruthy();
  });
});
