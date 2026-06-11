import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { TypewriterStream } from "./TypewriterStream";

describe("TypewriterStream", () => {
  it("renders provided text", async () => {
    render(<TypewriterStream text="Hello, world" />);
    // The stream types char-by-char; the full text resolves shortly after.
    expect(await screen.findByText(/Hello, world/)).toBeTruthy();
  });

  it("shows placeholder when text is empty", () => {
    render(<TypewriterStream text="" placeholder="等待中..." />);
    expect(screen.getByText("等待中...")).toBeTruthy();
  });

  it("includes blinking cursor element", () => {
    render(<TypewriterStream text="x" />);
    expect(screen.getByTestId("typewriter-cursor")).toBeTruthy();
  });
});
