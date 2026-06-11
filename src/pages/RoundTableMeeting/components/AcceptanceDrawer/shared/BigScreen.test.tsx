import { describe, it, expect, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import { BigScreen } from "./BigScreen";

describe("BigScreen", () => {
  it("shows placeholder when no screenshots", () => {
    render(<BigScreen screenshots={[]} currentTool={null} />);
    expect(screen.getByText(/等待截图/)).toBeTruthy();
  });

  it("renders the latest screenshot first", () => {
    render(
      <BigScreen
        screenshots={[
          { url: "https://media.example.com/a.png", ts: 1 },
          { url: "https://media.example.com/b.png", ts: 2 },
        ]}
        currentTool={null}
      />
    );
    const img = screen.getByRole("img") as HTMLImageElement;
    expect(img.src).toContain("b.png");
  });

  it("rotates screenshots every 1500ms", () => {
    vi.useFakeTimers();
    render(
      <BigScreen
        screenshots={[
          { url: "https://media.example.com/a.png", ts: 1 },
          { url: "https://media.example.com/b.png", ts: 2 },
        ]}
        currentTool={null}
      />
    );
    let img = screen.getByRole("img") as HTMLImageElement;
    expect(img.src).toContain("b.png");
    act(() => { vi.advanceTimersByTime(1500); });
    img = screen.getByRole("img") as HTMLImageElement;
    expect(img.src).toContain("a.png");
    vi.useRealTimers();
  });

  it("shows current tool chip", () => {
    render(
      <BigScreen
        screenshots={[]}
        currentTool={{ toolName: "browser_click", desc: "立即购买", ts: 1 }}
      />
    );
    expect(screen.getByText("browser_click")).toBeTruthy();
    expect(screen.getByText(/立即购买/)).toBeTruthy();
  });
});
