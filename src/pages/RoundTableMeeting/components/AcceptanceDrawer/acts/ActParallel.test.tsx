import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ActParallel } from "./ActParallel";

describe("ActParallel", () => {
  it("renders both code and api panes with their streams", () => {
    render(<ActParallel codeStream="reviewing structure" apiStream="GET /api/x ok" />);
    expect(screen.getByText(/双线作战/)).toBeTruthy();
    expect(screen.getByText(/reviewing structure/)).toBeTruthy();
    expect(screen.getByText(/GET \/api\/x ok/)).toBeTruthy();
  });
});
