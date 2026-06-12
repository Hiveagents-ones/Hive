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
import { refreshAccessToken } from "./client";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "http://localhost:8000/api/v1";

let client: Centrifuge | null = null;
let connectPromise: Promise<void> | null = null;

/** Channel prefix returned by the backend token endpoint (env-aware). */
let _channelPrefix = "";

/**
 * Centrifugo namespaces declared in the backend `config.json`.
 * Subscribing to a namespace not in this set will be rejected by the server
 * with `code: 102 unknown channel`. Keep this in sync with
 * `/opt/centrifugo/config.json` `namespaces[].name`.
 *
 * The CI script `scripts/check-centrifugo-namespaces.mjs` verifies that
 * every namespace used in source matches this set.
 */
export const KNOWN_NAMESPACES: ReadonlySet<string> = new Set([
  "execution",
  "design",
  "chat",
  "suggest",
  "sse",
  "notification",
  "wizard-preview",
]);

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
  const doFetch = (authToken: string | null) =>
    fetch(`${API_BASE_URL}/observability/centrifugo/token/`, {
      headers: {
        ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
        "Content-Type": "application/json",
      },
    });

  let resp = await doFetch(getAccessToken());
  // The Centrifugo connection token expires (~60min); the Centrifuge SDK then
  // re-fetches it via getToken on reconnect. This raw fetch bypasses the axios
  // 401-refresh interceptor, so a stale/expired access token would 401 forever
  // and the client could never (re)connect — the root cause of the WS reconnect
  // loop. Refresh the access token once and retry before giving up.
  if (resp.status === 401) {
    const newToken = await refreshAccessToken();
    if (newToken) {
      resp = await doFetch(newToken);
    }
  }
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
  }

  // A client already exists but is not Connected (SDK auto-reconnecting after
  // a transient drop, or a previous ready() timed out). NEVER tear it down and
  // recreate: every live Subscription (chat / design / notification) belongs
  // to this instance, and replacing the client silently orphans them all while
  // the new connection looks perfectly healthy — the "connection fine but
  // events stop applying" failure observed in 04d0ca7. The SDK re-subscribes
  // everything on its own reconnect, so just (re)start it and wait.
  if (client) {
    if (client.state === Centrifuge.State.Disconnected) {
      client.connect();
    }
    await client.ready(10_000);
    return client;
  }

  // First-time creation. On ready() timeout the client is intentionally KEPT:
  // the SDK keeps retrying in the background and pending subscriptions attach
  // as soon as it eventually connects.
  connectPromise = (async () => {
    const { token, ws_url } = await fetchConnectionToken();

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
  // Warn early if the namespace is not in KNOWN_NAMESPACES — the backend
  // will otherwise reject with code 102 and the subscription will silently fail.
  // Strip optional channel prefix (e.g. "staging.") before extracting the namespace.
  const rawNamespace = channel.replace(/^[^.]*\./, "").split(":")[0];
  if (rawNamespace && !KNOWN_NAMESPACES.has(rawNamespace)) {
    console.warn(
      `[Centrifugo] Channel '${channel}' uses namespace '${rawNamespace}' ` +
        `which is not in KNOWN_NAMESPACES. The backend will reject this with ` +
        `code 102. Add the namespace to both /opt/centrifugo/config.json and ` +
        `KNOWN_NAMESPACES in src/api/realtime.ts.`
    );
  }

  // Guard against React StrictMode double-mount or rapid re-mount: if a
  // previous Subscription for this channel hasn't been cleaned up yet,
  // remove it first to avoid Centrifuge "already exists" error.
  const existing = centrifuge.getSubscription(channel);
  if (existing) {
    try {
      existing.unsubscribe();
    } catch {
      // ignore — existing may already be unsubscribed
    }
    centrifuge.removeSubscription(existing);
  }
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
      const code = ctx.error?.code;
      const message = ctx.error?.message ?? ctx.type;
      // code 102 (unknown channel) is a backend-config issue, not a runtime
      // anomaly — downgrade to warn so it doesn't spam Sentry / red-flag the
      // browser console for end users.
      const logFn = code === 102 ? console.warn : console.error;
      logFn(
        `[Centrifugo] Subscription error on ${channel} (code=${code}): ${message}`
      );
      reject(new Error(`Subscription error: ${message}`));
    });
  });

  // Suppress unhandled-rejection noise for callers that don't await `ready`
  // (e.g. fire-and-forget subscriptions). Callers that DO await still see
  // the rejection normally — adding a no-op .catch only marks the rejection
  // as "handled" for the runtime's unhandled-rejection detector.
  ready.catch(() => {});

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
