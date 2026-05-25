import React from "react";
import { BigScreen } from "../shared/BigScreen";
import { TypewriterStream } from "../shared/TypewriterStream";
import type { Screenshot, ToolCall } from "../types";

interface Props {
  uxStream: string;
  uxScreenshots: Screenshot[];
  currentTool: ToolCall | null;
}

export const ActUX: React.FC<Props> = ({ uxStream, uxScreenshots, currentTool }) => {
  return (
    <div>
      <h3 style={{ color: "#60a5fa", margin: "0 0 16px" }}>🎭 UX 真人秀</h3>
      <BigScreen screenshots={uxScreenshots} currentTool={currentTool} />
      <div style={{ marginTop: 16 }}>
        <TypewriterStream text={uxStream} placeholder="等待 UX 验证启动..." />
      </div>
    </div>
  );
};
