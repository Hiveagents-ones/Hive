import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/api/project", () => ({
  getProjects: vi.fn(),
}));

import { getProjects } from "@/api/project";
import type { ProjectListItem } from "@/api/types";
import ProjectsPage from "./ProjectsPage";

function makeProject(overrides: Partial<ProjectListItem>): ProjectListItem {
  return {
    id: 1,
    name: "咖啡店官网",
    status: "in_progress",
    phase: "working",
    mainConversation: null,
    memberCount: 3,
    progress: 40,
    totalCost: 1.2,
    artifactType: "web",
    deploymentTopology: "static",
    latestExecutionRoundId: null,
    executionSnapshot: null,
    createdAt: "2026-07-01T00:00:00Z",
    ...overrides,
  };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/projects"]}>
      <ProjectsPage />
    </MemoryRouter>,
  );
}

describe("ProjectsPage", () => {
  it("renders project rows with name and phase tag", async () => {
    vi.mocked(getProjects).mockResolvedValue([
      makeProject({ id: 1, name: "咖啡店官网", phase: "working", status: "in_progress" }),
      makeProject({ id: 2, name: "行研报告站", phase: "conversation", status: "draft" }),
    ]);

    renderPage();

    await waitFor(() => expect(screen.getByText("咖啡店官网")).toBeInTheDocument());
    expect(screen.getByText("行研报告站")).toBeInTheDocument();
    expect(screen.getByText("团队开工")).toBeInTheDocument();
    expect(screen.getByText("确认方向")).toBeInTheDocument();
  });

  it("shows the completed tag for completed status regardless of phase", async () => {
    vi.mocked(getProjects).mockResolvedValue([
      makeProject({ id: 3, name: "已完成项目", phase: "working", status: "completed" }),
    ]);

    renderPage();

    await waitFor(() => expect(screen.getByText("已完成项目")).toBeInTheDocument());
    expect(screen.getByText("已交付")).toBeInTheDocument();
  });

  it("shows a waiting-confirmation badge when the round is paused on a user gate", async () => {
    vi.mocked(getProjects).mockResolvedValue([
      makeProject({
        id: 4,
        name: "等待确认的项目",
        executionSnapshot: {
          executionRoundId: "r-4",
          roundNumber: 2,
          status: "waiting_user",
          startedAt: null,
          completedAt: null,
          durationSeconds: null,
          summary: "",
          totalTokens: 0,
          totalCostUsd: "0",
          totalLlmCalls: 0,
          progress: null,
          executionRecords: [],
          timelineEvents: [],
          artifacts: [],
          agentSelections: [],
          capturedAt: null,
        },
      }),
    ]);

    renderPage();

    await waitFor(() => expect(screen.getByText("等待确认的项目")).toBeInTheDocument());
    expect(screen.getByText("等待确认")).toBeInTheDocument();
  });

  it("does not show the waiting-confirmation badge for a running round", async () => {
    vi.mocked(getProjects).mockResolvedValue([
      makeProject({ id: 5, name: "运行中的项目" }),
    ]);

    renderPage();

    await waitFor(() => expect(screen.getByText("运行中的项目")).toBeInTheDocument());
    expect(screen.queryByText("等待确认")).not.toBeInTheDocument();
  });

  it("shows empty state copy when there are no projects", async () => {
    vi.mocked(getProjects).mockResolvedValue([]);

    renderPage();

    await waitFor(() =>
      expect(
        screen.getByText("还没有项目——说出你的需求，开始第一个 →"),
      ).toBeInTheDocument(),
    );
  });

  it("shows a retry state when the fetch fails", async () => {
    vi.mocked(getProjects).mockRejectedValueOnce(new Error("网络错误"));

    renderPage();

    await waitFor(() => expect(screen.getByText("网络错误")).toBeInTheDocument());
    expect(screen.getByRole("button", { name: "重试" })).toBeInTheDocument();
  });
});
