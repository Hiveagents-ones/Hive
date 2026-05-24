import React from "react";

interface Props {
  prepEvents: { label: string; ok: boolean }[];
}

export const ActPrep: React.FC<Props> = ({ prepEvents }) => {
  return (
    <div>
      <h3 style={{ color: "#60a5fa", margin: "0 0 16px" }}>🎬 开场 · 准备</h3>
      <ul style={{ listStyle: "none", padding: 0, fontFamily: "SF Mono, Menlo, monospace" }}>
        {prepEvents.map((evt) => (
          <li
            key={evt.label}
            data-testid={`prep-item-${evt.label}`}
            style={{ padding: "6px 0", color: evt.ok ? "#4ade80" : "#fde047" }}
          >
            {evt.ok ? "✓" : "⟳"} {evt.label}
          </li>
        ))}
      </ul>
    </div>
  );
};
