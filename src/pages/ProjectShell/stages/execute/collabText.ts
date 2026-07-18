/**
 * Humanize a raw collaboration message body for display.
 *
 * Some collaboration messages carry raw structured JSON (tool-call payloads,
 * coordination envelopes) rather than human-readable prose. Those are noise
 * to a viewer, so they're collapsed to a fixed placeholder and flagged via
 * `structured` so callers can choose to skip or fold them.
 */
export function humanizeCollabContent(content: string): { text: string; structured: boolean } {
  const trimmed = content.trim();
  // Persisted collab messages are truncated to 500 chars, so structured JSON
  // frequently arrives CUT OFF and fails JSON.parse. Detect by shape instead:
  // prose never opens with `{"` / `[{` / `["`, so那三种前缀直接判结构化;
  // other `{`/`[` starts still require a successful parse (keeps scalar-ish
  // or bracket-opening prose intact).
  if (/^(\{\s*"|\[\s*\{|\[\s*")/.test(trimmed)) {
    return { text: "[结构化协调数据]", structured: true };
  }
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      JSON.parse(trimmed);
      return { text: "[结构化协调数据]", structured: true };
    } catch {
      // fall through: looks JSON-ish but isn't valid, treat as prose
    }
  }
  return { text: content, structured: false };
}
