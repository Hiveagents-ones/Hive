import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActPrep } from "./ActPrep";

describe("ActPrep", () => {
  it("shows a neutral placeholder (no mock checklist) when no prep events yet", () => {
    render(<ActPrep prepEvents={[]} />);
    expect(screen.getByText("ACT1")).toBeTruthy();
    expect(screen.getByText("准备")).toBeTruthy();
    // The hard-coded mock checklist is gone; empty state is a placeholder.
    expect(screen.getByTestId("prep-placeholder")).toBeTruthy();
    expect(screen.queryByTestId("prep-item-环境初始化")).toBeNull();
  });

  it("renders real prepEvents streamed from the backend", () => {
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
