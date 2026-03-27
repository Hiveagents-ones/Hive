/**
 * useLaunchSequence - Manages the launch sequence from team confirmation to execution start.
 *
 * Orchestrates: confirmTeam → startExecution → expose executionRoundId.
 * SSE subscription is handled externally by useExecutionStream.
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { projectApi, executionApi } from "@/api";
import { getLatestExecutionRound } from "@/api/execution";
import { keysToSnakeCase } from "@/api/utils";
import type { SlotCardData } from "@/components/TeamFormTree/types";
import type { ConfirmTeamSelection } from "@/api/project";

// ============ Types ============

export type LaunchPhase =
  | "idle"
  | "confirming"
  | "starting"
  | "subscribing"
  | "ready"
  | "done"
  | "error";

export interface LaunchSlotStatus {
  cardId: string;
  role: string;
  name: string;
  avatar?: string;
  status: "pending" | "creating" | "ready" | "error";
}

export interface LaunchState {
  phase: LaunchPhase;
  progress: number;
  slots: LaunchSlotStatus[];
  message: string;
  executionRoundId: string | null;
  error: string | null;
}

export interface UseLaunchSequenceInput {
  projectId: number;
  conversationId: number | null;
  slotCards: SlotCardData[];
  requirementText: string;
  enabled: boolean;
}

const INITIAL_STATE: LaunchState = {
  phase: "idle",
  progress: 0,
  slots: [],
  message: "",
  executionRoundId: null,
  error: null,
};

// ============ Helpers ============

function buildSelections(slotCards: SlotCardData[]): ConfirmTeamSelection[] {
  return slotCards
    .filter((card) => card._role)
    .map((card) => {
      if (card.isMetaso && card._roleSuggestion?.metasoAgent) {
        return {
          selected_type: "metaso" as const,
          metaso_agent: keysToSnakeCase(
            card._roleSuggestion.metasoAgent as unknown as Record<
              string,
              unknown
            >,
          ),
          role: card._role!,
        };
      }
      const agentId =
        card._agentId ?? card._roleSuggestion?.libraryAgent?.agentId;
      return {
        selected_type: "library" as const,
        library_agent_id: Number(agentId),
        role: card._role!,
        // Pass metaso spec so backend can create a project-scoped clone
        metaso_agent: card._roleSuggestion?.metasoAgent
          ? keysToSnakeCase(
              card._roleSuggestion.metasoAgent as unknown as Record<
                string,
                unknown
              >,
            )
          : undefined,
      };
    });
}

function buildInitialSlots(slotCards: SlotCardData[]): LaunchSlotStatus[] {
  return slotCards
    .filter((card) => card._role)
    .map((card) => ({
      cardId: card.cardId,
      role: card._role || "",
      name: card.title,
      avatar: card.avatar,
      status: "pending" as const,
    }));
}

// ============ Async sequence ============

async function runSequence(
  input: UseLaunchSequenceInput,
  setState: React.Dispatch<React.SetStateAction<LaunchState>>,
) {
  const { projectId, conversationId, slotCards, requirementText } = input;

  try {
    // === Phase 0: Check if there's already a running execution for this project ===
    // This handles page refresh where launchData persists in History API state
    // but execution is already running.
    try {
      const existingRound = await getLatestExecutionRound(projectId);
      if (existingRound && (existingRound.status === "running" || existingRound.status === "pending")) {
        console.log("[LaunchSequence] Found existing execution, skipping launch:", existingRound.id);
        setState((s) => ({
          ...s,
          phase: "subscribing",
          progress: 80,
          executionRoundId: existingRound.id,
          message: "已有执行中的任务，正在连接...",
          slots: s.slots.map((slot) => ({ ...slot, status: "ready" as const })),
        }));
        return;
      }
    } catch {
      // If check fails, proceed with normal launch
    }

    // === Phase A: confirmTeam + Centrifugo preheat (parallel) ===
    setState((s) => ({
      ...s,
      phase: "confirming",
      progress: 10,
      message: "正在确认团队...",
      slots: s.slots.map((slot) => ({ ...slot, status: "creating" as const })),
    }));

    const selections = buildSelections(slotCards);

    const [confirmResult] = await Promise.all([
      projectApi.confirmTeam(projectId, {
        selections,
        conversation_id: conversationId ?? undefined,
      }),
      // Preheat Centrifugo connection (best-effort, don't block on failure)
      import("@/api/realtime")
        .then((m) => m.getRealtimeClient())
        .catch((err) => {
          console.warn("[LaunchSequence] Centrifugo preheat failed:", err);
          return null;
        }),
    ]);

    setState((s) => ({
      ...s,
      progress: 50,
      message: `团队已确认 (${confirmResult.createdAgentIds?.length || 0} 个新 Agent)`,
      slots: s.slots.map((slot) => ({ ...slot, status: "ready" as const })),
    }));

    // === Phase B: startExecution ===
    setState((s) => ({
      ...s,
      phase: "starting",
      progress: 60,
      message: "正在启动执行环境...",
    }));

    const execResult = await executionApi.startExecution(projectId, {
      requirement: requirementText,
      maxRounds: 3,
      parallel: true,
      prMode: true,
      skipValidation: false,
      editMode: false,
    });

    const roundId =
      execResult.executionRoundId ||
      (execResult as unknown as { execution_round_id: string })
        .execution_round_id;

    // === Phase C: expose executionRoundId, wait for external SSE connection ===
    setState((s) => ({
      ...s,
      phase: "subscribing",
      progress: 80,
      executionRoundId: roundId,
      message: "正在连接实时通道...",
    }));

    // Phase D (ready) is triggered externally by MonitoringPage when isConnected becomes true
  } catch (err: unknown) {
    // Handle 409 Conflict or 429 Too Many Requests: execution already running
    // — extract roundId and enter monitor mode instead of failing.
    const axiosErr = err as { response?: { status?: number; data?: Record<string, string> } };
    const httpStatus = axiosErr?.response?.status;

    if (httpStatus === 409 || httpStatus === 429) {
      // 409 includes execution_round_id directly; 429 may not
      let existingRoundId = axiosErr.response?.data?.execution_round_id || "";

      // If no roundId in response (e.g. 429 from quota check), try fetching it
      if (!existingRoundId) {
        try {
          const latestRound = await getLatestExecutionRound(projectId);
          if (latestRound && (latestRound.status === "running" || latestRound.status === "pending")) {
            existingRoundId = latestRound.id;
          }
        } catch {
          // fall through to error
        }
      }

      if (existingRoundId) {
        console.log(`[LaunchSequence] ${httpStatus}: reusing existing execution`, existingRoundId);
        setState((s) => ({
          ...s,
          phase: "subscribing",
          progress: 80,
          executionRoundId: existingRoundId,
          message: "已有执行中的任务，正在连接...",
          slots: s.slots.map((slot) => ({ ...slot, status: "ready" as const })),
        }));
        return;
      }

      // 429 but no reusable round (e.g. another project occupies the quota)
      const backendMsg = axiosErr.response?.data?.error || "";
      const quotaError = httpStatus === 429
        ? backendMsg || "当前有其他项目正在执行中，请等待完成后再试"
        : "已有执行任务正在进行中";
      console.warn(`[LaunchSequence] ${httpStatus}: concurrent limit hit`, backendMsg);
      setState((s) => ({
        ...s,
        phase: "error",
        error: quotaError,
        message: "无法启动",
        slots: s.slots.map((slot) =>
          slot.status === "creating"
            ? { ...slot, status: "error" as const }
            : slot,
        ),
      }));
      return;
    }

    const errorMessage =
      err instanceof Error ? err.message : "启动失败，请重试";
    console.error("[LaunchSequence] Error:", err);
    setState((s) => ({
      ...s,
      phase: "error",
      error: errorMessage,
      message: "启动失败",
      slots: s.slots.map((slot) =>
        slot.status === "creating"
          ? { ...slot, status: "error" as const }
          : slot,
      ),
    }));
  }
}

// ============ Hook ============

export function useLaunchSequence(
  input: UseLaunchSequenceInput,
): LaunchState & {
  setReady: () => void;
  retry: () => void;
} {
  const [state, setState] = useState<LaunchState>(() => {
    if (!input.enabled) return INITIAL_STATE;
    return {
      ...INITIAL_STATE,
      phase: "confirming",
      slots: buildInitialSlots(input.slotCards),
    };
  });

  const hasRun = useRef(false);
  const inputRef = useRef(input);
  inputRef.current = input;

  useEffect(() => {
    if (!input.enabled || hasRun.current) return;
    hasRun.current = true;
    runSequence(input, setState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [input.enabled]);

  const setReady = useCallback(() => {
    setState((s) => {
      if (s.phase !== "subscribing") return s;
      return { ...s, phase: "ready", progress: 100, message: "就绪" };
    });
  }, []);

  const retry = useCallback(() => {
    hasRun.current = false;
    setState({
      ...INITIAL_STATE,
      phase: "confirming",
      slots: buildInitialSlots(inputRef.current.slotCards),
    });
    runSequence(inputRef.current, setState);
  }, []);

  return { ...state, setReady, retry };
}

export default useLaunchSequence;
