// types.ts
export type ActIndex = 1 | 2 | 3 | 4 | 5;

export interface Screenshot {
  url: string;
  ts: number;
}

export interface ToolCall {
  toolName: string;
  desc: string;
  ts: number;
}

export interface PerReq {
  reqId: string;
  passed: boolean;
  score: number;
  reason?: string;
}

export interface AcceptanceState {
  currentAct: ActIndex;
  prepEvents: { title: string; desc: string; ok: boolean }[];
  codeStream: string;
  apiStream: string;
  uxStream: string;
  uxScreenshots: Screenshot[];
  currentTool: ToolCall | null;
  scoringStream: string;
  finalScore: number | null;
  perRequirement: PerReq[] | null;
  reportS3Key: string | null;
  status: "running" | "passed" | "failed" | "error";
  backfillReady: boolean;
  backfillError: boolean;
  reconnecting: boolean;
}

export interface SSEEvent {
  type: string;
  data: {
    node_id?: string;
    phase?: string;
    inner_round_number?: number;
    delta?: string;
    tool_name?: string;
    desc?: string;
    url?: string;
    ts?: number;
    [k: string]: unknown;
  };
  timestamp?: string;
}
