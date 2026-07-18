import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/api/collab", () => ({
  listCollaborations: vi.fn(() => Promise.resolve([])),
}));

import RoundtableCard from "./RoundtableCard";
import { listCollaborations } from "@/api/collab";

function renderCard(latestRealtime: Parameters<typeof RoundtableCard>[0]["latestRealtime"] = null) {
  return render(
    <MemoryRouter>
      <RoundtableCard projectId="7" latestRealtime={latestRealtime} replayHref="/project/7/replay" />
    </MemoryRouter>,
  );
}

describe("RoundtableCard", () => {
  it("renders nothing when there is no backfill and no realtime message", async () => {
    const { container } = renderCard();
    await waitFor(() => expect(listCollaborations).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("renders backfilled messages (up to 3, newest-first) with round number and a clickable replay link", async () => {
    // API is queried with ordering=-created_at, so the mocked response
    // reflects the newest-first order the backend now returns.
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 4, content: "第四条讨论", tag: "discussion", agentNo: "QA Agent", innerRoundNumber: 2, createdAt: "2026-07-18T01:03:00.000Z" },
      { id: 3, content: "第三条讨论", tag: "output", agentNo: "UX Agent", innerRoundNumber: 2, createdAt: "2026-07-18T01:02:00.000Z" },
      { id: 2, content: "第二条讨论", tag: "discussion", agentNo: "后端 Agent", innerRoundNumber: 2, createdAt: "2026-07-18T01:01:00.000Z" },
      { id: 1, content: "第一条讨论,不该出现", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    renderCard();

    expect(await screen.findByText("圆桌协作进行中 · 第 2 轮")).toBeInTheDocument();
    expect(screen.getByText(/QA Agent :第四条讨论/)).toBeInTheDocument();
    expect(screen.getByText(/UX Agent :第三条讨论/)).toBeInTheDocument();
    expect(screen.getByText(/后端 Agent :第二条讨论/)).toBeInTheDocument();
    expect(screen.queryByText(/前端 Agent/)).not.toBeInTheDocument();

    const link = screen.getByText("旁听全程 →");
    expect(link.closest("a")).toHaveAttribute("href", "/project/7/replay");
  });

  it("prefixes decision-tagged backfill entries with 【决策】", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 1, content: "采用 REST", tag: "decision", agentNo: "后端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    renderCard();
    expect(await screen.findByText(/【决策】/)).toBeInTheDocument();
  });

  it("truncates message content to 80 characters", async () => {
    const longContent = "a".repeat(120);
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 1, content: longContent, tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    const { container } = renderCard();
    await waitFor(() =>
      expect(container.textContent).toContain("前端 Agent :" + "a".repeat(80) + "…"),
    );
    expect(container.textContent).not.toContain("a".repeat(81));
  });

  it("prepends a realtime message and dedupes it against backfill", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 1, content: "讨论菜单区移动端布局", tag: "discussion", agentNo: "前端", innerRoundNumber: 3, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    const { rerender } = renderCard();
    await screen.findByText(/前端 :讨论菜单区移动端布局/);

    rerender(
      <MemoryRouter>
        <RoundtableCard
          projectId="7"
          latestRealtime={{
            executionRoundId: "r-1",
            senderAgentId: "a1",
            senderRole: "前端",
            msgType: "broadcast",
            content: "讨论菜单区移动端布局",
          }}
          replayHref="/project/7/replay"
        />
      </MemoryRouter>,
    );

    const matches = screen.getAllByText(/前端 :讨论菜单区移动端布局/);
    expect(matches).toHaveLength(1);
  });

  it("skips structured JSON messages entirely", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 2, content: '{"tool": "write_file"}', tag: "discussion", agentNo: "后端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:01:00.000Z" },
      { id: 1, content: "普通讨论内容", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    renderCard();

    expect(await screen.findByText(/前端 Agent :普通讨论内容/)).toBeInTheDocument();
    expect(screen.queryByText(/后端 Agent/)).not.toBeInTheDocument();
  });

  it("omits the round suffix when there is no backfill data", async () => {
    renderCard({
      executionRoundId: "r-1",
      senderAgentId: "a1",
      senderRole: "前端",
      msgType: "broadcast",
      content: "实时消息",
    });
    expect(await screen.findByText("圆桌协作进行中")).toBeInTheDocument();
    expect(screen.queryByText(/第 \d+ 轮/)).not.toBeInTheDocument();
  });
});
