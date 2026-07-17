import { describe, it, expect } from "vitest";
import { buildDraft } from "./draft";

describe("buildDraft", () => {
  it("concatenates all fields", () => {
    expect(
      buildDraft({
        typeLabel: "官网 / 展示站",
        refTitle: "山屿咖啡·官网",
        audience: "本地咖啡爱好者",
        contents: "菜单展示、在线预约",
      }),
    ).toBe(
      '做一个官网 / 展示站(参考"山屿咖啡·官网"的结构):面向本地咖啡爱好者;包含菜单展示、在线预约。',
    );
  });

  it("only has typeLabel", () => {
    expect(
      buildDraft({
        typeLabel: "管理后台",
        refTitle: null,
        audience: "",
        contents: "",
      }),
    ).toBe("做一个管理后台。");
  });

  it("falls back to '项目' and has no dangling punctuation when all empty", () => {
    expect(
      buildDraft({
        typeLabel: null,
        refTitle: null,
        audience: "",
        contents: "",
      }),
    ).toBe("做一个项目。");
  });
});
