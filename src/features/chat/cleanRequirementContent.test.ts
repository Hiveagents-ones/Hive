import { describe, it, expect } from "vitest";
import { cleanRequirementContent } from "./cleanRequirementContent";

describe("cleanRequirementContent", () => {
  it("returns plain text untouched", () => {
    expect(cleanRequirementContent("支持任务的增删改查")).toBe(
      "支持任务的增删改查",
    );
    expect(cleanRequirementContent("")).toBe("");
  });

  it("extracts content field from a JSON object string", () => {
    expect(
      cleanRequirementContent('{"content":"任务状态标记","index":2}'),
    ).toBe("任务状态标记");
  });

  it("extracts from alternative keys (text/description)", () => {
    expect(cleanRequirementContent('{"text":"现代 UI 风格"}')).toBe(
      "现代 UI 风格",
    );
    expect(cleanRequirementContent('{"description":"看板视图"}')).toBe(
      "看板视图",
    );
  });

  it("joins string/object arrays", () => {
    expect(cleanRequirementContent('["增","删","改"]')).toBe("增；删；改");
    expect(
      cleanRequirementContent('[{"content":"a"},{"content":"b"}]'),
    ).toBe("a；b");
  });

  it("keeps truncated JSON fragments as-is (never lose content)", () => {
    const truncated = '{"content":"任务的增';
    expect(cleanRequirementContent(truncated)).toBe(truncated);
  });

  it("keeps JSON without any known text key as-is", () => {
    const raw = '{"foo": 1}';
    expect(cleanRequirementContent(raw)).toBe(raw);
  });
});
