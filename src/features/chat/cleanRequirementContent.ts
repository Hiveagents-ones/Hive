/**
 * 需求内容兜底清洗。
 *
 * chat-stream 的 token 流偶发把整段 JSON（如 `{"content":"..."}` 或模型
 * 直接吐出的结构化对象）累积成 requirement content（onRequirement 完整
 * 对象未到达时 onRequirementEnd 会原样保留 token 累积值），主页「你的
 * 需求」卡就会渲染 raw JSON。渲染/落库前尝试解析提取人类可读文本；
 * 解析不出（截断的流片段等）则原样返回，宁可显示原文也不丢内容。
 */
export function cleanRequirementContent(raw: string): string {
  const text = (raw || "").trim();
  if (!text.startsWith("{") && !text.startsWith("[")) return raw;
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed === "string") return parsed;
    if (Array.isArray(parsed)) {
      const parts = parsed
        .map((p) => (typeof p === "string" ? p : extractText(p)))
        .filter((p): p is string => !!p);
      if (parts.length) return parts.join("；");
      return raw;
    }
    const extracted = extractText(parsed);
    if (extracted) return extracted;
  } catch {
    // 非完整 JSON（流被截断）——原样返回
  }
  return raw;
}

function extractText(obj: unknown): string | null {
  if (!obj || typeof obj !== "object") return null;
  const rec = obj as Record<string, unknown>;
  for (const key of ["content", "text", "description", "requirement", "name"]) {
    const v = rec[key];
    if (typeof v === "string" && v.trim()) return v;
  }
  return null;
}
