import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("@/api/execution", () => ({
  getExecutionArtifacts: vi.fn(),
  getRoundPatch: vi.fn(),
}));

vi.mock("@/api/project", () => ({
  getProjectTeam: vi.fn(),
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
import { getExecutionArtifacts, getRoundPatch } from "@/api/execution";
import { getProjectTeam } from "@/api/project";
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
    author_agent_name: "Backend Agent",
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
    author_agent_name: "Frontend Agent",
  },
];

const baseTeam = [
  {
    id: 1,
    agent: { id: 1, name: "Backend Agent", agentNo: "A1", duty: "backend", costPerMin: 0, description: "" },
    role: "backend",
    status: "Working",
    timeSpent: "1h",
    cost: 0,
    progress: 1,
    progressTotal: 2,
    joinedAt: "2026-07-18T08:00:00Z",
  },
  {
    id: 2,
    agent: { id: 2, name: "Frontend Agent", agentNo: "A2", duty: "frontend", costPerMin: 0, description: "" },
    role: "frontend",
    status: "Complete",
    timeSpent: "2h",
    cost: 0,
    progress: 2,
    progressTotal: 2,
    joinedAt: "2026-07-18T08:00:00Z",
  },
];

const SAMPLE_PATCH = `diff --git a/src/api/execution.ts b/src/api/execution.ts
--- a/src/api/execution.ts
+++ b/src/api/execution.ts
@@ -1,2 +1,3 @@
 ctx line
+added line
-removed line
diff --git a/renamed.ts b/renamed.ts
similarity index 100%
rename from old.ts
rename to renamed.ts
`;

describe("WorktreePage", () => {
  beforeEach(() => {
    vi.mocked(getExecutionArtifacts).mockReset();
    vi.mocked(getProjectTeam).mockReset();
    vi.mocked(getRoundPatch).mockReset();
    vi.mocked(useLifecycleStore.load).mockReset();
    vi.mocked(useLifecycleStore).mockReturnValue({
      lifecycle: { round: { id: "r-1" } },
    } as never);
  });

  it("renders roster with real status colors and file list with author/change badges, and shows diff on click", async () => {
    vi.mocked(getExecutionArtifacts).mockResolvedValue(baseArtifacts as never);
    vi.mocked(getProjectTeam).mockResolvedValue(baseTeam as never);
    vi.mocked(getRoundPatch).mockResolvedValue({ patch: SAMPLE_PATCH });

    renderPage();

    await waitFor(() => expect(getExecutionArtifacts).toHaveBeenCalledWith("r-1"));
    await waitFor(() => expect(getProjectTeam).toHaveBeenCalledWith(7));
    expect(await screen.findAllByText("Backend Agent")).not.toHaveLength(0);
    expect(screen.getAllByText("Frontend Agent")).not.toHaveLength(0);

    const rows = screen.getAllByTestId("worktree-file-row");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("src/api/execution.ts");
    expect(rows[0]).toHaveTextContent("+5");
    expect(rows[0]).toHaveTextContent("-2");
    expect(rows[0]).toHaveTextContent("Backend Agent");
    expect(rows[0]).toHaveTextContent("修改");
    expect(rows[1]).toHaveTextContent("新增");

    fireEvent.click(rows[0]);

    expect(await screen.findByText("@@ -1,2 +1,3 @@")).toBeInTheDocument();
    expect(screen.getByText(/added line/)).toBeInTheDocument();
    expect(screen.getByText(/removed line/)).toBeInTheDocument();
  });

  it("shows a hunkless-file message for rename/binary-only diff blocks instead of dropping them", async () => {
    vi.mocked(getExecutionArtifacts).mockResolvedValue([
      {
        id: "a3",
        file_path: "renamed.ts",
        file_name: "renamed.ts",
        size_bytes: 100,
        created_at: "2026-07-18T11:00:00Z",
        download_url: null,
        change_type: null,
        additions: null,
        deletions: null,
        author_agent_name: null,
      },
    ] as never);
    vi.mocked(getProjectTeam).mockResolvedValue([] as never);
    vi.mocked(getRoundPatch).mockResolvedValue({ patch: SAMPLE_PATCH });

    renderPage();

    const rows = await screen.findAllByTestId("worktree-file-row");
    expect(rows).toHaveLength(1);
    fireEvent.click(rows[0]);

    expect(
      await screen.findByText("该文件无行级变更(重命名或二进制)"),
    ).toBeInTheDocument();
  });

  it("renders live badge and patch-derived file rows when artifacts are empty mid-round", async () => {
    vi.mocked(useLifecycleStore).mockReturnValue({
      lifecycle: { round: { id: "r-1" }, stage: "execute" },
    } as never);
    vi.mocked(getExecutionArtifacts).mockResolvedValue([]);
    vi.mocked(getProjectTeam).mockResolvedValue([]);
    vi.mocked(getRoundPatch).mockResolvedValue({ patch: SAMPLE_PATCH, live: true });

    renderPage();

    expect(await screen.findByText("实时同步中")).toBeInTheDocument();
    // File rows come from the patch itself while ExecutionArtifact rows
    // don't exist yet.
    const rows = await screen.findAllByTestId("worktree-file-row");
    expect(rows.length).toBeGreaterThan(0);
    fireEvent.click(rows[0]);
    expect(document.querySelector('[class*="hunkHeader"]')).not.toBeNull();
  });

  it("shows the syncing empty-state while executing without any patch yet", async () => {
    vi.mocked(useLifecycleStore).mockReturnValue({
      lifecycle: { round: { id: "r-1" }, stage: "execute" },
    } as never);
    vi.mocked(getExecutionArtifacts).mockResolvedValue([]);
    vi.mocked(getProjectTeam).mockResolvedValue([]);
    vi.mocked(getRoundPatch).mockRejectedValue(new Error("404"));

    renderPage();

    expect(
      await screen.findByText("工作树实时同步中,首个快照约 1 分钟内出现"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("等待首个工作树快照,团队提交代码后自动出现"),
    ).toBeInTheDocument();
  });

  it("shows fallback message when patch fetch fails, but keeps the file list", async () => {
    vi.mocked(getExecutionArtifacts).mockResolvedValue(baseArtifacts as never);
    vi.mocked(getProjectTeam).mockResolvedValue(baseTeam as never);
    vi.mocked(getRoundPatch).mockRejectedValue(new Error("404"));

    renderPage();

    expect(await screen.findByText("该轮次无 diff 数据(旧版本执行)")).toBeInTheDocument();
    const rows = screen.getAllByTestId("worktree-file-row");
    expect(rows).toHaveLength(2);
  });

  it("loads lifecycle when store is empty", async () => {
    vi.mocked(useLifecycleStore).mockReturnValueOnce({ lifecycle: null } as never);
    vi.mocked(getExecutionArtifacts).mockResolvedValue([]);
    vi.mocked(getProjectTeam).mockResolvedValue([]);
    vi.mocked(getRoundPatch).mockResolvedValue({ patch: "" });

    renderPage();

    expect(useLifecycleStore.load).toHaveBeenCalledWith("7");
  });
});
