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
 * Resolve a runtime agent number to its human display name.
 *
 * Resolution order:
 *   1. Exact match (case-insensitive) against the map built by
 *      `useAgentNames`.
 *   2. Prefix match — handles a truncated `agentNo` (e.g. caller has
 *      "agent-10-1" but the map key is "agent-10-1-a9f9b6") by matching
 *      either direction.
 *   3. Special-case "manager" / "aa" (case-insensitive) → "AA 主持人".
 *   4. Fallback: the original `agentNo`, unchanged — never throws.
 */
export function resolveAgentName(map: Record<string, string>, agentNo: string): string {
  if (!agentNo) return agentNo;
  const lower = agentNo.toLowerCase();

  const exact = map[lower];
  if (exact) return exact;

  for (const key of Object.keys(map)) {
    if (key.startsWith(lower) || lower.startsWith(key)) {
      return map[key];
    }
  }

  if (lower === "manager" || lower === "aa") {
    return "AA 主持人";
  }

  return agentNo;
}
