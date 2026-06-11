/**
 * useLaunchSequence - Manages the launch sequence from team confirmation to execution start.
 *
 * Orchestrates: confirmTeam → startExecution → expose executionRoundId.
 * SSE subscription is handled externally by useExecutionStream.
 */

import { useState, useRef, useCallback } from "react";
import type { NavigateFunction } from "react-router-dom";
import { projectApi, executionApi } from "@/api";
import { getLatestExecutionRound } from "@/api/execution";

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
  navigate: NavigateFunction;
}

export interface RunInput {
  projectId: number;
  conversationId: number | null;
  requirementText: string;
  slotCards?: unknown[]; // backward-compat shape; ignored internally
}

const INITIAL_STATE: LaunchState = {
  phase: "idle",
  progress: 0,
  slots: [],
  message: "",
  executionRoundId: null,
  error: null,
};

// ============ Async sequence ============

async function runSequence(
  params: RunInput,
  setState: React.Dispatch<React.SetStateAction<LaunchState>>,
  navigate: NavigateFunction,
): Promise<{ executionRoundId: string | null }> {
  const { projectId, conversationId, requirementText } = params;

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
        // Resuming an already-running round (page refresh): land in the
        // office. Unlike a fresh start, this round is typically past the
        // consensus stage; the list endpoint carries no ``progress`` so we
        // cannot cheaply tell the exact phase. Office is the safe default —
        // the meeting room is one header tab away if consensus is still up.
        navigate(`/workSpace/${existingRound.id}`);
        return { executionRoundId: existingRound.id };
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

    const [confirmResult] = await Promise.all([
      projectApi.confirmTeam(projectId, {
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
      max_rounds: 3,
      parallel: true,
      pr_mode: true,
      skip_validation: false,
      edit_mode: false,
    });

    const roundId =
      execResult.executionRoundId ||
      (execResult as unknown as { execution_round_id: string })
        .execution_round_id;

    // === Phase C: expose executionRoundId, land on the meeting room ===
    setState((s) => ({
      ...s,
      phase: "subscribing",
      progress: 80,
      executionRoundId: roundId,
      message: "正在连接实时通道...",
    }));

    // A freshly started round always begins with the consensus stage:
    // ``consensus_r1..r5`` run inside the container *before* task
    // execution. Land the user in the meeting room (/round) so they
    // observe the roundtable consensus in real time. The office
    // (/workSpace) is reachable via the header tab once execution
    // begins. Landing on /workSpace here would drop the user onto an
    // empty execution board while consensus is still running.
    navigate(`/round/${roundId}`);

    return { executionRoundId: roundId };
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
        // Same as the refresh path above: a 409/429 means we are
        // reattaching to a round that is already executing, so the office
        // is the safe landing. Meeting room remains one header tab away.
        navigate(`/workSpace/${existingRoundId}`);
        return { executionRoundId: existingRoundId };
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
      return { executionRoundId: null };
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
    return { executionRoundId: null };
  }
}

// ============ Hook ============

export function useLaunchSequence(
  input: UseLaunchSequenceInput,
): LaunchState & {
  run: (params: RunInput) => Promise<{ executionRoundId: string | null }>;
  setReady: () => void;
  retry: () => void;
} {
  const { navigate } = input;
  const [state, setState] = useState<LaunchState>(INITIAL_STATE);
  const lastRunRef = useRef<RunInput | null>(null);

  const run = useCallback(
    async (params: RunInput): Promise<{ executionRoundId: string | null }> => {
      lastRunRef.current = params;
      setState({ ...INITIAL_STATE, phase: "confirming" });
      const result = await runSequence(params, setState, navigate);
      return { executionRoundId: result.executionRoundId };
    },
    [navigate],
  );

  const setReady = useCallback(() => {
    setState((s) => {
      if (s.phase !== "subscribing") return s;
      return { ...s, phase: "ready", progress: 100, message: "就绪" };
    });
  }, []);

  const retry = useCallback(() => {
    if (!lastRunRef.current) return;
    void run(lastRunRef.current);
  }, [run]);

  return { ...state, run, setReady, retry };
}

export default useLaunchSequence;
