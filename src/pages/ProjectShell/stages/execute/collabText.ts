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
