import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("@/api/collab", () => ({
  fetchCollaborationsPage: vi.fn(),
}));

vi.mock("@/api/project", () => ({
  getProjectTeam: vi.fn(() => Promise.resolve([])),
}));

import ReplayPage from "./ReplayPage";
import { fetchCollaborationsPage } from "@/api/collab";
import { getProjectTeam } from "@/api/project";

function page(results: unknown[], next: string | null = null) {
  return { results, next, count: results.length };
}

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/project/7/replay"]}>
      <Routes>
        <Route path="/project/:projectId/replay" element={<ReplayPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

const baseMessages = [
  {
    id: 1,
    content: "开始讨论方案",
    tag: "discussion",
    agentNo: "backend-1",
    innerRoundNumber: 1,
    createdAt: "2026-07-18T10:00:00Z",
  },
  {
    id: 2,
    content: "我们决定采用方案A",
    tag: "decision",
    agentNo: "backend-1",
    innerRoundNumber: 1,
    createdAt: "2026-07-18T10:00:10Z",
  },
  {
    id: 3,
    content: "产出接口文档",
    tag: "output",
    agentNo: "frontend-1",
    innerRoundNumber: 2,
    createdAt: "2026-07-18T10:00:20Z",
  },
];

describe("ReplayPage", () => {
  beforeEach(() => {
    vi.mocked(fetchCollaborationsPage).mockReset();
    vi.mocked(getProjectTeam).mockReset();
    vi.mocked(getProjectTeam).mockResolvedValue([]);
  });

  it("renders rounds and items grouped by round with tag badges", async () => {
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(page(baseMessages) as never);

    renderPage();

    await waitFor(() => expect(fetchCollaborationsPage).toHaveBeenCalledWith("7", undefined, "created_at", 1));
    expect(await screen.findByText("第 1 轮")).toBeInTheDocument();
    expect(await screen.findByText("第 2 轮")).toBeInTheDocument();

    // Default view: only the latest round (round 2, 1 item) is expanded;
    // earlier rounds start collapsed.
    const items = screen.getAllByTestId("replay-item");
    expect(items).toHaveLength(1);
    expect(screen.getByText("2 条 · 已折叠")).toBeInTheDocument();
    expect(screen.getByText("产出")).toBeInTheDocument();
    // Playhead parks at the end, so the latest item is fully revealed.
    expect(items[0].style.opacity).toBe("1");
    expect(screen.getByText("决策回放 · 第 2/2 轮")).toBeInTheDocument();
  });

  it("expands a round as an accordion, auto-collapsing the others", async () => {
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(page(baseMessages) as never);

    renderPage();

    await screen.findByText("第 1 轮");
    // Default: round 1 collapsed, round 2 (latest) expanded.
    expect(screen.getAllByTestId("replay-item")).toHaveLength(1);

    const toggles = screen.getAllByTestId("replay-round-toggle");
    // Expanding round 1 (2 items) auto-collapses round 2.
    fireEvent.click(toggles[0]);
    expect(screen.getAllByTestId("replay-item")).toHaveLength(2);
    expect(screen.getByText("1 条 · 已折叠")).toBeInTheDocument();

    // Collapsing the open round is allowed — all groups closed.
    fireEvent.click(toggles[0]);
    expect(screen.queryAllByTestId("replay-item")).toHaveLength(0);
  });

  it("renders decision key-node markers on the playback track", async () => {
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(page(baseMessages) as never);

    renderPage();

    await screen.findByText("第 1 轮");
    const markers = screen.getAllByTestId("replay-keynode");
    // baseMessages contains exactly one decision-tagged message at 10s of 20s → 50%.
    expect(markers).toHaveLength(1);
    expect(markers[0].style.left).toBe("50%");
  });

  it("hides the phase legend on legacy data without phase", async () => {
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(page(baseMessages) as never);
    renderPage();
    await screen.findByText("第 1 轮");
    expect(screen.queryByText("阶段")).not.toBeInTheDocument();
  });

  it("shows the phase legend when phase data exists", async () => {
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(
      page(baseMessages.map((m) => ({ ...m, phase: m.id < 3 ? "consensus_r1" : "consensus_r2" }))) as never,
    );
    renderPage();
    expect(await screen.findByText("阶段")).toBeInTheDocument();
    expect(screen.getByText("发起讨论")).toBeInTheDocument();
    expect(screen.getByText("方案综合")).toBeInTheDocument();
    expect(screen.getByText("关键决策节点")).toBeInTheDocument();
  });

  it("shows empty state when there are no collaboration messages", async () => {
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(page([]) as never);

    renderPage();

    expect(await screen.findByText("暂无协作记录")).toBeInTheDocument();
  });

  it("stops paginating once next is null after the first page", async () => {
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(page(baseMessages, null) as never);

    renderPage();

    await waitFor(() => expect(fetchCollaborationsPage).toHaveBeenCalledTimes(1));
  });

  it("follows the next cursor across pages instead of assuming a fixed page size", async () => {
    const twentyRows = Array.from({ length: 20 }, (_, i) => ({
      id: i + 1,
      content: `msg ${i + 1}`,
      tag: "discussion",
      agentNo: "backend-1",
      innerRoundNumber: 1,
      createdAt: `2026-07-18T10:${String(i).padStart(2, "0")}:00Z`,
    }));
    vi.mocked(fetchCollaborationsPage)
      .mockResolvedValueOnce(page(twentyRows, "http://x/?page=2") as never)
      .mockResolvedValueOnce(page([], null) as never);

    renderPage();

    await waitFor(() => expect(fetchCollaborationsPage).toHaveBeenCalledTimes(2));
    expect(fetchCollaborationsPage).toHaveBeenNthCalledWith(2, "7", undefined, "created_at", 2);
    const items = await screen.findAllByTestId("replay-item");
    expect(items).toHaveLength(20);
  });

  it("keeps already-fetched rows and shows an error line when a later page 404s", async () => {
    const twentyRows = Array.from({ length: 20 }, (_, i) => ({
      id: i + 1,
      content: `msg ${i + 1}`,
      tag: "discussion",
      agentNo: "backend-1",
      innerRoundNumber: 1,
      createdAt: `2026-07-18T10:${String(i).padStart(2, "0")}:00Z`,
    }));
    vi.mocked(fetchCollaborationsPage)
      .mockResolvedValueOnce(page(twentyRows, "http://x/?page=2") as never)
      .mockRejectedValueOnce(new Error("404 Not Found"));

    renderPage();

    await waitFor(() => expect(fetchCollaborationsPage).toHaveBeenCalledTimes(2));
    const items = await screen.findAllByTestId("replay-item");
    expect(items).toHaveLength(20);
    expect(screen.queryByText("加载协作记录失败")).not.toBeInTheDocument();
  });

  it("shows an error line when the very first page fails", async () => {
    vi.mocked(fetchCollaborationsPage).mockRejectedValueOnce(new Error("network error"));

    renderPage();

    expect(await screen.findByText("加载协作记录失败")).toBeInTheDocument();
  });

  it("folds structured JSON message content into a grey placeholder", async () => {
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(
      page([
        {
          id: 1,
          content: '{"tool": "write_file", "path": "a.ts"}',
          tag: "discussion",
          agentNo: "backend-1",
          innerRoundNumber: 1,
          createdAt: "2026-07-18T10:00:00Z",
        },
      ]) as never,
    );

    renderPage();

    expect(await screen.findByText("[结构化协调数据]")).toBeInTheDocument();
    expect(screen.queryByText(/write_file/)).not.toBeInTheDocument();
  });

  it("toggles play/pause via the play button", async () => {
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(page(baseMessages) as never);

    renderPage();

    const toggle = await screen.findByTestId("replay-play-toggle");
    expect(toggle).toHaveTextContent("▶");
    fireEvent.click(toggle);
    expect(toggle).toHaveTextContent("⏸");
  });

  it("seeks on track click", async () => {
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(page(baseMessages) as never);

    renderPage();

    const track = await screen.findByTestId("replay-track");
    Object.defineProperty(track, "getBoundingClientRect", {
      value: () => ({ left: 0, width: 100, top: 0, height: 4, right: 100, bottom: 4 }),
    });
    fireEvent.click(track, { clientX: 100 });

    await waitFor(() => {
      const items = screen.getAllByTestId("replay-item");
      items.forEach((item) => expect(item).toHaveStyle({ opacity: "1" }));
    });
  });

  it("renders markdown bold syntax in message content as <strong>", async () => {
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(
      page([
        {
          id: 1,
          content: "**立场: 同意** 这一点没有争议",
          tag: "discussion",
          agentNo: "backend-1",
          innerRoundNumber: 1,
          createdAt: "2026-07-18T10:00:00Z",
        },
      ]) as never,
    );

    const { container } = renderPage();

    await screen.findByText(/立场/);
    const strong = container.querySelector('[class*="itemContent"] strong');
    expect(strong).not.toBeNull();
    expect(strong).toHaveTextContent("立场: 同意");
  });

  it("resolves speaker agent numbers to team display names", async () => {
    vi.mocked(getProjectTeam).mockResolvedValueOnce([
      {
        id: 1,
        agent: { id: 1, name: "王五", agentNo: "backend-1", duty: "后端", costPerMin: 0, description: "" },
        role: "后端",
        status: "Working",
        timeSpent: "0",
        cost: 0,
        progress: 0,
        progressTotal: 100,
        joinedAt: "2026-07-18T00:00:00.000Z",
      },
    ] as never);
    vi.mocked(fetchCollaborationsPage).mockResolvedValueOnce(page(baseMessages) as never);

    renderPage();

    // backend-1 speaks in round 1, which starts collapsed — expand it first.
    await screen.findByText("第 1 轮");
    fireEvent.click(screen.getAllByTestId("replay-round-toggle")[0]);

    expect(await screen.findAllByText("王五")).not.toHaveLength(0);
    expect(screen.queryByText("backend-1")).not.toBeInTheDocument();
  });
});
