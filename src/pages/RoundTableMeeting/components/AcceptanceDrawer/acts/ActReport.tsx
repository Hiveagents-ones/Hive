import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { FileTextOutlined } from "@ant-design/icons";
import type { PerReq } from "../types";
import styles from "./ActReport.module.css";

interface Props {
  finalScore: number | null;
  status: "running" | "passed" | "failed" | "error";
  perRequirement: PerReq[] | null;
  roundId: string;
  onToggle?: () => void;
}

// Grade label mirrors the real acceptance status published by the backend
// (acceptance_completed → useAcceptanceData), instead of a fixed "EXCELLENT".
const GRADE_LABEL: Record<Props["status"], string> = {
  running: "验收进行中",
  passed: "PASSED",
  failed: "FAILED",
  error: "ERROR",
};

export const ActReport: React.FC<Props> = ({
  finalScore,
  status,
  perRequirement,
  roundId,
  onToggle,
}) => {
  const navigate = useNavigate();
  // No mock default score: when the round is still running or the result
  // hasn't arrived yet (e.g. the drawer was reopened on a live round via
  // persisted localAct), show a neutral waiting state instead of a fake 82.
  const pending = status === "running" || finalScore === null;
  const isFail = status === "failed" || status === "error";

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    onToggle?.();
    setTimeout(() => {
      navigate(`/desk/${roundId}`);
    }, 300);
  };

  // One PASS/FAIL chip per requirement, straight from the acceptance
  // result — no mock dimensions. Empty when the breakdown isn't in yet.
  const tags = (perRequirement ?? []).map((r) => ({
    label: r.reqId,
    result: r.passed ? ("PASS" as const) : ("FAIL" as const),
  }));

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.actBadge}>ACT5</span>
        <span className={styles.actTitle}>闭幕 · 报告</span>
      </div>
      <div className={styles.content}>
        {pending ? (
          <>
            <div className={styles.score} data-testid="report-pending">
              —
            </div>
            <div className={styles.grade}>验收进行中…</div>
          </>
        ) : (
          <>
            <div
              className={`${styles.score} ${isFail ? styles.scoreFail : ""}`}
            >
              {finalScore}
            </div>
            <div
              className={`${styles.grade} ${isFail ? styles.gradeFail : ""}`}
            >
              {GRADE_LABEL[status]}
            </div>
            {tags.length > 0 && (
              <div className={styles.tagList}>
                {tags.map((t, i) => (
                  <span
                    key={i}
                    className={`${styles.dimTag} ${t.result === "FAIL" ? styles.dimTagFail : ""}`}
                  >
                    {t.label} {t.result}
                  </span>
                ))}
              </div>
            )}
          </>
        )}
        <Link
          to={`/desk/${roundId}`}
          className={styles.reportBtn}
          onClick={handleClick}
        >
          <FileTextOutlined />
          查看完整报告
        </Link>
      </div>
    </div>
  );
};
