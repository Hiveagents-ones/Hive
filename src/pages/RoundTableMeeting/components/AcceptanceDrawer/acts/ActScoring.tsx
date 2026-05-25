import React from "react";
import { TypewriterStream } from "../shared/TypewriterStream";
import { Scoreboard } from "../shared/Scoreboard";
import type { PerReq } from "../types";

interface Props {
  scoringStream: string;
  finalScore: number | null;
  perRequirement: PerReq[] | null;
}

export const ActScoring: React.FC<Props> = ({
  scoringStream, finalScore, perRequirement,
}) => {
  const hasFinal = finalScore !== null && perRequirement !== null;
  return (
    <div>
      <h3 style={{ color: "#60a5fa", margin: "0 0 16px" }}>⚖️ 合议庭 · 评分</h3>
      {hasFinal ? (
        <Scoreboard finalScore={finalScore!} perRequirement={perRequirement!} />
      ) : (
        <div>
          <div style={{ fontSize: 18, color: "#fde047", marginBottom: 16 }}>
            ⟳ 评分中...
          </div>
          <TypewriterStream text={scoringStream} placeholder="等待 LLM 评分..." />
        </div>
      )}
    </div>
  );
};
