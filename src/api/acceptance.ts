import apiClient from "./client";
import type { SSEEvent } from "@/pages/RoundTableMeeting/components/AcceptanceDrawer/types";

export async function fetchAcceptanceEvents(
  roundId: string,
  innerRound: number,
): Promise<{ events: SSEEvent[] }> {
  const resp = await apiClient.get<{ events: SSEEvent[] }>(
    `/rounds/${roundId}/acceptance-events/`,
    { params: { inner_round: innerRound } },
  );
  return resp.data;
}
