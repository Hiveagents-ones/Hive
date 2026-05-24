import { useEffect, useReducer, useRef } from "react";
import { fetchAcceptanceEvents } from "@/api/acceptance";
import { getRealtimeClient, subscribeToChannel, makeChannel } from "@/api/realtime";
import type { AcceptanceState, SSEEvent } from "./types";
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
  backfillError: false,
  reconnecting: false,
};

type Action =
  | { type: "ingest"; events: SSEEvent[] }
  | { type: "backfillReady" }
  | { type: "backfillError" }
  | { type: "reset" };

function reducer(state: AcceptanceState, action: Action): AcceptanceState {
  if (action.type === "reset") return INITIAL;
  if (action.type === "backfillError") return { ...state, backfillError: true, backfillReady: true };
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
        if (mountedRef.current) dispatch({ type: "backfillError" });
      } finally {
        if (mountedRef.current) dispatch({ type: "backfillReady" });
      }
    })();
    return () => {
      mountedRef.current = false;
    };
  }, [roundId, innerRound]);

  useEffect(() => {
    if (!roundId) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;

    (async () => {
      try {
        const client = await getRealtimeClient();
        if (cancelled) return;
        const channel = makeChannel("execution", roundId);
        const sub = subscribeToChannel(client, channel, (msg) => {
          const evt = msg as unknown as SSEEvent;
          if (evt?.data?.node_id !== "accept-main") return;
          if (
            typeof evt.data.inner_round_number === "number"
            && evt.data.inner_round_number !== innerRound
          ) return;
          dispatch({ type: "ingest", events: [evt] });
        });
        cleanup = sub.cleanup;
      } catch (err) {
        console.warn("[AcceptanceDrawer] SSE subscribe failed", err);
      }
    })();

    return () => {
      cancelled = true;
      if (cleanup) cleanup();
    };
  }, [roundId, innerRound]);

  return state;
}
