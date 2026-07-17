import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

vi.mock("@/api/execution", () => ({
  getExecutionRound: vi.fn(),
  getExecutionPreview: vi.fn(),
}));

import { getExecutionRound, getExecutionPreview } from "@/api/execution";
import DeliverStage from "./DeliverStage";

const baseRound = {
  id: "r-1",
  project: 7,
  project_name: "demo",
  round_number: 1,
  status: "completed",
  started_at: null,
  completed_at: null,
  duration_seconds: 120,
  celery_task_id: "",
  requirement_text: "",
  options: {},
  summary: "",
  error_message: "",
  total_tokens: 0,
  total_cost_usd: 0,
  total_llm_calls: 0,
  progress: null,
  created_at: "",
  updated_at: "",
  parsed_spec: null,
  total_requirements: 2,
  passed_requirements: 2,
  failed_requirements: 0,
  acceptance_report_url: "https://report.example.com/r-1",
  total_inner_rounds: 1,
  delivery_manifest: {
    version: 1,
    status: "analyzed",
    deliverables: [
      { id: "d1", title: "前端应用", description: "", sort_order: 0, items: [{ label: "预览", type: "preview" }] },
    ],
    expected: [],
    covered: [],
  },
};

describe("DeliverStage", () => {
  it("accept 模式高分:展示分数、通过项,无返工条", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      ...baseRound,
      acceptance_map: {
        score: 0.95,
        status: "passed",
        per_requirement: {
          "REQ-001": { score: 1, passed: true, reason: "满足需求" },
        },
        checks: [],
        recommendations: [],
        user_experience: { score: 90 },
      },
    } as unknown as import("@/api/execution").ExecutionRound);
    vi.mocked(getExecutionPreview).mockResolvedValue(null);

    render(<DeliverStage roundId="r-1" projectId={7} mode="accept" previewUrl={null} />);

    await waitFor(() => expect(screen.getByText("95")).toBeInTheDocument());
    expect(screen.getByText("验收完成,等待你确认")).toBeInTheDocument();
    expect(screen.getByText("满足需求")).toBeInTheDocument();
    expect(screen.queryByText(/本轮未达标/)).not.toBeInTheDocument();
    expect(screen.getByText("成品部署中…")).toBeInTheDocument();
  });

  it("failed 状态:展示返工横条", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      ...baseRound,
      status: "failed",
      acceptance_map: {
        score: 0.4,
        status: "failed",
        per_requirement: {
          "REQ-001": { score: 0, passed: false, reason: "未实现" },
        },
        checks: [],
        recommendations: [],
        user_experience: { score: 40 },
      },
    } as unknown as import("@/api/execution").ExecutionRound);
    vi.mocked(getExecutionPreview).mockResolvedValue(null);

    render(<DeliverStage roundId="r-1" projectId={7} mode="accept" previewUrl={null} />);

    await waitFor(() =>
      expect(screen.getByText(/本轮未达标,团队自动返工中/)).toBeInTheDocument(),
    );
  });

  it("deliver 模式 + previewUrl:iframe src 与访问成品链接", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      ...baseRound,
      acceptance_map: null,
    } as unknown as import("@/api/execution").ExecutionRound);
    vi.mocked(getExecutionPreview).mockResolvedValue(null);

    render(
      <DeliverStage
        roundId="r-1"
        projectId={7}
        mode="deliver"
        previewUrl="https://preview.example.com/live"
      />,
    );

    await waitFor(() => expect(screen.getByText("交付完成")).toBeInTheDocument());
    const link = screen.getByText("访问成品 ↗") as HTMLAnchorElement;
    expect(link.href).toBe("https://preview.example.com/live");
    const iframe = document.querySelector("iframe");
    expect(iframe).toHaveAttribute("src", "https://preview.example.com/live");
    expect(screen.getByText("前端应用")).toBeInTheDocument();
  });

  it("round payload 集合字段形状不符(仅含 id/status)时不崩溃", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      id: "r-2",
      status: "completed",
    } as unknown as import("@/api/execution").ExecutionRound);
    vi.mocked(getExecutionPreview).mockResolvedValue(null);

    render(<DeliverStage roundId="r-2" projectId={7} mode="deliver" previewUrl={null} />);

    await waitFor(() => expect(screen.getByText("交付完成")).toBeInTheDocument());
    expect(screen.getByText("成品部署中…")).toBeInTheDocument();
  });
});
