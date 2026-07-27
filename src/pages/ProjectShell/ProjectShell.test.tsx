import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("@/api/lifecycle", () => ({
  getProjectLifecycle: vi.fn().mockResolvedValue({
    projectId: 7, stage: "execute", status: "in_progress", phase: "working",
    progress: 40, conversationId: 3,
    round: { id: "r-1", status: "running", executionPhase: "agents_running",
      roundNumber: 1, startedAt: null, completedAt: null,
      passedRequirements: 0, totalRequirements: 5 },
    previewUrl: null,
    etaSeconds: null,
    artifactType: "web",
  }),
}));

// Stub the lazy clarify stage so the "继续迭代" re-entry test does not pull in
// the full chat-stream dependency tree.
vi.mock("./stages/clarify/ClarifyStage", () => ({
  default: () => <div>澄清阶段占位</div>,
}));

// ProjectShell only owns stage selection and prop wiring. Keep its tests
// deterministic instead of waiting for the full lazy ExecuteStage graph.
vi.mock("./stages/execute/ExecuteStage", () => ({
  default: ({ roundNumber }: { roundNumber?: number | null }) => (
    <div>
      <span>AI 团队工作中</span>
      {typeof roundNumber === "number" && roundNumber > 0 && (
        <span>
          {roundNumber > 1
            ? `第 ${roundNumber} 轮 · 增量`
            : `第 ${roundNumber} 轮`}
        </span>
      )}
    </div>
  ),
}));

vi.mock("@/api/execution", () => ({
  subscribeToExecution: vi.fn(() => () => {}),
  getExecutionStatus: vi.fn(() => Promise.resolve({ roundNumber: 0, progress: null })),
  getExecutionRound: vi.fn(() =>
    Promise.resolve({ status: "running", user_gate: null }),
  ),
  getAgentUsage: vi.fn(() => Promise.reject(new Error("no usage endpoint"))),
  getExecutionArtifacts: vi.fn(() => Promise.resolve([])),
  postUserGateReply: vi.fn(() => Promise.resolve({})),
}));

vi.mock("@/api/collab", () => ({
  listCollaborations: vi.fn(() => Promise.resolve([])),
}));

import { getProjectLifecycle, type ProjectLifecycle } from "@/api/lifecycle";
import ProjectShell from "./ProjectShell";

const mockLifecycle: ProjectLifecycle = {
  projectId: 7, stage: "execute", status: "in_progress", phase: "working",
  progress: 40, conversationId: 3,
  round: { id: "r-1", status: "running", executionPhase: "agents_running",
    roundNumber: 1, startedAt: null, completedAt: null,
    passedRequirements: 0, totalRequirements: 5 },
  previewUrl: null,
  etaSeconds: null,
  artifactType: "web",
};

describe("ProjectShell", () => {
  it("loads lifecycle and renders ExecuteStage for execute stage", async () => {
    render(
      <MemoryRouter initialEntries={["/project/7"]}>
        <Routes>
          <Route path="/project/:projectId" element={<ProjectShell />} />
        </Routes>
      </MemoryRouter>,
    );
    await waitFor(() =>
      expect(screen.getByText("AI 团队工作中")).toBeInTheDocument(),
    );
    expect(screen.getByText("团队开工").parentElement).toHaveAttribute(
      "aria-current",
      "step",
    );
  });

  it("shows the lifecycle round number for an incremental execute round", async () => {
    const mocked = vi.mocked(getProjectLifecycle);
    mocked.mockReset();
    mocked.mockResolvedValueOnce({
      ...mockLifecycle,
      round: {
        ...mockLifecycle.round!,
        roundNumber: 14,
      },
    });

    render(
      <MemoryRouter initialEntries={["/project/7"]}>
        <Routes>
          <Route path="/project/:projectId" element={<ProjectShell />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByText("第 14 轮 · 增量")).toBeInTheDocument();
  });

  it("shows a retry state when the lifecycle fetch fails, and recovers on retry", async () => {
    const mocked = vi.mocked(getProjectLifecycle);
    mocked.mockReset();
    mocked.mockRejectedValueOnce(new Error("网络错误"));
    mocked.mockResolvedValueOnce(mockLifecycle);

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/project/7"]}>
        <Routes>
          <Route path="/project/:projectId" element={<ProjectShell />} />
        </Routes>
      </MemoryRouter>,
    );

    const retryButton = await screen.findByRole("button", { name: "重试" });
    expect(screen.getByText("网络错误")).toBeInTheDocument();

    await user.click(retryButton);

    await waitFor(() =>
      expect(screen.getByText("AI 团队工作中")).toBeInTheDocument(),
    );
  });

  it("shows a deliver fallback with preview link when stage is deliver but round is null", async () => {
    const mocked = vi.mocked(getProjectLifecycle);
    mocked.mockReset();
    mocked.mockResolvedValueOnce({
      ...mockLifecycle,
      stage: "deliver",
      round: null,
      previewUrl: "https://preview.example.com/live",
    });

    render(
      <MemoryRouter initialEntries={["/project/7"]}>
        <Routes>
          <Route path="/project/:projectId" element={<ProjectShell />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => expect(screen.getByText("项目已交付")).toBeInTheDocument());
    const link = screen.getByText("访问成品 ↗") as HTMLAnchorElement;
    expect(link.href).toBe("https://preview.example.com/live");
  });

  it("deliver fallback 的继续迭代按钮切换到澄清阶段", async () => {
    const mocked = vi.mocked(getProjectLifecycle);
    mocked.mockReset();
    mocked.mockResolvedValue({
      ...mockLifecycle,
      stage: "deliver",
      round: null,
      conversationId: 3,
      previewUrl: null,
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/project/7"]}>
        <Routes>
          <Route path="/project/:projectId" element={<ProjectShell />} />
        </Routes>
      </MemoryRouter>,
    );

    const continueBtn = await screen.findByRole("button", { name: "继续迭代" });
    await user.click(continueBtn);

    await waitFor(() =>
      expect(screen.getByText("澄清阶段占位")).toBeInTheDocument(),
    );
  });
});
