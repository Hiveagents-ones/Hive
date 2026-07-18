import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";

vi.mock("@/api/collab", () => ({
  listCollaborations: vi.fn(),
}));

import ReplayPage from "./ReplayPage";
import { listCollaborations } from "@/api/collab";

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
    vi.mocked(listCollaborations).mockReset();
  });

  it("renders rounds and items grouped by round with tag badges", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce(baseMessages as never);

    renderPage();

    await waitFor(() => expect(listCollaborations).toHaveBeenCalledWith("7", undefined, "created_at", 1));
    expect(await screen.findByText("第 1 轮")).toBeInTheDocument();
    expect(await screen.findByText("第 2 轮")).toBeInTheDocument();

    const items = screen.getAllByTestId("replay-item");
    expect(items).toHaveLength(3);
    expect(screen.getByText("决策回放 · 第 1/2 轮")).toBeInTheDocument();
    expect(screen.getByText("决策")).toBeInTheDocument();
    expect(screen.getByText("产出")).toBeInTheDocument();
  });

  it("shows empty state when there are no collaboration messages", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([] as never);

    renderPage();

    expect(await screen.findByText("暂无协作记录")).toBeInTheDocument();
  });

  it("stops paginating once a short page is returned", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce(baseMessages as never);

    renderPage();

    await waitFor(() => expect(listCollaborations).toHaveBeenCalledTimes(1));
  });

  it("toggles play/pause via the play button", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce(baseMessages as never);

    renderPage();

    const toggle = await screen.findByTestId("replay-play-toggle");
    expect(toggle).toHaveTextContent("▶");
    fireEvent.click(toggle);
    expect(toggle).toHaveTextContent("⏸");
  });

  it("seeks on track click", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce(baseMessages as never);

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
});
