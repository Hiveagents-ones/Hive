// phaseMap.ts
import type { ActIndex } from "./types";

const PHASE_MAP: Record<string, ActIndex> = {
  acceptance_prep: 1,
  acceptance_code: 2,
  acceptance_api: 2,
  acceptance_ux: 3,
  acceptance_scoring: 4,
  acceptance_done: 5,
  acceptance_error: 5,
};

export function phaseToAct(phase: string): ActIndex | null {
  return PHASE_MAP[phase] ?? null;
}

export function advanceAct(current: ActIndex, candidate: ActIndex | null): ActIndex {
  if (candidate === null) return current;
  return (candidate > current ? candidate : current) as ActIndex;
}
