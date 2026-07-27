import { act, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ExecutionRound } from "@/api/execution";
import { getExecutionRound } from "@/api/execution";
import { RoundMetrics } from "./RoundMetrics";

vi.mock("@/api/execution", () => ({
  getExecutionRound: vi.fn(),
}));

const handleApiError = vi.fn();
vi.mock("@/contexts/AppContext", () => ({
  useAppContext: () => ({ handleApiError }),
}));

const dispose = vi.fn();
const setOption = vi.fn();
vi.mock("echarts", () => ({
  init: vi.fn(() => ({ dispose, setOption })),
}));

function renderMetrics() {
  return render(
    <MemoryRouter initialEntries={["/admin/rounds/round-14/metrics"]}>
      <Routes>
        <Route
          path="/admin/rounds/:roundId/metrics"
          element={<RoundMetrics />}
        />
      </Routes>
    </MemoryRouter>,
  );
}

describe("RoundMetrics", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders the current per_requirement acceptance shape", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      id: "round-14",
      status: "completed",
      total_requirements: 2,
      passed_requirements: 1,
      failed_requirements: 1,
      total_tokens: 100,
      total_cost_usd: 1.25,
      total_llm_calls: 3,
      acceptance_map: {
        score: 0.5,
        status: "partial",
        per_requirement: {
          "req-a": { passed: true, score: 1, reason: "ok" },
          "req-b": { passed: false, score: 0, reason: "failed" },
        },
      },
    } as unknown as ExecutionRound);

    await act(async () => {
      renderMetrics();
    });

    expect(await screen.findByText("Round Metrics")).toBeInTheDocument();
    expect(screen.getByText("req-a")).toBeInTheDocument();
    expect(screen.getByText("req-b")).toBeInTheDocument();
    expect(screen.getByText("1/1 criteria")).toBeInTheDocument();
    expect(screen.getByText("0/1 criteria")).toBeInTheDocument();
    expect(getExecutionRound).toHaveBeenCalledTimes(1);
  });

  it("keeps rendering legacy criteria_results acceptance rows", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      id: "legacy-round",
      status: "completed",
      total_requirements: 1,
      passed_requirements: 0,
      failed_requirements: 1,
      total_tokens: 0,
      total_cost_usd: 0,
      total_llm_calls: 0,
      acceptance_map: {
        "req-legacy": {
          is_passed: false,
          pass_rate: 0.5,
          criteria_results: [
            { criterion: "first", passed: true },
            { criterion: "second", passed: false },
          ],
        },
      },
    } as unknown as ExecutionRound);

    await act(async () => {
      renderMetrics();
    });

    expect(await screen.findByText("req-legacy")).toBeInTheDocument();
    expect(screen.getByText("1/2 criteria")).toBeInTheDocument();
    expect(getExecutionRound).toHaveBeenCalledTimes(1);
  });

  it("normalizes status-only and 0-100 acceptance scores", async () => {
    vi.mocked(getExecutionRound).mockResolvedValue({
      id: "mixed-scale-round",
      status: "completed",
      total_requirements: 3,
      passed_requirements: 2,
      failed_requirements: 1,
      total_tokens: 0,
      total_cost_usd: 0,
      total_llm_calls: 0,
      acceptance_map: {
        per_requirement: {
          "req-status": { status: "passed", score: 95 },
          "req-negative": { passed: false, score: -5 },
          "req-overflow": { passed: true, score: 150 },
        },
      },
    } as unknown as ExecutionRound);

    await act(async () => {
      renderMetrics();
    });

    const statusRow = screen.getByText("req-status").closest("li");
    const negativeRow = screen.getByText("req-negative").closest("li");
    const overflowRow = screen.getByText("req-overflow").closest("li");
    expect(statusRow).not.toBeNull();
    expect(negativeRow).not.toBeNull();
    expect(overflowRow).not.toBeNull();
    expect(within(statusRow!).getByText("1/1 criteria")).toBeInTheDocument();
    expect(within(statusRow!).getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "95",
    );
    expect(within(negativeRow!).getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    expect(within(overflowRow!).getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
  });
});
