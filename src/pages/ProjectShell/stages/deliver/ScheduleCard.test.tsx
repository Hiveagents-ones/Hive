import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("@/api/scheduledRounds", () => ({
  listScheduledRounds: vi.fn(),
  createScheduledRound: vi.fn(),
  pauseScheduledRound: vi.fn(),
  resumeScheduledRound: vi.fn(),
  removeScheduledRound: vi.fn(),
  listScheduleTemplates: vi.fn(() => Promise.resolve([])),
}));

import {
  listScheduledRounds,
  createScheduledRound,
  pauseScheduledRound,
  resumeScheduledRound,
  listScheduleTemplates,
  type ScheduledRound,
  type ScheduleTemplate,
} from "@/api/scheduledRounds";
import ScheduleCard from "./ScheduleCard";

const baseRow: ScheduledRound = {
  id: "s-1",
  project: 7,
  name: "每日巡检",
  requirement_template: "检查首页是否正常",
  options: {},
  interval_minutes: 1440,
  enabled: true,
  next_run_at: "2026-08-01T09:00:00Z",
  last_round_id: null,
  consecutive_failures: 0,
  max_consecutive_failures: 3,
  bundle_version: "",
  created_at: "",
  updated_at: "",
};

describe("ScheduleCard", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("列表渲染:名称、间隔人性化、运行状态", async () => {
    vi.mocked(listScheduledRounds).mockResolvedValue([baseRow]);

    render(<ScheduleCard projectId={7} />);

    await waitFor(() => expect(screen.getByText("每日巡检")).toBeInTheDocument());
    expect(screen.getByText(/每天/)).toBeInTheDocument();
    expect(screen.getByText("运行中")).toBeInTheDocument();
  });

  it("空态:展示引导文案", async () => {
    vi.mocked(listScheduledRounds).mockResolvedValue([]);

    render(<ScheduleCard projectId={7} />);

    await waitFor(() =>
      expect(screen.getByText(/还没有周期任务/)).toBeInTheDocument(),
    );
  });

  it("自动暂停行:显示连续失败警示与已暂停状态", async () => {
    vi.mocked(listScheduledRounds).mockResolvedValue([
      { ...baseRow, enabled: false, consecutive_failures: 3, max_consecutive_failures: 3 },
    ]);

    render(<ScheduleCard projectId={7} />);

    await waitFor(() =>
      expect(screen.getByText("连续失败已自动暂停")).toBeInTheDocument(),
    );
    expect(screen.getByText("已暂停")).toBeInTheDocument();
  });

  it("创建提交:调用 createScheduledRound 并刷新列表", async () => {
    vi.mocked(listScheduledRounds).mockResolvedValue([]);
    vi.mocked(createScheduledRound).mockResolvedValue(baseRow);
    const user = userEvent.setup();

    render(<ScheduleCard projectId={7} />);
    await waitFor(() =>
      expect(screen.getByText(/还没有周期任务/)).toBeInTheDocument(),
    );

    await user.click(screen.getByText("+ 新建周期任务"));
    await user.type(screen.getByPlaceholderText("任务名称"), "夜间回归");
    await user.type(screen.getByPlaceholderText(/需求模板/), "跑一遍");

    // 提交后列表刷新时返回新建行
    vi.mocked(listScheduledRounds).mockResolvedValue([baseRow]);
    await user.click(screen.getByRole("button", { name: "创建" }));

    await waitFor(() =>
      expect(createScheduledRound).toHaveBeenCalledWith(
        expect.objectContaining({
          project: 7,
          name: "夜间回归",
          requirement_template: "跑一遍",
          interval_minutes: 1440,
        }),
      ),
    );
    await waitFor(() => expect(screen.getByText("每日巡检")).toBeInTheDocument());
  });

  it("暂停操作:调用 pauseScheduledRound", async () => {
    vi.mocked(listScheduledRounds).mockResolvedValue([baseRow]);
    vi.mocked(pauseScheduledRound).mockResolvedValue({ ...baseRow, enabled: false });
    const user = userEvent.setup();

    render(<ScheduleCard projectId={7} />);
    await waitFor(() => expect(screen.getByText("每日巡检")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "暂停" }));

    await waitFor(() => expect(pauseScheduledRound).toHaveBeenCalledWith("s-1"));
  });

  it("恢复操作:调用 resumeScheduledRound", async () => {
    vi.mocked(listScheduledRounds).mockResolvedValue([{ ...baseRow, enabled: false }]);
    vi.mocked(resumeScheduledRound).mockResolvedValue(baseRow);
    const user = userEvent.setup();

    render(<ScheduleCard projectId={7} />);
    await waitFor(() => expect(screen.getByText("每日巡检")).toBeInTheDocument());

    await user.click(screen.getByRole("button", { name: "恢复" }));

    await waitFor(() => expect(resumeScheduledRound).toHaveBeenCalledWith("s-1"));
  });

  it("点击模板 chip 填充表单字段", async () => {
    vi.mocked(listScheduledRounds).mockResolvedValue([]);
    const tmpl: ScheduleTemplate = {
      key: "weekly-report",
      name: "每周经营周报",
      description: "每周自动生成经营周报",
      requirement_template: "产出一份结构化的《本周经营周报》",
      interval_minutes: 10080,
      options: {},
    };
    vi.mocked(listScheduleTemplates).mockResolvedValue([tmpl]);
    const user = userEvent.setup();

    render(<ScheduleCard projectId={7} />);
    await waitFor(() =>
      expect(screen.getByText(/还没有周期任务/)).toBeInTheDocument(),
    );

    await user.click(screen.getByText("+ 新建周期任务"));
    // 模板 chip 渲染(注意 "+ 新建" 按钮已切换为 "取消",chip 是唯一的模板名)
    const chip = await screen.findByRole("button", { name: "每周经营周报" });
    await user.click(chip);

    expect((screen.getByPlaceholderText("任务名称") as HTMLInputElement).value).toBe(
      "每周经营周报",
    );
    expect(
      (screen.getByPlaceholderText(/需求模板/) as HTMLTextAreaElement).value,
    ).toBe("产出一份结构化的《本周经营周报》");
    // interval_minutes 10080 → 预设匹配到 "每周"
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("weekly");
  });
});
