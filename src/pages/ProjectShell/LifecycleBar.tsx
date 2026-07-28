import type { LifecycleStage } from "@/api/lifecycle";

const STEPS: Array<{ stage: LifecycleStage; label: string }> = [
  { stage: "ideate", label: "① 说出需求" },
  { stage: "clarify", label: "② 确认方向" },
  { stage: "execute", label: "③ 团队开工" },
  { stage: "accept", label: "④ 自动验收" },
  { stage: "deliver", label: "⑤ 交付上线" },
];

export function LifecycleBar({ stage }: { stage: LifecycleStage }) {
  return (
    <nav style={{ display: "flex", gap: 32, alignItems: "center" }}>
      {STEPS.map((s) => (
        <span
          key={s.stage}
          style={{
            fontSize: 13,
            color: s.stage === stage ? "#0da5aa" : "#9cacc9",
            fontWeight: s.stage === stage ? 600 : 400,
            textDecoration: s.stage === stage ? "underline" : "none",
          }}
        >
          {s.label}
        </span>
      ))}
    </nav>
  );
}
