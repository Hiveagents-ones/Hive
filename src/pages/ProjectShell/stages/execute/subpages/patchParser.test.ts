import { describe, expect, it } from "vitest";
import { parsePatch } from "./patchParser";

const SINGLE_FILE_MULTI_HUNK = `diff --git a/src/foo.ts b/src/foo.ts
index 1111111..2222222 100644
--- a/src/foo.ts
+++ b/src/foo.ts
@@ -1,3 +1,4 @@
 line1
+added1
 line2
-removed1
@@ -10,2 +11,3 @@
 line10
+added2
 line11
`;

const MULTI_FILE = `diff --git a/a.ts b/a.ts
--- a/a.ts
+++ b/a.ts
@@ -1,1 +1,1 @@
-old
+new
diff --git a/b.ts b/b.ts
--- a/b.ts
+++ b/b.ts
@@ -1,1 +1,2 @@
 ctx
+brand new
`;

describe("parsePatch", () => {
  it("parses a single file with multiple hunks", () => {
    const result = parsePatch(SINGLE_FILE_MULTI_HUNK);
    expect(result).toHaveLength(1);
    expect(result[0].file).toBe("src/foo.ts");
    expect(result[0].hunks).toHaveLength(2);

    const [hunk1, hunk2] = result[0].hunks;
    expect(hunk1.header).toBe("@@ -1,3 +1,4 @@");
    expect(hunk1.lines).toEqual([
      { kind: "ctx", text: "line1" },
      { kind: "add", text: "added1" },
      { kind: "ctx", text: "line2" },
      { kind: "del", text: "removed1" },
    ]);

    expect(hunk2.header).toBe("@@ -10,2 +11,3 @@");
    expect(hunk2.lines).toEqual([
      { kind: "ctx", text: "line10" },
      { kind: "add", text: "added2" },
      { kind: "ctx", text: "line11" },
    ]);
  });

  it("parses multiple files each with their own hunks", () => {
    const result = parsePatch(MULTI_FILE);
    expect(result).toHaveLength(2);
    expect(result[0].file).toBe("a.ts");
    expect(result[0].hunks).toHaveLength(1);
    expect(result[1].file).toBe("b.ts");
    expect(result[1].hunks[0].lines).toEqual([
      { kind: "ctx", text: "ctx" },
      { kind: "add", text: "brand new" },
    ]);
  });

  it("returns [] for empty input", () => {
    expect(parsePatch("")).toEqual([]);
  });

  it("returns [] for garbage input with no diff markers", () => {
    expect(parsePatch("this is not a diff at all\njust some text")).toEqual([]);
  });

  it("tolerates non-string input without throwing", () => {
    // @ts-expect-error - intentionally passing an invalid type to test tolerance
    expect(parsePatch(null)).toEqual([]);
    // @ts-expect-error - intentionally passing an invalid type to test tolerance
    expect(parsePatch(undefined)).toEqual([]);
  });
});
