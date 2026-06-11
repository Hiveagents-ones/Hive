import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { AcceptanceDrawer } from "./AcceptanceDrawer";
import styles from "./AcceptanceDrawer.module.css";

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
  it("stays mounted but collapsed when open=false", () => {
    const { container } = render(
      <AcceptanceDrawer roundId="rid-1" innerRound={1} open={false} />,
    );
    // Since 835ca73 (验收抽屉自动展开) the drawer stays mounted while closed so
    // its auto-open listener can fire; the collapsed state is conveyed by the
    // wrapperClosed modifier on the root element, not by unmounting.
    expect(screen.getByTestId("acceptance-drawer")).toBeTruthy();
    expect(container.firstChild).toHaveClass(styles.wrapperClosed);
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

  it("clicking a past act tab reviews it; future acts stay locked", () => {
    render(<AcceptanceDrawer roundId="rid-2" innerRound={1} open={true} />);
    // currentAct=3 → 点第2幕回看,应渲染双线作战的空态
    fireEvent.click(screen.getByTestId("progress-step-2"));
    expect(screen.getByText(/等待代码审查启动/)).toBeTruthy();
    // 点第5幕(未来)不应切换 — 仍停留在第2幕
    fireEvent.click(screen.getByTestId("progress-step-5"));
    expect(screen.getByText(/等待代码审查启动/)).toBeTruthy();
    // 点回当前幕(3)恢复跟随
    fireEvent.click(screen.getByTestId("progress-step-3"));
    expect(screen.getByText("等待截图...")).toBeTruthy();
  });
});
