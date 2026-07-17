import { create } from "zustand";
import {
  getProjectLifecycle,
  type LifecycleStage,
  type ProjectLifecycle,
} from "@/api/lifecycle";

interface LifecycleState {
  lifecycle: ProjectLifecycle | null;
  loading: boolean;
  error: string | null;
}

const INITIAL_STATE: LifecycleState = {
  lifecycle: null,
  loading: false,
  error: null,
};

// 事件名来源: src/api/execution.ts SSEEventType(execution.ts:247)
const EVENT_STAGE_TRANSITIONS: Record<string, LifecycleStage> = {
  execution_started: "execute",
  execution_progress: "execute",
  round_completed: "accept",
  execution_completed: "accept",
  delivery_ready: "deliver",
};

export function stageFromEvent(
  eventType: string,
  current: LifecycleStage,
): LifecycleStage {
  return EVENT_STAGE_TRANSITIONS[eventType] ?? current;
}

const _inner = create<LifecycleState>()(() => ({ ...INITIAL_STATE }));

export const useLifecycleStore = Object.assign(_inner, {
  async load(projectId: number | string): Promise<void> {
    _inner.setState({ loading: true, error: null });
    try {
      const lifecycle = await getProjectLifecycle(projectId);
      _inner.setState({ lifecycle, loading: false });
    } catch (err) {
      _inner.setState({
        loading: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  },
  applyExecutionEvent(eventType: string): void {
    const { lifecycle } = _inner.getState();
    if (!lifecycle) return;
    const next = stageFromEvent(eventType, lifecycle.stage);
    if (next !== lifecycle.stage) {
      _inner.setState({ lifecycle: { ...lifecycle, stage: next } });
    }
  },
  reset(): void {
    _inner.setState({ ...INITIAL_STATE });
  },
});
