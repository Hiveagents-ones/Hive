import { describe, expect, it } from "vitest";
import { humanizeCollabContent } from "./collabText";

describe("humanizeCollabContent", () => {
  it("collapses a JSON object into the structured placeholder", () => {
    const result = humanizeCollabContent('{"tool": "write_file", "path": "a.ts"}');
    expect(result).toEqual({ text: "[结构化协调数据]", structured: true });
  });

  it("collapses a JSON array into the structured placeholder", () => {
    const result = humanizeCollabContent('[{"a": 1}, {"b": 2}]');
    expect(result).toEqual({ text: "[结构化协调数据]", structured: true });
  });

  it("treats malformed JSON-looking content as prose", () => {
    const result = humanizeCollabContent("{invalid");
    expect(result).toEqual({ text: "{invalid", structured: false });
  });

  it("passes through plain prose unchanged", () => {
    const result = humanizeCollabContent("我们决定采用 REST 接口方案");
    expect(result).toEqual({ text: "我们决定采用 REST 接口方案", structured: false });
  });
});

it("collapses TRUNCATED json (500-char persisted cut) by shape", () => {
  const truncated = '{"dependencies_on_others": [{"agent": "agent-17-2", "blocking": true, "wh';
  expect(humanizeCollabContent(truncated)).toEqual({ text: "[结构化协调数据]", structured: true });
});

it("keeps prose that merely opens with a brace", () => {
  const prose = "{注}这是一个说明性开头的散文,不是JSON";
  expect(humanizeCollabContent(prose).structured).toBe(false);
});
