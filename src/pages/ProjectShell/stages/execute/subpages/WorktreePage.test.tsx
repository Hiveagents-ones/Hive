import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("@/api/execution", () => ({
  getExecutionArtifacts: vi.fn(),
  getAgentDecisions: vi.fn(),
  getRoundPatch: vi.fn(),
}));

vi.mock("../../../store/lifecycleStore", () => {
  const load = vi.fn();
  return {
    useLifecycleStore: Object.assign(
      vi.fn(() => ({
        lifecycle: { round: { id: "r-1" } },
      })),
      { load },
    ),
  };
});

import WorktreePage from "./WorktreePage";
import { getExecutionArtifacts, getAgentDecisions, getRoundPatch } from "@/api/execution";
import { useLifecycleStore } from "../../../store/lifecycleStore";

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/project/7/worktree"]}>
      <Routes>
        <Route path="/project/:projectId/worktree" element={<WorktreePage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const baseArtifacts = [
  {
    id: "a1",
    file_path: "src/api/execution.ts",
    file_name: "execution.ts",
    size_bytes: 2048,
    created_at: "2026-07-18T10:00:00Z",
    download_url: null,
    change_type: "modified",
    additions: 5,
    deletions: 2,
    generated_by_agent_name: "Backend Agent",
  },
  {
    id: "a2",
    file_path: "src/pages/App.tsx",
    file_name: "App.tsx",
    size_bytes: 512,
    created_at: "2026-07-18T09:00:00Z",
    download_url: null,
    change_type: "added",
    additions: 10,
    deletions: 0,
    generated_by_agent_name: "Frontend Agent",
  },
];

const baseAgents = [
  { id: 1, agent: 1, agentName: "Backend Agent", roleAssigned: "backend" },
  { id: 2, agent: 2, agentName: "Frontend Agent", roleAssigned: "frontend" },
];

const SAMPLE_PATCH = `diff --git a/src/api/execution.ts b/src/api/execution.ts
--- a/src/api/execution.ts
+++ b/src/api/execution.ts
@@ -1,2 +1,3 @@
 ctx line
+added line
-removed line
`;

describe("WorktreePage", () => {
  beforeEach(() => {
    vi.mocked(getExecutionArtifacts).mockReset();
    vi.mocked(getAgentDecisions).mockReset();
    vi.mocked(getRoundPatch).mockReset();
    vi.mocked(useLifecycleStore.load).mockReset();
  });

  it("renders roster and file list, and shows diff on click", async () => {
    vi.mocked(getExecutionArtifacts).mockResolvedValue(baseArtifacts as never);
    vi.mocked(getAgentDecisions).mockResolvedValue(baseAgents as never);
    vi.mocked(getRoundPatch).mockResolvedValue({ patch: SAMPLE_PATCH });

    renderPage();

    await waitFor(() => expect(getExecutionArtifacts).toHaveBeenCalledWith("r-1"));
    expect(await screen.findAllByText("Backend Agent")).not.toHaveLength(0);
    expect(screen.getAllByText("Frontend Agent")).not.toHaveLength(0);

    const rows = screen.getAllByTestId("worktree-file-row");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("src/api/execution.ts");
    expect(rows[0]).toHaveTextContent("+5");
    expect(rows[0]).toHaveTextContent("-2");
    expect(rows[0]).toHaveTextContent("Backend Agent");

    fireEvent.click(rows[0]);

    expect(await screen.findByText("@@ -1,2 +1,3 @@")).toBeInTheDocument();
    expect(screen.getByText(/added line/)).toBeInTheDocument();
    expect(screen.getByText(/removed line/)).toBeInTheDocument();
  });

  it("shows fallback message when patch fetch fails, but keeps the file list", async () => {
    vi.mocked(getExecutionArtifacts).mockResolvedValue(baseArtifacts as never);
    vi.mocked(getAgentDecisions).mockResolvedValue(baseAgents as never);
    vi.mocked(getRoundPatch).mockRejectedValue(new Error("404"));

    renderPage();

    expect(await screen.findByText("该轮次无 diff 数据(旧版本执行)")).toBeInTheDocument();
    const rows = screen.getAllByTestId("worktree-file-row");
    expect(rows).toHaveLength(2);
  });

  it("loads lifecycle when store is empty", async () => {
    vi.mocked(useLifecycleStore).mockReturnValueOnce({ lifecycle: null } as never);
    vi.mocked(getExecutionArtifacts).mockResolvedValue([]);
    vi.mocked(getAgentDecisions).mockResolvedValue([]);
    vi.mocked(getRoundPatch).mockResolvedValue({ patch: "" });

    renderPage();

    expect(useLifecycleStore.load).toHaveBeenCalledWith("7");
  });
});
