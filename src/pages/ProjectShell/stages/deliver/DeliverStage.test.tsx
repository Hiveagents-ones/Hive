import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/api/execution", () => ({
  getExecutionRound: vi.fn(),
  getExecutionPreview: vi.fn(),
  extendExecutionPreview: vi.fn(),
  getExecutionArtifacts: vi.fn(),
  getArtifactContent: vi.fn(),
}));

// ScheduleCard (mounted on deliver mode) fetches on mount; keep it inert here.
vi.mock("@/api/scheduledRounds", () => ({
  listScheduledRounds: vi.fn(() => Promise.resolve([])),
  createScheduledRound: vi.fn(),
  pauseScheduledRound: vi.fn(),
  resumeScheduledRound: vi.fn(),
  removeScheduledRound: vi.fn(),
  listScheduleTemplates: vi.fn(() => Promise.resolve([])),
}));

import {
  getExecutionRound,
  getExecutionPreview,
  extendExecutionPreview,
  getExecutionArtifacts,
  getArtifactContent,
} from "@/api/execution";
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
  beforeEach(() => {
    vi.mocked(getExecutionRound).mockReset();
    vi.mocked(getExecutionPreview).mockReset();
    vi.mocked(extendExecutionPreview).mockReset();
    vi.mocked(getExecutionArtifacts).mockReset();
    vi.mocked(getArtifactContent).mockReset();
  });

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

  it("过期状态覆盖旧 lifecycle URL，不再渲染失效 iframe", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      ...baseRound,
      acceptance_map: null,
    } as unknown as import("@/api/execution").ExecutionRound);
    vi.mocked(getExecutionPreview).mockResolvedValue({
      status: "running",
      preview_type: "frontend",
      preview_hash: "expired-preview",
      preview_url: "https://preview.example.com/expired",
      container_ip: "10.0.0.8",
      port: 5173,
      expires_at: "2026-07-27T00:00:00Z",
      is_expired: true,
      started_at: "2026-07-26T00:00:00Z",
      status_message: "",
      entry_files: [],
    });

    render(
      <DeliverStage
        roundId="r-1"
        projectId={7}
        mode="deliver"
        previewUrl="https://preview.example.com/stale-lifecycle"
      />,
    );

    expect(await screen.findByText("成品预览已过期")).toBeInTheDocument();
    expect(document.querySelector("iframe")).toBeNull();
    expect(screen.queryByText("访问成品 ↗")).not.toBeInTheDocument();
  });

  it("运行中的预览可延长 24 小时并刷新到期状态", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      ...baseRound,
      acceptance_map: null,
    } as unknown as import("@/api/execution").ExecutionRound);
    const activePreview = {
      status: "running" as const,
      preview_type: "frontend" as const,
      preview_hash: "active-preview",
      preview_url: "https://preview.example.com/live",
      container_ip: "10.0.0.8",
      port: 5173,
      expires_at: "2026-07-28T08:00:00Z",
      is_expired: false,
      started_at: "2026-07-27T08:00:00Z",
      status_message: "",
      entry_files: [],
    };
    vi.mocked(getExecutionPreview)
      .mockResolvedValueOnce(activePreview)
      .mockResolvedValueOnce({
        ...activePreview,
        expires_at: "2026-07-29T08:00:00Z",
      });
    vi.mocked(extendExecutionPreview).mockResolvedValue({
      status: "extended",
      expires_at: "2026-07-29T08:00:00Z",
      new_expires_at: "2026-07-29T08:00:00Z",
    });
    const user = userEvent.setup();

    render(
      <DeliverStage
        roundId="r-1"
        projectId={7}
        mode="deliver"
        previewUrl={null}
      />,
    );

    await user.click(
      await screen.findByRole("button", { name: "延长 24 小时" }),
    );
    await waitFor(() => {
      expect(extendExecutionPreview).toHaveBeenCalledWith("r-1", 24);
      expect(getExecutionPreview).toHaveBeenCalledTimes(2);
    });
  });

  it("已停止的预览明确显示停止状态，不误报部署中", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      ...baseRound,
      acceptance_map: null,
    } as unknown as import("@/api/execution").ExecutionRound);
    vi.mocked(getExecutionPreview).mockResolvedValue({
      status: "stopped",
      preview_type: "frontend",
      preview_hash: "stopped-preview",
      preview_url: null,
      container_ip: null,
      port: null,
      expires_at: "2026-07-29T08:00:00Z",
      is_expired: false,
      started_at: "2026-07-27T08:00:00Z",
      status_message: "Preview stopped",
      entry_files: [],
    });

    render(
      <DeliverStage
        roundId="r-1"
        projectId={7}
        mode="deliver"
        previewUrl="https://preview.example.com/stale-lifecycle"
      />,
    );

    expect(await screen.findByText("成品预览已停止")).toBeInTheDocument();
    expect(document.querySelector("iframe")).toBeNull();
    expect(screen.queryByText("成品部署中…")).not.toBeInTheDocument();
  });

  it("正在停止的预览立即隐藏旧 URL，且不可继续延期", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      ...baseRound,
      acceptance_map: null,
    } as unknown as import("@/api/execution").ExecutionRound);
    vi.mocked(getExecutionPreview).mockResolvedValue({
      status: "stopping",
      preview_type: "frontend",
      preview_hash: "stopping-preview",
      preview_url: null,
      container_ip: "10.0.0.8",
      port: 5173,
      expires_at: "2026-07-29T08:00:00Z",
      is_expired: false,
      started_at: "2026-07-27T08:00:00Z",
      status_message: "Preview stopping",
      entry_files: [],
    });

    render(
      <DeliverStage
        roundId="r-1"
        projectId={7}
        mode="deliver"
        previewUrl="https://preview.example.com/stale-lifecycle"
      />,
    );

    expect(await screen.findByText("成品预览正在停止…")).toBeInTheDocument();
    expect(document.querySelector("iframe")).toBeNull();
    expect(screen.queryByRole("button", { name: "延长 24 小时" })).toBeNull();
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

  it("round_number>1:轮次徽标显示增量", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      ...baseRound,
      round_number: 2,
      acceptance_map: null,
    } as unknown as import("@/api/execution").ExecutionRound);
    vi.mocked(getExecutionPreview).mockResolvedValue(null);

    render(<DeliverStage roundId="r-1" projectId={7} mode="deliver" previewUrl={null} />);

    await waitFor(() =>
      expect(screen.getByText("第 2 轮 · 增量")).toBeInTheDocument(),
    );
  });

  it("deliver 模式 + onContinue:渲染继续迭代按钮并回调", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      ...baseRound,
      acceptance_map: null,
    } as unknown as import("@/api/execution").ExecutionRound);
    vi.mocked(getExecutionPreview).mockResolvedValue(null);
    const onContinue = vi.fn();

    const user = userEvent.setup();
    render(
      <DeliverStage
        roundId="r-1"
        projectId={7}
        mode="deliver"
        previewUrl={null}
        onContinue={onContinue}
      />,
    );

    const btn = await screen.findByRole("button", { name: "继续迭代" });
    await user.click(btn);
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it("accept 模式 + onContinue:渲染继续迭代按钮并回调", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      ...baseRound,
      acceptance_map: null,
    } as unknown as import("@/api/execution").ExecutionRound);
    vi.mocked(getExecutionPreview).mockResolvedValue(null);
    const onContinue = vi.fn();

    const user = userEvent.setup();
    render(
      <DeliverStage
        roundId="r-1"
        projectId={7}
        mode="accept"
        previewUrl={null}
        onContinue={onContinue}
      />,
    );

    const btn = await screen.findByRole("button", { name: "继续迭代" });
    await user.click(btn);
    expect(onContinue).toHaveBeenCalledTimes(1);
  });

  it("artifactType=document:渲染文档列表与内联预览,不渲染 iframe", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      ...baseRound,
      acceptance_map: null,
    } as unknown as import("@/api/execution").ExecutionRound);
    vi.mocked(getExecutionPreview).mockResolvedValue(null);
    vi.mocked(getExecutionArtifacts).mockResolvedValue([
      {
        id: "a1",
        artifact_type: "document",
        file_path: "README.md",
        file_name: "README.md",
        language: "markdown",
        size_bytes: 2048,
        storage_type: "database",
        download_url: null,
        created_at: "",
      },
      {
        id: "a2",
        artifact_type: "document",
        file_path: "data.csv",
        file_name: "data.csv",
        language: "",
        size_bytes: 4096,
        storage_type: "s3",
        download_url: "https://cdn.example.com/data.csv",
        created_at: "",
      },
      {
        id: "a3",
        artifact_type: "other",
        file_path: ".hivecore/ledger.json",
        file_name: "ledger.json",
        language: "json",
        size_bytes: 100,
        storage_type: "database",
        download_url: null,
        created_at: "",
      },
    ] as unknown as import("@/api/execution").ExecutionArtifactListItem[]);
    vi.mocked(getArtifactContent).mockResolvedValue({
      id: "a1",
      file_path: "README.md",
      content: "# 项目文档\n\n正文内容",
      content_hash: "",
      size_bytes: 2048,
    });

    render(
      <DeliverStage
        roundId="r-1"
        projectId={7}
        mode="deliver"
        previewUrl="https://preview.example.com/live"
        artifactType="document"
      />,
    );

    // 文档预览(来自 detail content)
    await waitFor(() =>
      expect(screen.getByText("项目文档")).toBeInTheDocument(),
    );
    // 文件列表包含真实文件,过滤掉 .hivecore/ 内部文件
    expect(screen.getByText("data.csv")).toBeInTheDocument();
    expect(screen.queryByText("ledger.json")).not.toBeInTheDocument();
    // document 模式不渲染 preview iframe / 访问成品
    expect(document.querySelector("iframe")).toBeNull();
    expect(screen.queryByText("访问成品 ↗")).not.toBeInTheDocument();
    // download_url 存在的文件用锚点直链
    const dl = screen.getAllByText("下载 ↓");
    expect(dl.length).toBeGreaterThan(0);
  });
});
