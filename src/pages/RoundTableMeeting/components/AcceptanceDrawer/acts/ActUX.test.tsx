import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActUX } from "./ActUX";

describe("ActUX", () => {
  it("shows placeholders (no mock traces/thinking/screenshot) when nothing streamed", () => {
    render(<ActUX uxStream="" uxScreenshots={[]} currentTool={null} />);
    expect(screen.getByText(/UX真人秀/)).toBeTruthy();
    expect(screen.getByText("等待截图...")).toBeTruthy();
    expect(screen.getByText("等待 UX 验证 Agent 输出…")).toBeTruthy();
    expect(screen.getByTestId("trace-empty")).toBeTruthy();
    // Old mock content must be gone.
    expect(screen.queryByText(/点击登录按钮/)).toBeNull();
    expect(screen.queryByText(/输入用户名 admin/)).toBeNull();
    expect(screen.queryByText(/登录页面的表单验证/)).toBeNull();
  });

  it("renders the real ux stream, screenshot and current tool", () => {
    render(
      <ActUX
        uxStream="正在点击开始按钮"
        uxScreenshots={[{ url: "https://example.com/shot.png", ts: 1 }]}
        currentTool={{ toolName: "browser_click", desc: "点击开始", ts: 1 }}
      />,
    );
    expect(screen.getByText("正在点击开始按钮")).toBeTruthy();
    expect(screen.getByText(/browser_click → 点击开始/)).toBeTruthy();
    const img = screen.getByAltText("screenshot") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("https://example.com/shot.png");
    expect(screen.queryByTestId("trace-empty")).toBeNull();
  });
});
