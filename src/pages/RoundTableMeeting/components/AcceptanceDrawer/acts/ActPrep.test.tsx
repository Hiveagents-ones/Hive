import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActPrep } from "./ActPrep";

describe("ActPrep", () => {
  it("renders header and three checklist items", () => {
    render(
      <ActPrep
        prepEvents={[
          { label: "playwright", ok: true },
          { label: "service", ok: true },
          { label: "files", ok: false },
        ]}
      />
    );
    expect(screen.getByText(/开场 · 准备/)).toBeTruthy();
    expect(screen.getByTestId("prep-item-playwright").textContent).toMatch(/✓/);
    expect(screen.getByTestId("prep-item-files").textContent).toMatch(/⟳|⏳/);
  });
});
