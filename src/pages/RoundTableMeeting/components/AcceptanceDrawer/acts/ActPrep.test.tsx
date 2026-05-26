import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActPrep } from "./ActPrep";

describe("ActPrep", () => {
  it("renders header and checklist items with mock data when empty", () => {
    render(<ActPrep prepEvents={[]} />);
    expect(screen.getByText("ACT1")).toBeTruthy();
    expect(screen.getByText("准备")).toBeTruthy();
    // mock data has 6 items, so at least a few should render
    expect(screen.getByTestId("prep-item-环境初始化")).toBeTruthy();
    expect(screen.getByTestId("prep-item-依赖安装")).toBeTruthy();
  });

  it("renders provided prepEvents", () => {
    render(
      <ActPrep
        prepEvents={[
          { title: "playwright", desc: "browser ready", ok: true },
          { title: "service", desc: "starting...", ok: false },
        ]}
      />,
    );
    expect(screen.getByTestId("prep-item-playwright")).toBeTruthy();
    expect(screen.getByTestId("prep-item-service")).toBeTruthy();
    expect(screen.getByText("browser ready")).toBeTruthy();
    expect(screen.getByText("starting...")).toBeTruthy();
  });
});
