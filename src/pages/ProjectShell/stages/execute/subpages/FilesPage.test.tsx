import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

const navigateSpy = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useNavigate: () => navigateSpy,
  };
});

vi.mock("@/api/execution", () => ({
  getExecutionArtifacts: vi.fn(),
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

import FilesPage from "./FilesPage";
import { getExecutionArtifacts } from "@/api/execution";
import { useLifecycleStore } from "../../../store/lifecycleStore";

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/project/7/files"]}>
      <Routes>
        <Route path="/project/:projectId/files" element={<FilesPage />} />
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
    download_url: "https://example.com/a1",
    change_type: "added",
    additions: 10,
    deletions: 0,
  },
  {
    id: "a2",
    file_path: "src/pages/App.tsx",
    file_name: "App.tsx",
    size_bytes: 512,
    created_at: "2026-07-18T09:00:00Z",
    download_url: "https://example.com/a2",
    change_type: "modified",
    additions: 3,
    deletions: 1,
  },
  {
    id: "a3",
    file_path: "README.md",
    file_name: "README.md",
    size_bytes: 100,
    created_at: "2026-07-18T08:00:00Z",
    download_url: null,
    change_type: null,
  },
];

describe("FilesPage (artifacts)", () => {
  beforeEach(() => {
    vi.mocked(getExecutionArtifacts).mockReset();
    vi.mocked(useLifecycleStore.load).mockReset();
  });

  it("renders stats, badges, and sorts by created_at desc", async () => {
    vi.mocked(getExecutionArtifacts).mockResolvedValue(baseArtifacts as never);
    renderPage();

    await waitFor(() => expect(getExecutionArtifacts).toHaveBeenCalledWith("r-1"));
    expect(await screen.findByText("3 个文件 · 1 个目录")).toBeInTheDocument();

    const rows = screen.getAllByTestId("artifact-row");
    expect(rows[0]).toHaveTextContent("execution.ts");
    expect(rows[1]).toHaveTextContent("App.tsx");
    expect(rows[2]).toHaveTextContent("README.md");

    expect(screen.getByText("新增")).toBeInTheDocument();
    expect(screen.getByText("修改")).toBeInTheDocument();
  });

  it("filters by clicking a directory in the sidebar", async () => {
    vi.mocked(getExecutionArtifacts).mockResolvedValue(baseArtifacts as never);
    renderPage();

    await screen.findByText("3 个文件 · 1 个目录");
    fireEvent.click(screen.getByText("src"));

    const rows = screen.getAllByTestId("artifact-row");
    expect(rows).toHaveLength(2);
    expect(screen.queryByText("README.md")).not.toBeInTheDocument();
  });

  it("loads lifecycle when store is empty", async () => {
    vi.mocked(useLifecycleStore).mockReturnValueOnce({ lifecycle: null } as never);
    vi.mocked(getExecutionArtifacts).mockResolvedValue([]);
    renderPage();

    expect(useLifecycleStore.load).toHaveBeenCalledWith("7");
  });

  it("navigates to worktree page via link", async () => {
    vi.mocked(getExecutionArtifacts).mockResolvedValue([]);
    renderPage();

    await screen.findByText("0 个文件 · 0 个目录");
    const link = screen.getByText("在工作树查看改动");
    expect(link).toHaveAttribute("href", "/project/7/worktree");
  });
});
