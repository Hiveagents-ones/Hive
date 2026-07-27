import { useEffect, useState } from "react";
import { getProjectTeam } from "@/api/project";

/**
 * Fetch a project's team once and build a lookup from runtime agent number
 * (e.g. "agent-10-1-a9f9b6", lowercased) to the human display name stored on
 * the team member's `agent` block (`TeamMemberSerializer.get_agent` —
 * 来源: /Users/prayer/yiju/backend/api/serializers.py:217-230, synthesized
 * from `TeamMember.agent_name`/`agent_no` flat fields when the legacy Agent
 * FK is null).
 *
 * `getProjectTeam` (来源: src/api/project.ts:140-143) already camelCases the
 * response, so each member exposes `agent.agentNo` / `agent.name`
 * (`TeamMember.agent: AgentListItem`, 来源: src/api/types.ts:212-222).
 *
 * Failures (network error, project not found, etc.) are swallowed and the
 * map stays empty — callers fall back to the raw agentNo via
 * `resolveAgentName`, so a lookup failure never breaks rendering.
 */
export function useAgentNames(projectId: string): Record<string, string> {
  const [map, setMap] = useState<Record<string, string>>({});

  useEffect(() => {
    let cancelled = false;
    const numericId = Number(projectId);
    if (!projectId || Number.isNaN(numericId)) {
      setMap({});
      return;
    }
    void getProjectTeam(numericId)
      .then((members) => {
        if (cancelled) return;
        const next: Record<string, string> = {};
        for (const member of members) {
          const agentNo = member.agent?.agentNo;
          const name = member.agent?.name;
          if (agentNo && name) {
            next[agentNo.toLowerCase()] = name;
          }
        }
        setMap(next);
      })
      .catch(() => {
        if (!cancelled) setMap({});
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  return map;
}

/**
 * True when `long` equals `short` or extends it at a "-" segment boundary.
 * Prevents "agent-10-1" from matching "agent-10-11-xxxx".
 */
function segmentPrefix(short: string, long: string): boolean {
  return (
    long.startsWith(short) && (long.length === short.length || long[short.length] === "-")
  );
}

/** Stable project/slot portion shared by regenerated runtime agent ids. */
function runtimeAgentSlot(agentNo: string): string | null {
  const match = agentNo.match(/^agent-(\d+)-(\d+)(?:-[0-9a-f]{4,})?$/);
  return match ? `agent-${match[1]}-${match[2]}` : null;
}

/**
 * Resolve a runtime agent number to its human display name.
 *
 * Resolution order:
 *   1. Exact match (case-insensitive) against the map built by
 *      `useAgentNames`.
 *   2. Stable project/slot match — handles historical runtime ids whose
 *      random suffix changed after the project team was regenerated.
 *   3. Segment-boundary prefix match — handles a truncated `agentNo`
 *      (e.g. caller has "agent-10-1" but the map key is
 *      "agent-10-1-a9f9b6") in either direction, without letting
 *      "agent-10-1" collide with "agent-10-11-…".
 *   4. Special-case orchestration identities ("manager" / "aa" /
 *      "orchestrator", case-insensitive) → "AA 主持人".
 *   5. Fallback for unresolved runtime ids ("agent-10-1-a9f9b6"):
 *      a de-hashed human form ("Agent 10-1") — raw runtime ids must never
 *      be shown as a display name.
 *   6. Anything else (already a role/display string) is returned unchanged.
 */
export function resolveAgentName(map: Record<string, string>, agentNo: string): string {
  if (!agentNo) return agentNo;
  const lower = agentNo.toLowerCase();

  const exact = map[lower];
  if (exact) return exact;

  const slot = runtimeAgentSlot(lower);
  if (slot) {
    for (const key of Object.keys(map)) {
      if (runtimeAgentSlot(key) === slot) {
        return map[key];
      }
    }
  }

  for (const key of Object.keys(map)) {
    if (segmentPrefix(lower, key) || segmentPrefix(key, lower)) {
      return map[key];
    }
  }

  if (lower === "manager" || lower === "aa" || lower === "orchestrator") {
    return "AA 主持人";
  }

  const runtimeId = lower.match(/^agent-([\d-]+?)(?:-[0-9a-f]{4,})?$/);
  if (runtimeId) {
    return `Agent ${runtimeId[1]}`;
  }

  return agentNo;
}
