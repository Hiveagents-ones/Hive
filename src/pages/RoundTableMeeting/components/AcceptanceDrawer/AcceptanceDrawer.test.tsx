import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AcceptanceDrawer } from "./AcceptanceDrawer";

vi.mock("./useAcceptanceData", () => ({
  useAcceptanceData: () => ({
    currentAct: 3,
    prepEvents: [],
    codeStream: "",
    apiStream: "",
    uxStream: "playing",
    uxScreenshots: [],
    currentTool: null,
    scoringStream: "",
    finalScore: null,
    perRequirement: null,
    reportS3Key: null,
    status: "running",
    backfillReady: true,
    reconnecting: false,
  }),
}));

describe("AcceptanceDrawer", () => {
  it("renders nothing when open=false", () => {
    const { container } = render(
      <AcceptanceDrawer roundId="rid-1" innerRound={1} open={false} />,
    );
    expect(container.firstChild).toBeNull();
  });

  it("renders pull-tab and progress dots when open=true", () => {
    render(<AcceptanceDrawer roundId="rid-1" innerRound={1} open={true} />);
    expect(screen.getByTestId("acceptance-drawer")).toBeTruthy();
    expect(screen.getByTestId("acceptance-progress-dots")).toBeTruthy();
    expect(screen.getByText(/验收进行中/)).toBeTruthy();
  });
});
