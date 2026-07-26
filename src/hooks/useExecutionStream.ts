/**
 * useExecutionStream - React hook for subscribing to execution progress
 *
 * Provides real-time execution progress updates via SSE.
 *
 * @example
 * ```tsx
 * function MonitoringPanel({ executionRoundId }: { executionRoundId: string }) {
 *   const { status, progress, isConnected, error } = useExecutionStream(executionRoundId);
 *
 *   if (!isConnected) return <div>Connecting...</div>;
 *   if (error) return <div>Error: {error.message}</div>;
 *
 *   return (
 *     <div>
 *       <p>Status: {status}</p>
 *       <p>Phase: {progress?.phase}</p>
 *       <p>Progress: {progress?.progressPercent}%</p>
 *       <p>Current Agent: {progress?.currentAgent}</p>
 *     </div>
 *   );
 * }
 * ```
 */

import { useState, useEffect, useRef } from "react";
import { subscribeToExecution } from "@/api/execution";
import type {
  ExecutionStatus,
  ExecutionProgressEvent,
  AgentEvent,
  ArtifactEvent,
  ToolEvent,
  TaskBoardEvent,
  RoundCompletedEvent,
  CollaborationEvent,
  TopologyResponse,
  TopologyUpdateEvent,
  TopologyNode,
  RequirementChangedEvent,
  FiletreeUpdatedEvent,
  AAProposalEvent,
  UserGateRequestEvent,
} from "@/api/execution";

/** Agent status type for UI display */
export type AgentStatusType = "awaiting" | "working" | "completed" | "error";

export interface ExecutionStreamState {
  /** Current execution status */
  status: "pending" | "running" | "waiting_user" | "completed" | "failed" | "cancelled" | null;
  /** Current progress details */
  progress: ExecutionProgressEvent | null;
  /** Full execution status data */
  executionData: ExecutionStatus | null;
  /** Whether SSE connection is active */
  isConnected: boolean;
  /** Connection error if any */
  error: Error | null;
  /** List of recent agent events */
  agentEvents: AgentEvent[];
  /** List of created artifacts */
  artifacts: ArtifactEvent[];
  /** List of tool call events from ClaudeCode */
  toolEvents: ToolEvent[];
  /** List of task board events from HiveCore */
  taskBoardEvents: TaskBoardEvent[];
  /** List of collaboration events from agent-to-agent communication */
  collaborationEvents: CollaborationEvent[];
  /** Map of agent name to current status (for UI display) */
  agentStatusMap: Record<string, AgentStatusType>;
  /** Latest round completion result with acceptance stats */
  roundResult: RoundCompletedEvent | null;
  /** All round completion results (history of internal retries) */
  roundResults: RoundCompletedEvent[];
  /** Topology data from SSE topology_init / topology_update events */
  topologyData: TopologyResponse | null;
  /** List of requirement change events */
  requirementChanges: RequirementChangedEvent[];
  /** List of filetree update events */
  filetreeUpdates: FiletreeUpdatedEvent[];
  /** Latest AA proposal for requirement changes */
  aaProposal: AAProposalEvent | null;
  /** Accumulated AA chat streaming tokens */
  aaChatTokens: string;
  /** Pending P3 user-gate confirmation request (null when none / resolved) */
  userGateRequest: UserGateRequestEvent | null;
}

export interface UseExecutionStreamOptions {
  /** Callback when execution completes */
  onCompleted?: (data: ExecutionStatus) => void;
  /** Callback when execution fails */
  onFailed?: (data: ExecutionStatus) => void;
  /** Callback when execution is cancelled */
  onCancelled?: (data: ExecutionStatus) => void;
  /** Callback on any progress update */
  onProgress?: (data: ExecutionProgressEvent) => void;
  /** Callback when agent starts */
  onAgentStart?: (data: AgentEvent) => void;
  /** Callback when agent completes */
  onAgentComplete?: (data: AgentEvent) => void;
  /** Callback when artifact is created */
  onArtifactCreated?: (data: ArtifactEvent) => void;
  /** Callback when ClaudeCode tool is called */
  onToolCalled?: (data: ToolEvent) => void;
  /** Callback when task board is updated */
  onTaskBoardUpdate?: (data: TaskBoardEvent) => void;
  /** Callback when a round completes with acceptance results */
  onRoundCompleted?: (data: RoundCompletedEvent) => void;
  /** Callback when topology init data arrives */
  onTopologyInit?: (data: TopologyResponse) => void;
  /** Callback when topology update arrives */
  onTopologyUpdate?: (data: TopologyUpdateEvent) => void;
  /** Callback when a requirement is changed during execution */
  onRequirementChanged?: (data: RequirementChangedEvent) => void;
  /** Callback when filetree is updated by an agent */
  onFiletreeUpdated?: (data: FiletreeUpdatedEvent) => void;
  /** Callback when AA proposal arrives */
  onAAProposal?: (data: AAProposalEvent) => void;
  /** Callback when AA chat token arrives */
  onAAChatToken?: (data: { token: string }) => void;
  /** Callback when an agent raises a P3 user-gate confirmation */
  onUserGateRequest?: (data: UserGateRequestEvent) => void;
  /** Callback when a P3 user-gate is resolved (reply reached the agent) */
  onUserGateResolved?: (data: { requestId: string; answer: string }) => void;
  /** Callback when delivery artifacts are ready in DB (safe to navigate) */
  onDeliveryReady?: (data: {
    executionRoundId: string;
    projectId: string;
  }) => void;
  /** Maximum number of agent events to keep in history */
  maxAgentEvents?: number;
  /** Maximum number of artifacts to track */
  maxArtifacts?: number;
  /** Maximum number of tool events to keep in history */
  maxToolEvents?: number;
  /** Maximum number of task board events to keep */
  maxTaskBoardEvents?: number;
  /** Maximum number of collaboration events to keep */
  maxCollaborationEvents?: number;
}

/**
 * Hook for subscribing to execution progress via SSE
 *
 * @param executionRoundId - The execution round UUID to subscribe to
 * @param options - Configuration options
 * @returns Current execution state and progress
 */
export function useExecutionStream(
  executionRoundId: string | null,
  options: UseExecutionStreamOptions = {},
): ExecutionStreamState {
  const {
    onCompleted,
    onFailed,
    onCancelled,
    onProgress,
    onAgentStart,
    onAgentComplete,
    onArtifactCreated,
    onToolCalled,
    onTaskBoardUpdate,
    onRoundCompleted,
    onTopologyInit,
    onTopologyUpdate,
    onRequirementChanged,
    onFiletreeUpdated,
    onAAProposal,
    onAAChatToken,
    onUserGateRequest,
    onUserGateResolved,
    onDeliveryReady,
    maxAgentEvents = 50,
    maxArtifacts = 100,
    maxToolEvents = 200,
    maxTaskBoardEvents = 20,
    maxCollaborationEvents = 50,
  } = options;

  const [state, setState] = useState<ExecutionStreamState>({
    status: null,
    progress: null,
    executionData: null,
    isConnected: false,
    error: null,
    agentEvents: [],
    artifacts: [],
    toolEvents: [],
    taskBoardEvents: [],
    collaborationEvents: [],
    agentStatusMap: {},
    roundResult: null,
    roundResults: [],
    topologyData: null,
    requirementChanges: [],
    filetreeUpdates: [],
    aaProposal: null,
    aaChatTokens: "",
    userGateRequest: null,
  });

  // Use refs for callbacks to avoid reconnecting when they change
  const callbacksRef = useRef({
    onCompleted,
    onFailed,
    onCancelled,
    onProgress,
    onAgentStart,
    onAgentComplete,
    onArtifactCreated,
    onToolCalled,
    onTaskBoardUpdate,
    onRoundCompleted,
    onTopologyInit,
    onTopologyUpdate,
    onRequirementChanged,
    onFiletreeUpdated,
    onAAProposal,
    onAAChatToken,
    onUserGateRequest,
    onUserGateResolved,
    onDeliveryReady,
  });

  // Update callback refs
  useEffect(() => {
    callbacksRef.current = {
      onCompleted,
      onFailed,
      onCancelled,
      onProgress,
      onAgentStart,
      onAgentComplete,
      onArtifactCreated,
      onToolCalled,
      onTaskBoardUpdate,
      onRoundCompleted,
      onTopologyInit,
      onTopologyUpdate,
      onRequirementChanged,
      onFiletreeUpdated,
      onAAProposal,
      onAAChatToken,
      onUserGateRequest,
      onUserGateResolved,
      onDeliveryReady,
    };
  }, [
    onCompleted,
    onFailed,
    onCancelled,
    onProgress,
    onAgentStart,
    onAgentComplete,
    onArtifactCreated,
    onToolCalled,
    onTaskBoardUpdate,
    onRoundCompleted,
    onTopologyInit,
    onTopologyUpdate,
    onRequirementChanged,
    onFiletreeUpdated,
    onAAProposal,
    onAAChatToken,
    onUserGateRequest,
    onUserGateResolved,
    onDeliveryReady,
  ]);

  useEffect(() => {
    if (!executionRoundId) {
      const timer = setTimeout(() => {
        setState((prev) => ({ ...prev, isConnected: false }));
      }, 0);
      return () => clearTimeout(timer);
    }

    // Reset state when execution round changes
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setState({
      status: null,
      progress: null,
      executionData: null,
      isConnected: false,
      error: null,
      agentEvents: [],
      artifacts: [],
      toolEvents: [],
      taskBoardEvents: [],
      collaborationEvents: [],
      agentStatusMap: {},
      roundResult: null,
      roundResults: [],
      topologyData: null,
      requirementChanges: [],
      filetreeUpdates: [],
      aaProposal: null,
      aaChatTokens: "",
      userGateRequest: null,
    });

    const cleanup = subscribeToExecution(executionRoundId, {
      onConnected: (data) => {
        setState((prev) => ({
          ...prev,
          isConnected: true,
          status: data.status as ExecutionStreamState["status"],
          executionData: data,
          error: null,
        }));
      },

      onProgress: (data) => {
        setState((prev) => {
          // Update executionData.usage if stats are available in progress event
          let updatedExecutionData = prev.executionData;
          if (
            data.totalTokens !== undefined ||
            data.totalCostUsd !== undefined ||
            data.totalLlmCalls !== undefined
          ) {
            updatedExecutionData = prev.executionData
              ? {
                  ...prev.executionData,
                  usage: {
                    totalTokens:
                      data.totalTokens ?? prev.executionData.usage.totalTokens,
                    totalCostUsd:
                      data.totalCostUsd ??
                      prev.executionData.usage.totalCostUsd,
                    totalLlmCalls:
                      data.totalLlmCalls ??
                      prev.executionData.usage.totalLlmCalls,
                  },
                }
              : prev.executionData;
          }

          // Preserve usage stats from previous progress when new event lacks them,
          // so that progress events without token info don't reset the displayed value.
          const mergedData = {
            ...data,
            totalTokens: data.totalTokens ?? prev.progress?.totalTokens,
            totalCostUsd: data.totalCostUsd ?? prev.progress?.totalCostUsd,
            totalLlmCalls: data.totalLlmCalls ?? prev.progress?.totalLlmCalls,
          };

          return {
            ...prev,
            progress: mergedData,
            status: data.status as ExecutionStreamState["status"],
            executionData: updatedExecutionData,
            // Resuming from waiting_user clears the pending gate card.
            userGateRequest:
              data.status === "running" ? null : prev.userGateRequest,
          };
        });
        callbacksRef.current.onProgress?.(data);
      },

      onAgentStart: (data) => {
        // 确保 task 是字符串，避免显示 [object Object]
        const taskStr =
          typeof data.task === "object" && data.task !== null
            ? ((data.task as Record<string, unknown>)?.notes as string) ||
              ((data.task as Record<string, unknown>)?.content as string) ||
              JSON.stringify(data.task)
            : String(data.task || "");

        const enrichedData = {
          ...data,
          eventType: "agent_started" as const,
          message: taskStr || `${data.agentName} 开始执行任务`,
          timestamp: new Date().toISOString(),
          nodeId: data.nodeId,
        };
        setState((prev) => ({
          ...prev,
          agentEvents: [
            ...prev.agentEvents.slice(-(maxAgentEvents - 1)),
            enrichedData,
          ],
          // Update agent status map to 'working'
          agentStatusMap: {
            ...prev.agentStatusMap,
            [data.agentName]: "working",
          },
        }));
        callbacksRef.current.onAgentStart?.(enrichedData);
      },

      onAgentComplete: (data) => {
        const enrichedData = {
          ...data,
          eventType: "agent_completed" as const,
          message: data.output || `${data.agentName} 完成任务`,
          timestamp: new Date().toISOString(),
        };
        setState((prev) => ({
          ...prev,
          agentEvents: [
            ...prev.agentEvents.slice(-(maxAgentEvents - 1)),
            enrichedData,
          ],
          // Update agent status map to 'completed'
          agentStatusMap: {
            ...prev.agentStatusMap,
            [data.agentName]: "completed",
          },
        }));
        callbacksRef.current.onAgentComplete?.(enrichedData);
      },

      onAgentError: (data) => {
        const enrichedData = {
          ...data,
          eventType: "agent_error" as const,
          message: data.error || `${data.agentName} 执行出错`,
          timestamp: new Date().toISOString(),
        };
        setState((prev) => ({
          ...prev,
          agentEvents: [
            ...prev.agentEvents.slice(-(maxAgentEvents - 1)),
            enrichedData,
          ],
          // Update agent status map to 'error'
          agentStatusMap: {
            ...prev.agentStatusMap,
            [data.agentName]: "error",
          },
        }));
      },

      onThinking: (data) => {
        const enrichedData = {
          ...data,
          eventType: "thinking" as const,
          timestamp: data.timestamp || new Date().toISOString(),
        };
        setState((prev) => ({
          ...prev,
          agentEvents: [
            ...prev.agentEvents.slice(-(maxAgentEvents - 1)),
            enrichedData,
          ],
        }));
      },

      onThinkingDelta: (data) => {
        setState((prev) => {
          const events = [...prev.agentEvents];
          // Find the last thinking event for this agent to append to
          let lastIdx = -1;
          for (let i = events.length - 1; i >= 0; i--) {
            if (
              events[i].agentName === data.agentName &&
              events[i].eventType === "thinking"
            ) {
              lastIdx = i;
              break;
            }
          }
          if (lastIdx >= 0) {
            // Append delta to existing thinking event
            events[lastIdx] = {
              ...events[lastIdx],
              message: (events[lastIdx].message || "") + data.delta,
            };
          } else {
            // No existing thinking event — create one
            events.push({
              executionRoundId: data.executionRoundId,
              agentName: data.agentName,
              task: "",
              eventType: "thinking",
              message: data.delta,
              timestamp: data.timestamp,
              nodeId: data.nodeId,
            });
          }
          return { ...prev, agentEvents: events.slice(-maxAgentEvents) };
        });
      },

      onArtifactCreated: (data) => {
        setState((prev) => ({
          ...prev,
          artifacts: [...prev.artifacts.slice(-(maxArtifacts - 1)), data],
        }));
        callbacksRef.current.onArtifactCreated?.(data);
      },

      onToolCalled: (data) => {
        setState((prev) => ({
          ...prev,
          toolEvents: [...prev.toolEvents.slice(-(maxToolEvents - 1)), data],
        }));
        callbacksRef.current.onToolCalled?.(data);
      },

      onTaskBoardUpdate: (data) => {
        setState((prev) => ({
          ...prev,
          taskBoardEvents: [
            ...prev.taskBoardEvents.slice(-(maxTaskBoardEvents - 1)),
            data,
          ],
        }));
        callbacksRef.current.onTaskBoardUpdate?.(data);
      },

      onRoundCompleted: (data) => {
        setState((prev) => ({
          ...prev,
          roundResult: data,
          roundResults: [...prev.roundResults, data],
        }));
        callbacksRef.current.onRoundCompleted?.(data);
      },

      onCollaborationMessage: (data) => {
        setState((prev) => ({
          ...prev,
          collaborationEvents: [
            ...prev.collaborationEvents.slice(-(maxCollaborationEvents - 1)),
            data,
          ],
        }));
      },

      onTopologyInit: (data) => {
        setState((prev) => ({
          ...prev,
          topologyData: data,
        }));
        callbacksRef.current.onTopologyInit?.(data);
      },

      onTopologyUpdate: (data) => {
        setState((prev) => {
          // Same guard as useRoundTableData: a partial/early topology payload
          // can leave ``pipeline``/``nodes``/``updates`` undefined; iterating
          // them unguarded crashes the consumer (ErrorBoundary).
          if (!prev.topologyData || !Array.isArray(prev.topologyData.pipeline))
            return prev;
          const updated = structuredClone(prev.topologyData);
          for (const update of data.updates ?? []) {
            for (const stage of updated.pipeline) {
              const node = (stage.nodes ?? []).find((n) => n.id === update.node_id);
              if (node) {
                node.status = update.status as TopologyNode["status"];
                if (update.started_at) node.started_at = update.started_at;
                if (update.completed_at)
                  node.completed_at = update.completed_at;
              }
            }
          }
          if (data.progress) updated.progress = data.progress;
          return { ...prev, topologyData: updated };
        });
        callbacksRef.current.onTopologyUpdate?.(data);
      },

      onRequirementChanged: (data) => {
        setState((prev) => ({
          ...prev,
          requirementChanges: [...prev.requirementChanges, data],
        }));
        callbacksRef.current.onRequirementChanged?.(data);
      },

      onFiletreeUpdated: (data) => {
        setState((prev) => ({
          ...prev,
          filetreeUpdates: [...prev.filetreeUpdates.slice(-49), data],
        }));
        callbacksRef.current.onFiletreeUpdated?.(data);
      },

      onAAProposal: (data) => {
        setState((prev) => ({
          ...prev,
          aaProposal: data,
          aaChatTokens: "",
        }));
        callbacksRef.current.onAAProposal?.(data);
      },

      onAAChatToken: (data) => {
        setState((prev) => ({
          ...prev,
          aaChatTokens: prev.aaChatTokens + data.token,
        }));
        callbacksRef.current.onAAChatToken?.(data);
      },

      onUserGateRequest: (data) => {
        setState((prev) => ({
          ...prev,
          status: "waiting_user",
          userGateRequest: data,
        }));
        callbacksRef.current.onUserGateRequest?.(data);
      },

      onUserGateResolved: (data) => {
        setState((prev) => ({
          ...prev,
          // Only clear the gate that was actually resolved, so a stale
          // resolved event can't wipe a newer pending request.
          userGateRequest:
            prev.userGateRequest &&
            prev.userGateRequest.requestId === data.requestId
              ? null
              : prev.userGateRequest,
        }));
        callbacksRef.current.onUserGateResolved?.({
          requestId: data.requestId,
          answer: data.answer,
        });
      },

      onDeliveryReady: (data) => {
        callbacksRef.current.onDeliveryReady?.(data);
      },

      onStatusChange: (data) => {
        setState((prev) => ({
          ...prev,
          status: data.status as ExecutionStreamState["status"],
          executionData: data,
          userGateRequest:
            data.status === "running" ? null : prev.userGateRequest,
        }));
      },

      onCompleted: (data) => {
        setState((prev) => ({
          ...prev,
          status: "completed",
          executionData: data,
          isConnected: false,
        }));
        callbacksRef.current.onCompleted?.(data);
      },

      onFailed: (data) => {
        setState((prev) => ({
          ...prev,
          status: "failed",
          executionData: data,
          isConnected: false,
        }));
        callbacksRef.current.onFailed?.(data);
      },

      onCancelled: (data) => {
        setState((prev) => ({
          ...prev,
          status: "cancelled",
          executionData: data,
          isConnected: false,
        }));
        callbacksRef.current.onCancelled?.(data);
      },

      onError: (error) => {
        setState((prev) => ({
          ...prev,
          error,
          isConnected: false,
        }));
      },

      onHeartbeat: () => {
        // Connection is alive, no state update needed
      },
    });

    // Cleanup on unmount or when execution round changes
    return cleanup;
  }, [
    executionRoundId,
    maxAgentEvents,
    maxArtifacts,
    maxToolEvents,
    maxTaskBoardEvents,
    maxCollaborationEvents,
  ]);

  return state;
}

export default useExecutionStream;
