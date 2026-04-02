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

/** Channel prefix returned by the backend token endpoint (env-aware). */
let _channelPrefix = "";

/**
 * Build a Centrifugo channel name with the environment prefix.
 *
 * Mirrors the backend `make_channel()` so that staging and production
 * channels never collide.
 *
 * @example makeChannel("execution", roundId) => "staging.execution:abc-123"
 */
export function makeChannel(namespace: string, ...parts: string[]): string {
  return `${_channelPrefix}${namespace}:${parts.join(":")}`;
}

/**
 * Fetch Centrifugo connection token from the backend.
 */
async function fetchConnectionToken(): Promise<{
  token: string;
  ws_url: string;
  channel_prefix?: string;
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
  const data = await resp.json();
  // Store the channel prefix for makeChannel()
  _channelPrefix = data.channel_prefix || "";
  return data;
}

/**
 * Get or create the singleton Centrifuge client.
 *
 * Waits for the WebSocket to reach Connected state before returning.
 * Concurrent calls share the same connection promise to avoid race conditions.
 */
export async function getRealtimeClient(): Promise<Centrifuge> {
  // Already connected — fast path
  if (client && client.state === Centrifuge.State.Connected) {
    return client;
  }

  // Connection in progress (Connecting or fetching token) — wait for it
  if (connectPromise) {
    await connectPromise;
    if (client && client.state === Centrifuge.State.Connected) {
      return client;
    }
    // If still not connected after waiting (e.g. previous attempt failed),
    // fall through to create a new connection.
  }

  // Also guard against Connecting state without a promise (shouldn't happen,
  // but defensive). Wait briefly for the SDK's auto-connect to finish.
  if (client && client.state === Centrifuge.State.Connecting) {
    try {
      await client.ready(10_000);
      return client;
    } catch {
      // Timed out or failed — fall through to recreate
    }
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

      // Wait until the WebSocket is actually Connected (10s timeout)
      await client.ready(10_000);
    } catch (err) {
      // Clean up on failure so next call starts fresh
      if (client) {
        client.disconnect();
        client = null;
      }
      throw err;
    }
  })();

  try {
    await connectPromise;
  } finally {
    connectPromise = null;
  }

  return client!;
}

/**
 * Subscribe to a Centrifugo channel with automatic recovery.
 *
 * @param channel - Channel name (e.g. "execution:round-123")
 * @param onMessage - Callback for each message
 * @param onRecovery - Optional callback when recovery status is known
 * @returns Object with `cleanup` function and `ready` promise that resolves
 *          when the subscription is confirmed by the server.
 */
export function subscribeToChannel(
  centrifuge: Centrifuge,
  channel: string,
  onMessage: (data: Record<string, unknown>) => void,
  onRecovery?: (recovered: boolean) => void
): { cleanup: () => void; ready: Promise<void> } {
  const sub = centrifuge.newSubscription(channel, {
    recoverable: true,
  });

  const ready = new Promise<void>((resolve, reject) => {
    sub.on("subscribed", (ctx) => {
      console.log(
        `[Centrifugo] Subscribed to ${channel}, recovered: ${ctx.recovered}`
      );
      if (onRecovery) {
        onRecovery(ctx.recovered ?? false);
      }
      resolve();
    });

    sub.on("error", (ctx) => {
      console.error(`[Centrifugo] Subscription error on ${channel}:`, ctx);
      reject(new Error(`Subscription error: ${ctx.error?.message ?? ctx.type}`));
    });
  });

  sub.on("publication", (ctx: PublicationContext) => {
    onMessage(ctx.data as Record<string, unknown>);
  });

  sub.subscribe();

  const cleanup = () => {
    sub.unsubscribe();
    sub.removeAllListeners();
    centrifuge.removeSubscription(sub);
  };

  return { cleanup, ready };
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
