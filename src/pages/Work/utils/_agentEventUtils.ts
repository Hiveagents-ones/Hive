/**
 * Agent 事件处理共享工具函数
 *
 * 从 WorkPreview.tsx 提取，供 AgentWorkTree 和 WorkPreview 共用。
 */

import type { AgentEvent, ToolEvent, ArtifactEvent } from "@/api/execution";
import type { WorkRound } from "@/type/work";

/**
 * Format agent event message, converting raw Python Requirement object
 * strings to user-friendly text.
 *
 * Args:
 *   message (`string | undefined`):
 *     The raw message string
 *   eventType (`string | undefined`):
 *     The event type for fallback text
 *
 * Returns:
 *   `string`:
 *     The formatted message
 */
export function formatAgentMessage(
  message: string | undefined,
  eventType?: string,
): string {
  if (!message) return "";

  // 检测是否是 Python Requirement 对象格式
  if (message.startsWith("Requirement(")) {
    // 尝试提取 notes 字段内容
    const notesMatch = message.match(/notes='([^']*(?:\\'[^']*)*)'/);
    if (notesMatch) {
      // 还原转义的换行符和引号
      const notes = notesMatch[1].replace(/\\n/g, "\n").replace(/\\'/g, "'");

      // 如果内容太长，截取需求标题部分（第一行）
      const firstLine = notes.split("\n")[0].trim();
      if (firstLine) {
        return firstLine;
      }
    }
    // 如果无法提取 notes，返回简短的事件描述
    return eventType === "agent_started" ? "开始处理任务" : "任务处理中";
  }

  // 非 Requirement 格式，直接返回原消息
  return message;
}

/**
 * Get Chinese label for an event type.
 *
 * Args:
 *   eventType (`string | undefined`):
 *     The event type string
 *
 * Returns:
 *   `string`:
 *     The Chinese label
 */
export function getEventTypeLabel(eventType?: string): string {
  switch (eventType) {
    case "agent_started":
      return "开始执行";
    case "agent_completed":
      return "执行完成";
    case "agent_error":
      return "执行出错";
    case "thinking":
      return "思考中";
    case "tool_call_start":
      return "调用工具";
    case "tool_call_end":
      return "工具返回";
    // A2A event types
    case "agent_artifact":
      return "交付文件";
    case "collecting":
      return "收集产物";
    case "collected":
      return "收集完成";
    default:
      return eventType || "处理中";
  }
}

/**
 * Get colour for a task status.
 *
 * Args:
 *   status (`string`):
 *     The task status
 *
 * Returns:
 *   `string`:
 *     The hex colour string
 */
export function getTaskStatusColor(status: string): string {
  switch (status) {
    case "completed":
      return "#52c41a";
    case "in_progress":
      return "#1890ff";
    case "failed":
      return "#ff4d4f";
    case "blocked":
      return "#faad14";
    case "pending":
    default:
      return "#d9d9d9";
  }
}

/**
 * Check whether an agent name belongs to an internal/system agent.
 *
 * Args:
 *   name (`string`):
 *     The agent name
 *
 * Returns:
 *   `boolean`:
 *     True if the agent is internal
 */
export function isInternalAgent(name: string): boolean {
  return (
    name === "acceptance_agent" || name === "scaffold" || name === "框架搭建"
  );
}

/**
 * Create a matcher function that checks whether an event belongs to
 * a specific agent by display name or agent ID (agentNo).
 *
 * Args:
 *   agentName (`string | undefined`):
 *     The agent display name
 *   agentNo (`string | undefined`):
 *     The agent unique identifier (e.g. "metaso-AhYo7Rup")
 *
 * Returns:
 *   `(eventAgentName: string) => boolean`:
 *     A predicate that returns true when the event agent matches
 */
export function createAgentMatcher(
  agentName?: string,
  agentNo?: string,
): (eventAgentName: string) => boolean {
  return (eventAgentName: string) => {
    if (!agentName && !agentNo) return true;
    if (!eventAgentName) return false;
    // Exact match
    if (eventAgentName === agentName || eventAgentName === agentNo) return true;
    // Partial match: agentNo may appear as substring (e.g. event uses
    // "metaso_d0827d54" while agentNo is "metaso_d0827d54" or vice-versa)
    if (agentNo && (eventAgentName.includes(agentNo) || agentNo.includes(eventAgentName))) return true;
    // Case-insensitive name match (handles simplified/traditional Chinese etc.)
    if (agentName && eventAgentName.toLowerCase() === agentName.toLowerCase()) return true;
    return false;
  };
}

/**
 * Group AgentEvent and ToolEvent into Think→Act rounds by timestamp.
 *
 * Algorithm:
 * 1. Merge all agentEvents + toolEvents into a unified timeline
 * 2. Sort by timestamp ascending
 * 3. A `thinking` event opens a new round; subsequent tool_calls belong to it
 * 4. Non-thinking agent events (agent_started, agent_completed, agent_error)
 *    are added as think items to the current round without opening a new one
 * 5. Every round follows Think→Act pattern
 *
 * Args:
 *   agentEvents (`AgentEvent[]`):
 *     All agent events (thinking, agent_started, agent_completed, etc.)
 *   toolEvents (`ToolEvent[]`):
 *     Tool call events
 *   artifacts (`ArtifactEvent[] | undefined`):
 *     Optional artifact events to attach to rounds
 *
 * Returns:
 *   `WorkRound[]`:
 *     Array of Think→Act rounds
 */
export function groupEventsIntoRounds(
  agentEvents: AgentEvent[],
  toolEvents: ToolEvent[],
  artifacts?: ArtifactEvent[],
): WorkRound[] {
  // 1. Convert all agent events — mark `thinking` as round-breaking
  const agentEvts = agentEvents.map((e) => ({
    type: "think" as const,
    breaksRound: e.eventType === "thinking",
    timestamp: e.timestamp || "",
    data: {
      eventType: e.eventType || "",
      message: e.message || e.agentName,
      timestamp: e.timestamp,
    },
  }));

  // 2. Convert tool events
  const toolEvts = toolEvents.map((e) => ({
    type: "tool" as const,
    breaksRound: false,
    timestamp: e.timestamp || "",
    data: {
      toolName: e.toolName,
      subtype: e.subtype,
      success: e.success,
      description: e.description,
      timestamp: e.timestamp,
    },
  }));

  // 3. Merge and sort by timestamp
  type UnifiedEvent =
    | {
        type: "think";
        breaksRound: boolean;
        timestamp: string;
        data: WorkRound["thinkItems"][0];
      }
    | {
        type: "tool";
        breaksRound: boolean;
        timestamp: string;
        data: WorkRound["toolItems"][0];
      };

  const timeline: UnifiedEvent[] = [
    ...(agentEvts as UnifiedEvent[]),
    ...(toolEvts as UnifiedEvent[]),
  ].sort((a, b) => (a.timestamp || "").localeCompare(b.timestamp || ""));

  // 4. Group into rounds
  //    - `thinking` events break the current round and start a new one
  //    - other agent events (agent_started etc.) go into current round's thinkItems
  const rounds: WorkRound[] = [];
  let currentRound: WorkRound = {
    roundIndex: 0,
    thinkItems: [],
    toolItems: [],
  };

  for (const event of timeline) {
    if (event.type === "think") {
      if (event.breaksRound) {
        // `thinking` event — save current round if non-empty, start new one
        if (
          currentRound.thinkItems.length > 0 ||
          currentRound.toolItems.length > 0
        ) {
          rounds.push(currentRound);
          currentRound = {
            roundIndex: rounds.length,
            thinkItems: [],
            toolItems: [],
          };
        }
        currentRound.thinkItems.push(event.data);
      } else {
        // Non-thinking agent event (agent_started, etc.) — add to current
        // round's thinkItems without breaking the round
        currentRound.thinkItems.push(event.data);
      }
    } else {
      currentRound.toolItems.push(event.data);
    }
  }

  // Push the last round
  if (
    currentRound.thinkItems.length > 0 ||
    currentRound.toolItems.length > 0
  ) {
    rounds.push(currentRound);
  }

  // 5. Ensure every round with toolItems has a thinkItem (Think→Act pattern)
  //    If the first round has tools but no think events, add a synthetic one.
  for (const round of rounds) {
    if (round.thinkItems.length === 0 && round.toolItems.length > 0) {
      round.thinkItems.push({
        eventType: "agent_started",
        message: "开始执行任务",
        timestamp: round.toolItems[0].timestamp,
      });
    }
  }

  // 6. Attach artifacts to the last round that has tool items
  if (artifacts && artifacts.length > 0) {
    const lastRoundWithTools = [...rounds]
      .reverse()
      .find((r) => r.toolItems.length > 0);
    if (lastRoundWithTools) {
      lastRoundWithTools.artifacts = artifacts.map((a) => ({
        fileName: a.fileName,
        language: a.language,
        sizeBytes: a.sizeBytes,
      }));
    }
  }

  return rounds;
}
