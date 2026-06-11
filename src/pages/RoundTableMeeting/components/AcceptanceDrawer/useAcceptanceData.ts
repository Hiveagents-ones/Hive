import { useEffect, useReducer, useRef } from "react";
import { fetchAcceptanceEvents } from "@/api/acceptance";
import {
  getRealtimeClient,
  subscribeToChannel,
  makeChannel,
} from "@/api/realtime";
import type { AcceptanceState, SSEEvent, PerReq } from "./types";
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
  if (action.type === "backfillError")
    return { ...state, backfillError: true, backfillReady: true };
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
  } else if (evt.type === "agent_thinking") {
    // 里程碑消息（后端无前缀的 on_agent_status working 消息，如
    // "验收准备：分析项目并搭建验证环境…"）。量级远低于 *_delta，
    // 且会进 Redis 回填历史（accept-main 豁免高频过滤），刷新后也
    // 能恢复 —— 作为独立行并入对应幕的流。
    const milestone = String(evt.data.thinking_content || "").trim();
    if (milestone) {
      const line = `\n${milestone}\n`;
      if (candidateAct === 2 && phase === "acceptance_code") {
        next.codeStream = appendCapped(state.codeStream, line);
      } else if (candidateAct === 2 && phase === "acceptance_api") {
        next.apiStream = appendCapped(state.apiStream, line);
      } else if (candidateAct === 3) {
        next.uxStream = appendCapped(state.uxStream, line);
      } else if (candidateAct === 4) {
        next.scoringStream = appendCapped(state.scoringStream, line);
      }
    }
  } else if (evt.type === "tool_called") {
    next.currentTool = {
      toolName: String(evt.data.tool_name || ""),
      desc: String(evt.data.description || evt.data.desc || ""),
      ts: Number(evt.data.ts || Date.now() / 1000),
    };
    // Act 1 prep steps: the backend (_acceptance.py _emit_prep_step)
    // surfaces each deterministic preparation step — deps install,
    // Playwright, service check — as a tool_called event tagged
    // phase=acceptance_prep. Collect them into prepEvents so ActPrep
    // renders real progress instead of the old hard-coded mock list.
    if (candidateAct === 1 && phase === "acceptance_prep") {
      const title = String(evt.data.tool_name || "准备");
      const desc = String(evt.data.description || evt.data.desc || "");
      const ok = evt.data.success !== false;
      next.prepEvents = [...state.prepEvents, { title, desc, ok }];
    }
  } else if (evt.type === "screenshot_captured") {
    const shot = {
      url: String(evt.data.url || ""),
      ts: Number(evt.data.ts || Date.now() / 1000),
    };
    next.uxScreenshots = [...state.uxScreenshots, shot].slice(-5);
  } else if (evt.type === "acceptance_completed") {
    // Structured acceptance result published by _acceptance.py after the
    // final on_agent_status — carries the score, per-requirement
    // breakdown, status, and report S3 key that the AcceptanceDrawer
    // Act 4 / Act 5 need to render. AcceptanceEventsView backfills this
    // event too (filtered by node_id == "accept-main") so reconnects
    // see the same final state.
    if (typeof evt.data.score === "number") {
      next.finalScore = evt.data.score;
    }
    if (Array.isArray(evt.data.per_requirement)) {
      next.perRequirement = evt.data.per_requirement as PerReq[];
    }
    const incomingStatus = evt.data.status;
    if (
      incomingStatus === "passed" ||
      incomingStatus === "failed" ||
      incomingStatus === "error"
    ) {
      next.status = incomingStatus;
    } else if (incomingStatus === "partial") {
      // ``partial`` is a backend nuance (some requirements failed but
      // score still above threshold). UI treats it as passed for the
      // header color/icon but the per-requirement table shows the
      // individual failures.
      next.status = "passed";
    }
    if (typeof evt.data.report_s3_key === "string" && evt.data.report_s3_key) {
      next.reportS3Key = evt.data.report_s3_key;
    }
    // Once we have the structured result, advance to Act 5 so ActReport
    // renders even if the prior phase tag did not bump candidateAct.
    next.currentAct = 5;
  }
  return next;
}

function appendCapped(prev: string, delta: string, cap = 2000): string {
  const combined = prev + delta;
  return combined.length > cap
    ? combined.slice(combined.length - cap)
    : combined;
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
            typeof evt.data.inner_round_number === "number" &&
            evt.data.inner_round_number !== innerRound
          )
            return;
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
