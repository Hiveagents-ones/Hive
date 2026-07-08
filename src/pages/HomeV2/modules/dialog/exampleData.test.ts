import { describe, it, expect } from "vitest";
import { PROCESS_STEPS, TOTAL_TIME_LABEL } from "./processTimings";
import { EXAMPLE_PROJECTS } from "./exampleProjects";

describe("processTimings", () => {
  it("has exactly 5 steps with non-empty fields", () => {
    expect(PROCESS_STEPS).toHaveLength(5);
    for (const s of PROCESS_STEPS) {
      expect(s.title).toBeTruthy();
      expect(s.note).toBeTruthy();
      expect(s.time).toBeTruthy();
    }
  });

  it("total label matches approved copy", () => {
    expect(TOTAL_TIME_LABEL).toBe("一般项目从说出需求到上线，约 2~4 小时");
  });
});

describe("exampleProjects", () => {
  it("has 4 projects with unique ids", () => {
    expect(EXAMPLE_PROJECTS).toHaveLength(4);
    const ids = EXAMPLE_PROJECTS.map((p) => p.id);
    expect(new Set(ids).size).toBe(4);
  });

  it("prefill texts are sendable-quality (40-100 chars) and gradients valid", () => {
    for (const p of EXAMPLE_PROJECTS) {
      expect(p.prefillText.length).toBeGreaterThanOrEqual(40);
      expect(p.prefillText.length).toBeLessThanOrEqual(100);
      expect(p.fallbackGradient).toMatch(/linear-gradient/);
    }
  });
});
