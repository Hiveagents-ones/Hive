import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActUX } from "./ActUX";

describe("ActUX", () => {
  it("composes BigScreen + TypewriterStream", () => {
    render(
      <ActUX
        uxStream="login flow ok"
        uxScreenshots={[]}
        currentTool={null}
      />
    );
    expect(screen.getByText(/UX 真人秀/)).toBeTruthy();
    expect(screen.getByText(/login flow ok/)).toBeTruthy();
  });
});
