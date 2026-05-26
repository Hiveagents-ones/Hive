import React from "react";
import { Link } from "react-router-dom";
import { FileTextOutlined } from "@ant-design/icons";
import styles from "./ActReport.module.css";

interface Props {
  finalScore: number;
  status: "passed" | "failed" | "error";
  roundId: string;
}

const MOCK_TAGS = [
  { label: "接口", result: "PASS" as const },
  { label: "UI", result: "PASS" as const },
  { label: "质量", result: "PASS" as const },
  { label: "边界", result: "FAIL" as const },
];

export const ActReport: React.FC<Props> = ({ finalScore, status }) => {
  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <span className={styles.actBadge}>ACT5</span>
        <span className={styles.actTitle}>闭幕 · 报告</span>
      </div>
      <div className={styles.content}>
        <div className={styles.score}>{finalScore}</div>
        <div className={styles.grade}>EXCELLENT</div>
        <div className={styles.tagList}>
          {MOCK_TAGS.map((t, i) => (
            <span
              key={i}
              className={`${styles.dimTag} ${t.result === "FAIL" ? styles.dimTagFail : ""}`}
            >
              {t.label} {t.result}
            </span>
          ))}
        </div>
        <Link to="/" className={styles.reportBtn}>
          <FileTextOutlined />
          查看完成报告
        </Link>
      </div>
    </div>
  );
};
