import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { Card, Progress, Spin, Statistic, Empty, message } from "antd";
import * as echarts from "echarts";
import { getExecutionRound } from "@/api/execution";
import type { ExecutionRound } from "@/api/execution";
import { useAppContext } from "@/contexts/AppContext";
import "./RoundMetrics.css";

/**
 * v106 T5 MVP — Round metrics dashboard.
 *
 * Shows per-round acceptance breakdown for operator-level triage.
 * Data source: existing getExecutionRound() endpoint (no backend
 * migration).  Only visualises fields currently in the serializer:
 *   - acceptance_map (per-requirement pass_rate + criteria)
 *   - passed_requirements / failed_requirements / total_requirements
 *   - total_tokens / total_cost_usd
 */
export function RoundMetrics() {
  const { roundId } = useParams<{ roundId: string }>();
  const { handleApiError } = useAppContext();
  const [round, setRound] = useState<ExecutionRound | null>(null);
  const [loading, setLoading] = useState(true);
  const donutRef = useRef<HTMLDivElement>(null);
  const donutChart = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!roundId) return;
    let alive = true;
    (async () => {
      try {
        const data = await getExecutionRound(roundId);
        if (alive) setRound(data);
      } catch (err) {
        handleApiError(err);
      } finally {
        if (alive) setLoading(false);
      }
    })();
    return () => {
      alive = false;
    };
  }, [roundId]);

  useEffect(() => {
    if (!round || !donutRef.current) return;
    if (!donutChart.current) {
      donutChart.current = echarts.init(donutRef.current);
    }
    const total = round.total_requirements || 0;
    const passed = round.passed_requirements || 0;
    const failed = round.failed_requirements || 0;
    const pending = Math.max(0, total - passed - failed);
    donutChart.current.setOption({
      tooltip: { trigger: "item" },
      legend: { bottom: 0 },
      series: [
        {
          type: "pie",
          radius: ["45%", "70%"],
          data: [
            { value: passed, name: "Passed", itemStyle: { color: "#52c41a" } },
            { value: failed, name: "Failed", itemStyle: { color: "#ff4d4f" } },
            { value: pending, name: "Pending", itemStyle: { color: "#d9d9d9" } },
          ],
          label: { show: true, formatter: "{b}: {c}" },
        },
      ],
    });
    return () => {
      donutChart.current?.dispose();
      donutChart.current = null;
    };
  }, [round]);

  if (loading) {
    return (
      <div className="round-metrics-loading">
        <Spin size="large" />
      </div>
    );
  }
  if (!round) {
    return (
      <div className="round-metrics-empty">
        <Empty description="未找到该执行轮" />
      </div>
    );
  }

  const acceptance = round.acceptance_map || {};
  const reqEntries = Object.entries(acceptance);

  return (
    <div className="round-metrics-page">
      <header className="round-metrics-header">
        <h1>Round Metrics</h1>
        <code>{round.id}</code>
        <span className="round-metrics-status">status: {round.status}</span>
      </header>

      <section className="round-metrics-stats">
        <Card>
          <Statistic
            title="Requirements"
            value={`${round.passed_requirements}/${round.total_requirements}`}
          />
        </Card>
        <Card>
          <Statistic
            title="LLM Calls"
            value={round.total_llm_calls ?? 0}
          />
        </Card>
        <Card>
          <Statistic
            title="Tokens"
            value={(round.total_tokens ?? 0).toLocaleString()}
          />
        </Card>
        <Card>
          <Statistic
            title="Cost (USD)"
            value={(round.total_cost_usd ?? 0).toFixed(3)}
            prefix="$"
          />
        </Card>
      </section>

      <section className="round-metrics-grid">
        <Card title="Acceptance outcome" className="round-metrics-donut">
          <div ref={donutRef} className="round-metrics-donut-canvas" />
        </Card>

        <Card title="Per-requirement pass rate" className="round-metrics-bars">
          {reqEntries.length === 0 ? (
            <Empty description="acceptance_map 为空" />
          ) : (
            <ul className="round-metrics-reqlist">
              {reqEntries.map(([rid, r]) => {
                const pct = Math.round((r.pass_rate || 0) * 100);
                const passedCount = r.criteria_results.filter(
                  (c) => c.passed,
                ).length;
                const totalCount = r.criteria_results.length;
                return (
                  <li key={rid} className="round-metrics-req">
                    <div className="round-metrics-req-head">
                      <code>{rid}</code>
                      <span>
                        {passedCount}/{totalCount} criteria
                      </span>
                    </div>
                    <Progress
                      percent={pct}
                      status={r.is_passed ? "success" : "exception"}
                      size="small"
                    />
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}

export default RoundMetrics;
