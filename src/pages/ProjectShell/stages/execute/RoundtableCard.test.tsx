import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

vi.mock("@/api/collab", () => ({
  listCollaborations: vi.fn(() => Promise.resolve([])),
}));

vi.mock("@/api/project", () => ({
  getProjectTeam: vi.fn(() => Promise.resolve([])),
}));

import RoundtableCard from "./RoundtableCard";
import { listCollaborations } from "@/api/collab";
import { getProjectTeam } from "@/api/project";

function renderCard(
  latestRealtime: Parameters<typeof RoundtableCard>[0]["latestRealtime"] = null,
  phase = "",
) {
  return render(
    <MemoryRouter>
      <RoundtableCard
        projectId="7"
        latestRealtime={latestRealtime}
        replayHref="/project/7/replay"
        phase={phase}
      />
    </MemoryRouter>,
  );
}

describe("RoundtableCard", () => {
  it("renders nothing when there is no backfill and no realtime message", async () => {
    const { container } = renderCard();
    await waitFor(() => expect(listCollaborations).toHaveBeenCalled());
    expect(container).toBeEmptyDOMElement();
  });

  it("dedupes participant chips by agentNo, capped at 6", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 6, content: "内容六", tag: "discussion", agentNo: "Agent A", innerRoundNumber: 1, createdAt: "2026-07-18T01:06:00.000Z" },
      { id: 5, content: "内容五", tag: "discussion", agentNo: "Agent A", innerRoundNumber: 1, createdAt: "2026-07-18T01:05:00.000Z" },
      { id: 4, content: "内容四", tag: "discussion", agentNo: "Agent B", innerRoundNumber: 1, createdAt: "2026-07-18T01:04:00.000Z" },
      { id: 3, content: "内容三", tag: "discussion", agentNo: "Agent C", innerRoundNumber: 1, createdAt: "2026-07-18T01:03:00.000Z" },
      { id: 2, content: "内容二", tag: "discussion", agentNo: "Agent D", innerRoundNumber: 1, createdAt: "2026-07-18T01:02:00.000Z" },
      { id: 1, content: "内容一", tag: "discussion", agentNo: "Agent E", innerRoundNumber: 1, createdAt: "2026-07-18T01:01:00.000Z" },
    ]);
    const { container } = renderCard();

    await screen.findByText("参与讨论");
    const chipNames = Array.from(container.querySelectorAll('[class*="chipName"]')).map(
      (el) => el.textContent,
    );
    // Agent A appears in two messages but must be deduped to a single chip;
    // total chip count is capped at 6.
    expect(chipNames.filter((n) => n === "Agent A")).toHaveLength(1);
    expect(chipNames).toContain("Agent B");
    expect(chipNames).toContain("Agent E");
    expect(chipNames.length).toBeLessThanOrEqual(6);
  });

  it("dedupes historical runtime ids that resolve to the same agent slot", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 2, content: "本轮讨论", tag: "discussion", agentNo: "Agent-800-1-b5b87f", innerRoundNumber: 1, createdAt: "2026-07-27T15:40:00.000Z" },
      { id: 1, content: "上轮讨论", tag: "discussion", agentNo: "Agent-800-1-660aa8", innerRoundNumber: 1, createdAt: "2026-07-27T15:20:00.000Z" },
    ]);

    const { container } = renderCard();
    await screen.findByText("本轮讨论");
    const chipNames = Array.from(container.querySelectorAll('[class*="chipName"]')).map(
      (el) => el.textContent,
    );
    expect(chipNames.filter((name) => name === "Agent 800-1")).toHaveLength(1);
  });

  it("renders at most 2 viewpoint sub-cards from the most recent prose messages", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 3, content: "第三条观点，内容较长会被截断展示三行", tag: "discussion", agentNo: "QA Agent", innerRoundNumber: 2, createdAt: "2026-07-18T01:03:00.000Z" },
      { id: 2, content: "第二条观点", tag: "output", agentNo: "UX Agent", innerRoundNumber: 2, createdAt: "2026-07-18T01:02:00.000Z" },
      { id: 1, content: "第一条观点，不该出现", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    renderCard();

    expect(await screen.findByText(/第三条观点/)).toBeInTheDocument();
    expect(screen.getByText("第二条观点")).toBeInTheDocument();
    expect(screen.queryByText(/第一条观点，不该出现/)).not.toBeInTheDocument();
  });

  it("skips structured JSON messages when picking viewpoint sub-cards", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 2, content: '{"tool": "write_file"}', tag: "discussion", agentNo: "后端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:01:00.000Z" },
      { id: 1, content: "普通讨论内容", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    renderCard();

    expect(await screen.findByText("普通讨论内容")).toBeInTheDocument();
    // "后端 Agent" may still appear as a participant chip (chips are derived
    // from all messages), but never as a viewpoint sub-card name/body.
    expect(screen.queryByText('{"tool": "write_file"}')).not.toBeInTheDocument();
    expect(screen.getAllByText("后端 Agent")).toHaveLength(1);
  });

  it("shows the AA moderator region when a manager message is present", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 3, content: "第三条与主持人内容不同", tag: "discussion", agentNo: "QA Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:03:00.000Z" },
      { id: 2, content: "归纳一下大家的共识", tag: "discussion", agentNo: "manager", innerRoundNumber: 1, createdAt: "2026-07-18T01:02:00.000Z" },
      { id: 1, content: "普通讨论内容", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    renderCard();

    expect(await screen.findByText("AA 主持人 · 正在归纳")).toBeInTheDocument();
    const managerRegion = screen.getByText("AA 主持人 · 正在归纳").closest('[class*="managerRegion"]');
    expect(managerRegion).not.toBeNull();
    expect(managerRegion).toHaveTextContent("归纳一下大家的共识");
  });

  it("hides the AA moderator region when there is no manager message", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 1, content: "普通讨论内容", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    renderCard();

    await screen.findByText("普通讨论内容");
    expect(screen.queryByText("AA 主持人 · 正在归纳")).not.toBeInTheDocument();
  });

  it("shows topic progress with x/y round header and consensus count when phase is present", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 2, content: "达成一致意见", tag: "decision", agentNo: "后端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:02:00.000Z", phase: "consensus_r2" },
      { id: 1, content: "普通讨论内容", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z", phase: "consensus_r1" },
    ]);
    renderCard();

    expect(await screen.findByText("圆桌会议进行中 · 第 2 / 6 轮")).toBeInTheDocument();
    expect(screen.getByText("议题进度")).toBeInTheDocument();
    expect(screen.getByText("已达成 1 项共识")).toBeInTheDocument();
  });

  it("renders concluded state when phase is past the consensus segment", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 2, content: "达成一致意见", tag: "decision", agentNo: "后端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:02:00.000Z", phase: "consensus_r2" },
      { id: 1, content: "普通讨论内容", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z", phase: "consensus_r1" },
    ]);
    renderCard(null, "executing");

    expect(await screen.findByText("圆桌会议已结束 · 共 2 轮")).toBeInTheDocument();
    expect(screen.getByText("查看回放 →")).toBeInTheDocument();
    expect(screen.getByText("已达成 1 项共识")).toBeInTheDocument();
    // Viewpoint sub-cards are hidden once the roundtable is over.
    expect(screen.queryByText("普通讨论内容")).not.toBeInTheDocument();
  });

  it("stays in in-progress state during consensus phases", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 1, content: "普通讨论内容", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z", phase: "consensus_r1" },
    ]);
    renderCard(null, "consensus_r1");

    expect(await screen.findByText("圆桌会议进行中 · 第 1 / 6 轮")).toBeInTheDocument();
    expect(screen.getByText("旁听全程 →")).toBeInTheDocument();
  });

  it("shows '讨论进行中' when no decision-tagged messages exist yet", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 1, content: "普通讨论内容", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z", phase: "consensus_r1" },
    ]);
    renderCard();

    expect(await screen.findByText("讨论进行中")).toBeInTheDocument();
  });

  it("falls back to legacy '第 N 轮' text and hides progress row when phase is absent (old data)", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 2, content: "第二条讨论", tag: "discussion", agentNo: "后端 Agent", innerRoundNumber: 2, createdAt: "2026-07-18T01:01:00.000Z" },
      { id: 1, content: "第一条讨论", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    renderCard();

    expect(await screen.findByText("圆桌会议进行中 · 第 2 轮")).toBeInTheDocument();
    expect(screen.queryByText("议题进度")).not.toBeInTheDocument();
  });

  it("omits the round suffix when there is no backfill data", async () => {
    renderCard({
      executionRoundId: "r-1",
      senderAgentId: "a1",
      senderRole: "前端",
      msgType: "broadcast",
      content: "实时消息",
    });
    expect(await screen.findByText("圆桌会议进行中")).toBeInTheDocument();
    expect(screen.queryByText(/第 \d+ 轮/)).not.toBeInTheDocument();
  });

  it("prepends a realtime message and dedupes it against backfill in viewpoints", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 1, content: "讨论菜单区移动端布局", tag: "discussion", agentNo: "前端", innerRoundNumber: 3, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    const { rerender } = renderCard();
    await screen.findByText("讨论菜单区移动端布局");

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

    const matches = screen.getAllByText("讨论菜单区移动端布局");
    expect(matches).toHaveLength(1);
  });

  it("renders a clickable replay link", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 1, content: "普通讨论内容", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    renderCard();
    await screen.findByText("普通讨论内容");

    const link = screen.getByText("旁听全程 →");
    expect(link.closest("a")).toHaveAttribute("href", "/project/7/replay");
  });

  it("renders markdown bold syntax in viewpoint body as <strong>", async () => {
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 1, content: "**立场: 同意** 这一点没有争议", tag: "discussion", agentNo: "前端 Agent", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    const { container } = renderCard();

    await screen.findByText(/立场/);
    const strong = container.querySelector('[class*="viewpointBody"] strong');
    expect(strong).not.toBeNull();
    expect(strong).toHaveTextContent("立场: 同意");
  });

  it("resolves chip/viewpoint agent numbers to team display names", async () => {
    vi.mocked(getProjectTeam).mockResolvedValueOnce([
      {
        id: 1,
        agent: { id: 1, name: "李四", agentNo: "agent-10-1-a9f9b6", duty: "前端", costPerMin: 0, description: "" },
        role: "前端",
        status: "Working",
        timeSpent: "0",
        cost: 0,
        progress: 0,
        progressTotal: 100,
        joinedAt: "2026-07-18T00:00:00.000Z",
      },
    ]);
    vi.mocked(listCollaborations).mockResolvedValueOnce([
      { id: 1, content: "讨论内容", tag: "discussion", agentNo: "agent-10-1-a9f9b6", innerRoundNumber: 1, createdAt: "2026-07-18T01:00:00.000Z" },
    ]);
    renderCard();

    expect(await screen.findAllByText("李四")).not.toHaveLength(0);
    expect(screen.queryByText("agent-10-1-a9f9b6")).not.toBeInTheDocument();
  });

  describe("viewpoint detail modal", () => {
    const longContent =
      "第一段较长的发言内容，用于验证详情弹窗展示完整正文而不是被三行截断。".repeat(4) +
      "这句结尾文字只应出现在弹窗完整正文中，不应出现在被 clamp 的子卡摘要里。";

    function mockLongViewpoint() {
      vi.mocked(listCollaborations).mockResolvedValueOnce([
        {
          id: 1,
          content: longContent,
          tag: "decision",
          agentNo: "前端 Agent",
          innerRoundNumber: 1,
          createdAt: "2026-07-18T01:23:00.000Z",
        },
      ]);
    }

    it("opens a dialog with the full message content when '详情' is clicked", async () => {
      mockLongViewpoint();
      renderCard();

      const detailButton = await screen.findByRole("button", { name: "详情" });
      fireEvent.click(detailButton);

      const dialog = await screen.findByRole("dialog");
      expect(dialog).toHaveTextContent("这句结尾文字只应出现在弹窗完整正文中，不应出现在被 clamp 的子卡摘要里。");
    });

    it("renders the decision tag badge inside the dialog", async () => {
      mockLongViewpoint();
      renderCard();

      fireEvent.click(await screen.findByRole("button", { name: "详情" }));
      const dialog = await screen.findByRole("dialog");
      expect(dialog).toHaveTextContent("决策");
    });

    it("closes the dialog when the overlay is clicked", async () => {
      mockLongViewpoint();
      const { container } = renderCard();

      fireEvent.click(await screen.findByRole("button", { name: "详情" }));
      await screen.findByRole("dialog");

      const overlay = container.querySelector('[class*="modalOverlay"]');
      expect(overlay).not.toBeNull();
      fireEvent.click(overlay as Element);

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });

    it("closes the dialog on Escape key press", async () => {
      mockLongViewpoint();
      renderCard();

      fireEvent.click(await screen.findByRole("button", { name: "详情" }));
      await screen.findByRole("dialog");

      fireEvent.keyDown(window, { key: "Escape" });

      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    });
  });
});
