/**
 * Centrifugo real-time messaging client.
 *
 * Provides a singleton Centrifuge connection and channel subscription helpers.
 * Replaces EventSource-based SSE with reliable WebSocket transport + automatic
 * message recovery on reconnect.
 */
import { Centrifuge } from "centrifuge";
import type { PublicationContext } from "centrifuge";
import { getAccessToken } from "./auth";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

let client: Centrifuge | null = null;
let connectPromise: Promise<void> | null = null;

/**
 * Fetch Centrifugo connection token from the backend.
 */
async function fetchConnectionToken(): Promise<{
  token: string;
  ws_url: string;
}> {
  const authToken = getAccessToken();
  const resp = await fetch(`${API_BASE_URL}/observability/centrifugo/token/`, {
    headers: {
      Authorization: `Bearer ${authToken}`,
      "Content-Type": "application/json",
    },
  });
  if (!resp.ok) {
    throw new Error(`Failed to get Centrifugo token: ${resp.status}`);
  }
  return resp.json();
}

/**
 * Get or create the singleton Centrifuge client.
 *
 * On first call, fetches a connection token from the backend and establishes
 * a WebSocket connection to Centrifugo. Subsequent calls return the same
 * client instance.
 */
export async function getRealtimeClient(): Promise<Centrifuge> {
  if (client && client.state === Centrifuge.State.Connected) {
    return client;
  }

  if (connectPromise) {
    await connectPromise;
    return client!;
  }

  connectPromise = (async () => {
    try {
      const { token, ws_url } = await fetchConnectionToken();

      if (client) {
        client.disconnect();
      }

      client = new Centrifuge(ws_url, {
        token,
        minReconnectDelay: 500,
        maxReconnectDelay: 20000,
        getToken: async () => {
          const resp = await fetchConnectionToken();
          return resp.token;
        },
      });

      client.on("connected", (ctx) => {
        console.log(`[Centrifugo] Connected via ${ctx.transport}`);
      });

      client.on("disconnected", (ctx) => {
        console.log(
          `[Centrifugo] Disconnected: ${ctx.code} ${ctx.reason}`
        );
      });

      client.connect();
    } finally {
      connectPromise = null;
    }
  })();

  await connectPromise;
  return client!;
}

/**
 * Subscribe to a Centrifugo channel with automatic recovery.
 *
 * @param channel - Channel name (e.g. "execution:round-123")
 * @param onMessage - Callback for each message
 * @param onRecovery - Optional callback when recovery status is known
 * @returns Cleanup function that unsubscribes and removes the subscription
 */
export function subscribeToChannel(
  centrifuge: Centrifuge,
  channel: string,
  onMessage: (data: Record<string, unknown>) => void,
  onRecovery?: (recovered: boolean) => void
): () => void {
  const sub = centrifuge.newSubscription(channel, {
    recoverable: true,
  });

  sub.on("publication", (ctx: PublicationContext) => {
    onMessage(ctx.data as Record<string, unknown>);
  });

  sub.on("subscribed", (ctx) => {
    console.log(
      `[Centrifugo] Subscribed to ${channel}, recovered: ${ctx.recovered}`
    );
    if (onRecovery) {
      onRecovery(ctx.recovered ?? false);
    }
  });

  sub.on("error", (ctx) => {
    console.error(`[Centrifugo] Subscription error on ${channel}:`, ctx);
  });

  sub.subscribe();

  return () => {
    sub.unsubscribe();
    sub.removeAllListeners();
    centrifuge.removeSubscription(sub);
  };
}

/**
 * Disconnect and clean up the singleton client.
 */
export function disconnectRealtime(): void {
  if (client) {
    client.disconnect();
    client = null;
  }
}
