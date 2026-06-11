import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActParallel } from "./ActParallel";

describe("ActParallel", () => {
  it("shows placeholders (no mock code/api) when streams are empty", () => {
    render(<ActParallel codeStream="" apiStream="" />);
    expect(screen.getByText(/双线作战/)).toBeTruthy();
    expect(screen.getByText("等待代码审查启动...")).toBeTruthy();
    expect(screen.getByText("等待 API 测试启动...")).toBeTruthy();
    // The old hard-coded mock fallbacks must be gone.
    expect(screen.queryByText(/useProjectData/)).toBeNull();
    expect(screen.queryByText(/proj-8821/)).toBeNull();
  });

  it("types out the real code and api streams", async () => {
    render(<ActParallel codeStream="REALCODE123" apiStream="REALAPI456" />);
    // TypewriterStream types char-by-char; the full text resolves shortly.
    expect(await screen.findByText("REALCODE123")).toBeTruthy();
    expect(await screen.findByText("REALAPI456")).toBeTruthy();
  });
});
