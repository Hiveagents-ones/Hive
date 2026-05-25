import React from "react";
import { TypewriterStream } from "../shared/TypewriterStream";

interface Props {
  codeStream: string;
  apiStream: string;
}

export const ActParallel: React.FC<Props> = ({ codeStream, apiStream }) => {
  return (
    <div>
      <h3 style={{ color: "#60a5fa", margin: "0 0 16px" }}>⚔️ 双线作战 · Code &amp; API</h3>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div style={{ background: "#1e293b", borderRadius: 8, padding: 14 }}>
          <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 6 }}>📋 代码审查</div>
          <TypewriterStream text={codeStream} placeholder="等待代码审查启动..." />
        </div>
        <div style={{ background: "#1e293b", borderRadius: 8, padding: 14 }}>
          <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 6 }}>🔌 API 测试</div>
          <TypewriterStream text={apiStream} placeholder="等待 API 测试启动..." />
        </div>
      </div>
    </div>
  );
};
