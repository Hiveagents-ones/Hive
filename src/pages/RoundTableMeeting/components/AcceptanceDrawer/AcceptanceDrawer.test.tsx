import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { AcceptanceDrawer } from "./AcceptanceDrawer";

vi.mock("./useAcceptanceData", () => ({
  useAcceptanceData: () => ({
    currentAct: 3,
    prepEvents: [],
    codeStream: "",
    apiStream: "",
    uxStream: "",
    uxScreenshots: [],
    currentTool: null,
    scoringStream: "",
    finalScore: null,
    perRequirement: null,
    reportS3Key: null,
    status: "running",
    backfillReady: true,
    backfillError: false,
    reconnecting: false,
  }),
}));

describe("AcceptanceDrawer", () => {
  it("hides the drawer body when open=false", () => {
    render(<AcceptanceDrawer roundId="rid-1" innerRound={1} open={false} />);
    expect(screen.queryByTestId("acceptance-drawer")).toBeNull();
  });

  it("renders progress steps and the current act with no mock content", () => {
    render(<AcceptanceDrawer roundId="rid-1" innerRound={1} open={true} />);
    expect(screen.getByTestId("acceptance-drawer")).toBeTruthy();
    expect(screen.getByTestId("acceptance-progress")).toBeTruthy();
    // currentAct=3 → Act3 (UX). With empty screenshots/tool it shows
    // placeholders, never the old hard-coded mock traces. "UX真人秀" appears
    // both as the progress-bar label and the act header, hence getAllByText.
    expect(screen.getAllByText(/UX真人秀/).length).toBeGreaterThan(0);
    expect(screen.getByText("等待截图...")).toBeTruthy();
    expect(screen.queryByText(/点击登录按钮/)).toBeNull();
  });
});
