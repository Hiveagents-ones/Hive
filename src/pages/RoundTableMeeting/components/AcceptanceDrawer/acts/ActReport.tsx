import React from "react";
import { Link } from "react-router-dom";

interface Props {
  finalScore: number;
  status: "passed" | "failed" | "error";
  roundId: string;
}

export const ActReport: React.FC<Props> = ({ finalScore, status, roundId }) => {
  const color = status === "passed" ? "#4ade80" : status === "failed" ? "#f87171" : "#fde047";
  return (
    <div style={{ textAlign: "center", padding: "20px 0" }}>
      <h3 style={{ color: "#60a5fa", margin: "0 0 16px" }}>🎯 闭幕 · 报告</h3>
      <div style={{ fontSize: 48, fontWeight: 800, color, fontFamily: "SF Mono, Menlo, monospace" }}>
        {finalScore.toFixed(1)}
      </div>
      <div style={{ fontSize: 16, color, marginTop: 8 }}>
        验收 {status.toUpperCase()}
      </div>
      <Link
        to={`/desk/${roundId}`}
        style={{
          display: "inline-block", marginTop: 24,
          background: "#1e3a8a", color: "#fff",
          padding: "10px 24px", borderRadius: 8, textDecoration: "none",
        }}
      >
        → 查看完整报告
      </Link>
    </div>
  );
};
