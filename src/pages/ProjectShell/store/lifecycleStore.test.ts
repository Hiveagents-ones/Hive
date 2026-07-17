import { describe, expect, it } from "vitest";
import { stageFromEvent } from "./lifecycleStore";

describe("stageFromEvent", () => {
  it("execution_started moves clarify -> execute", () => {
    expect(stageFromEvent("execution_started", "clarify")).toBe("execute");
  });
  it("round_completed moves execute -> accept", () => {
    expect(stageFromEvent("round_completed", "execute")).toBe("accept");
  });
  it("delivery_ready moves any -> deliver", () => {
    expect(stageFromEvent("delivery_ready", "accept")).toBe("deliver");
  });
  it("execution_failed keeps execute (rework stays in execute)", () => {
    expect(stageFromEvent("execution_failed", "execute")).toBe("execute");
  });
  it("unknown event keeps current stage", () => {
    expect(stageFromEvent("heartbeat", "execute")).toBe("execute");
  });
});
