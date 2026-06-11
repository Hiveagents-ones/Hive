import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router-dom";
import { Tabs, Empty, Spin, Alert } from "antd";
import ReactMarkdown from "react-markdown";
import RoundContextTabs from "@/components/RoundContextTabs/RoundContextTabs";
import {
  listArtifacts,
  getArtifactContent,
  type ExecutionArtifactListItem,
} from "@/api/execution";
import styles from "./Desk.module.css";

/**
 * Parse the inner-round number embedded in an acceptance report's
 * ``file_path``. The container writes
 * ``reports/acceptance_report_round{N}_{status}.md`` (see
 * ``orchestration/_acceptance.py``). Legacy reports without a ``round``
 * segment default to round 1 so they still render.
 */
function extractRoundNum(filePath: string): number {
  const match = filePath.match(/acceptance_report_round(\d+)_/);
  if (match) return parseInt(match[1], 10);
  return 1;
}

interface ReportTab {
  roundNum: number;
  artifact: ExecutionArtifactListItem;
}

const Desk = () => {
  const { roundId } = useParams<{ roundId: string }>();
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [reports, setReports] = useState<ReportTab[]>([]);
  const [activeKey, setActiveKey] = useState<string>("");
  // Content cache keyed by artifact id so switching tabs does not
  // re-fetch (acceptance reports do not change post-completion).
  const [contentCache, setContentCache] = useState<Record<string, string>>({});
  const [contentLoading, setContentLoading] = useState<boolean>(false);
  const [contentError, setContentError] = useState<string | null>(null);

  // ── Phase 1: list artifacts and pick the acceptance reports ─────
  useEffect(() => {
    if (!roundId) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        // Server-side prefix filter so a 7-agent round with 60+
        // deliverables doesn't force us to page through everything
        // just to find the handful of acceptance reports.
        const list = await listArtifacts({
          round: roundId,
          file_path_prefix: "reports/acceptance_report_",
        });
        const reportRows = list
          .map<ReportTab>((a) => ({
            roundNum: extractRoundNum(a.file_path),
            artifact: a,
          }))
          .sort((a, b) => a.roundNum - b.roundNum);
        if (cancelled) return;
        setReports(reportRows);
        if (reportRows.length > 0) {
          // Default to the latest round so users land on the most
          // recent acceptance immediately.
          setActiveKey(String(reportRows[reportRows.length - 1].roundNum));
        }
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "加载验收报告列表失败",
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [roundId]);

  // ── Phase 2: lazy-load the selected report's markdown content ───
  const activeReport = useMemo(
    () => reports.find((r) => String(r.roundNum) === activeKey),
    [reports, activeKey],
  );
  useEffect(() => {
    if (!activeReport) return;
    const { id, download_url } = activeReport.artifact;
    if (contentCache[id] !== undefined) return;
    let cancelled = false;
    (async () => {
      setContentLoading(true);
      setContentError(null);
      // Prefer the backend content endpoint — server-side fetch from
      // S3 avoids any CDN/CORS issues on the user's network (the staging
      // media.yisuitec.com CNAME refuses direct browser fetches).
      // Falls back to the CDN URL only if the API path fails AND a
      // download_url is available.
      try {
        try {
          const data = await getArtifactContent(id);
          if (cancelled) return;
          setContentCache((prev) => ({ ...prev, [id]: data.content || "" }));
          return;
        } catch (apiErr) {
          console.warn("[Desk] backend content fetch failed", apiErr);
        }
        if (download_url) {
          try {
            const resp = await fetch(download_url);
            if (!resp.ok) {
              throw new Error(`CDN fetch failed (${resp.status})`);
            }
            const text = await resp.text();
            if (cancelled) return;
            setContentCache((prev) => ({ ...prev, [id]: text }));
            return;
          } catch (cdnErr) {
            if (cancelled) return;
            setContentError(
              cdnErr instanceof Error
                ? cdnErr.message
                : "加载验收报告内容失败",
            );
          }
        } else {
          setContentError("加载验收报告内容失败");
        }
      } finally {
        if (!cancelled) setContentLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeReport, contentCache]);

  const tabItems = useMemo(
    () =>
      reports.map((r) => ({
        key: String(r.roundNum),
        label: r.roundNum === 1 ? "第 1 轮 · 首轮" : `第 ${r.roundNum} 轮`,
      })),
    [reports],
  );

  const activeContent =
    activeReport && contentCache[activeReport.artifact.id];

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <RoundContextTabs roundId={roundId || ""} active="desk" />
      </div>

      <div className={styles.body}>
        <div className={styles.card}>
          <div className={styles.cardHeader}>
            <div className={styles.cardTitle}>验收报告</div>
            <div className={styles.cardSubtitle}>
              每一轮共识 + 执行结束后由 Manager 出具
            </div>
          </div>

          {loading ? (
            <div className={styles.center}>
              <Spin tip="加载验收报告列表..." />
            </div>
          ) : error ? (
            <Alert type="error" message={error} showIcon />
          ) : reports.length === 0 ? (
            <Empty
              description="本 round 暂无验收报告"
              style={{ marginTop: 32 }}
            />
          ) : (
            <>
              <Tabs
                activeKey={activeKey}
                onChange={setActiveKey}
                items={tabItems}
                className={styles.roundTabs}
              />
              <div className={styles.markdownBox}>
                {contentLoading ? (
                  <div className={styles.center}>
                    <Spin tip="加载报告内容..." />
                  </div>
                ) : contentError ? (
                  <Alert type="warning" message={contentError} showIcon />
                ) : activeContent ? (
                  <ReactMarkdown>{activeContent}</ReactMarkdown>
                ) : (
                  <Empty description="报告内容为空" />
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default Desk;
