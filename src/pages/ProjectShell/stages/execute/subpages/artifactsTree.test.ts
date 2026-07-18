import { describe, expect, it } from "vitest";
import { buildDirTree } from "./artifactsTree";

describe("buildDirTree", () => {
  it("aggregates first-level directories with counts", () => {
    const tree = buildDirTree([
      { file_path: "src/api/execution.ts" },
      { file_path: "src/pages/App.tsx" },
      { file_path: "src/pages/Home.tsx" },
      { file_path: "README.md" },
    ]);

    expect(tree).toEqual([
      { name: "全部文件", count: 4, prefix: "" },
      { name: "src", count: 3, prefix: "src" },
    ]);
  });

  it("returns only the 全部文件 entry when given an empty list", () => {
    expect(buildDirTree([])).toEqual([{ name: "全部文件", count: 0, prefix: "" }]);
  });

  it("groups files without a slash under the root bucket", () => {
    const tree = buildDirTree([{ file_path: "package.json" }, { file_path: "vite.config.ts" }]);
    expect(tree).toEqual([{ name: "全部文件", count: 2, prefix: "" }]);
  });

  it("preserves first-seen order of directories", () => {
    const tree = buildDirTree([
      { file_path: "b/x.ts" },
      { file_path: "a/y.ts" },
      { file_path: "b/z.ts" },
    ]);
    expect(tree.map((t) => t.name)).toEqual(["全部文件", "b", "a"]);
  });
});
