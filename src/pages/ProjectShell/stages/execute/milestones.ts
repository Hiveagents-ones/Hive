export interface Milestone {
  key: string;
  agentName: string | null;
  text: string;
  tone: "done" | "active" | "info";
  at: number;
}

const IGNORED_EVENTS = new Set([
  "heartbeat",
  "connected",
  "agent_thinking",
  "agent_thinking_delta",
  "collaboration_message",
  "topology_update",
]);

interface MilestoneRule {
  tone: Milestone["tone"];
  text: (agentName: string | null) => string;
}

const RULES: Record<string, MilestoneRule> = {
  execution_started: { tone: "info", text: () => "团队已开工" },
  agent_started: { tone: "active", text: (a) => `${a ?? "Agent"} 开始工作` },
  agent_completed: { tone: "done", text: (a) => `${a ?? "Agent"} 完成了当前任务` },
  agent_error: { tone: "info", text: (a) => `${a ?? "Agent"} 遇到问题,正在重试` },
  artifact_created: { tone: "done", text: (a) => `${a ?? "团队"} 产出了新文件` },
  requirement_changed: { tone: "info", text: () => "需求进度更新" },
  round_completed: { tone: "info", text: () => "本轮工作完成,进入验收" },
  execution_completed: { tone: "info", text: () => "执行完成" },
  execution_failed: { tone: "info", text: () => "本轮未达标,自动返工中" },
  delivery_ready: { tone: "done", text: () => "交付物已就绪" },
};

let _seq = 0;

export function milestoneFromEvent(
  eventType: string,
  data: Record<string, unknown>,
  now: number = Date.now(),
): Milestone | null {
  if (IGNORED_EVENTS.has(eventType)) return null;
  const rule = RULES[eventType];
  if (!rule) return null;
  const agentName =
    typeof data.agent_name === "string" ? data.agent_name : null;
  _seq += 1;
  return {
    key: `${eventType}-${now}-${_seq}`,
    agentName,
    text: rule.text(agentName),
    tone: rule.tone,
    at: now,
  };
}
