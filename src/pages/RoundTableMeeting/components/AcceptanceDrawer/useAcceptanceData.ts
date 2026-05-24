import { useEffect, useReducer, useRef } from "react";
import { fetchAcceptanceEvents } from "@/api/acceptance";
import type { AcceptanceState, ActIndex, SSEEvent } from "./types";
import { phaseToAct, advanceAct } from "./phaseMap";

const INITIAL: AcceptanceState = {
  currentAct: 1,
  prepEvents: [],
  codeStream: "",
  apiStream: "",
  uxStream: "",
  uxScreenshots: [],
  currentTool: null,
  scoringStream: "",
  finalScore: null,
  perRequirement: null,
  reportS3Key: null,
  status: "running",
  backfillReady: false,
  reconnecting: false,
};

type Action =
  | { type: "ingest"; events: SSEEvent[] }
  | { type: "backfillReady" }
  | { type: "reset" };

function reducer(state: AcceptanceState, action: Action): AcceptanceState {
  if (action.type === "reset") return INITIAL;
  if (action.type === "backfillReady") return { ...state, backfillReady: true };

  let next = state;
  for (const evt of action.events) {
    next = applyEvent(next, evt);
  }
  return next;
}

function applyEvent(state: AcceptanceState, evt: SSEEvent): AcceptanceState {
  const phase = evt.data.phase || "";
  const candidateAct = phaseToAct(phase);
  const currentAct = advanceAct(state.currentAct, candidateAct);

  const next: AcceptanceState = { ...state, currentAct };

  if (evt.type === "agent_thinking_delta") {
    const delta = String(evt.data.delta || "");
    if (candidateAct === 2 && phase === "acceptance_code") {
      next.codeStream = appendCapped(state.codeStream, delta);
    } else if (candidateAct === 2 && phase === "acceptance_api") {
      next.apiStream = appendCapped(state.apiStream, delta);
    } else if (candidateAct === 3) {
      next.uxStream = appendCapped(state.uxStream, delta);
    } else if (candidateAct === 4) {
      next.scoringStream = appendCapped(state.scoringStream, delta);
    }
  } else if (evt.type === "tool_called") {
    next.currentTool = {
      toolName: String(evt.data.tool_name || ""),
      desc: String(evt.data.desc || ""),
      ts: Number(evt.data.ts || Date.now() / 1000),
    };
  } else if (evt.type === "screenshot_captured") {
    const shot = {
      url: String(evt.data.url || ""),
      ts: Number(evt.data.ts || Date.now() / 1000),
    };
    next.uxScreenshots = [...state.uxScreenshots, shot].slice(-5);
  }
  return next;
}

function appendCapped(prev: string, delta: string, cap = 2000): string {
  const combined = prev + delta;
  return combined.length > cap ? combined.slice(combined.length - cap) : combined;
}

// ActIndex is used as the type of currentAct in AcceptanceState
// eslint-disable-next-line @typescript-eslint/no-unused-vars
type _ActIndexUsed = ActIndex;

export function useAcceptanceData(
  roundId: string,
  innerRound: number,
): AcceptanceState {
  const [state, dispatch] = useReducer(reducer, INITIAL);
  const mountedRef = useRef(true);

  useEffect(() => {
    mountedRef.current = true;
    dispatch({ type: "reset" });
    (async () => {
      try {
        const { events } = await fetchAcceptanceEvents(roundId, innerRound);
        if (!mountedRef.current) return;
        dispatch({ type: "ingest", events });
      } catch (err) {
        console.warn("[AcceptanceDrawer] backfill failed", err);
      } finally {
        if (mountedRef.current) dispatch({ type: "backfillReady" });
      }
    })();
    return () => {
      mountedRef.current = false;
    };
  }, [roundId, innerRound]);

  return state;
}
