import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ExampleCards } from "./ExampleCards";

describe("ExampleCards", () => {
  it("renders 4 example cards with hint label", () => {
    render(<ExampleCards onSelect={() => {}} />);
    expect(screen.getAllByRole("button")).toHaveLength(4);
    expect(screen.getByText("— 试试这些，点击即可开始 —")).toBeInTheDocument();
    expect(screen.getByText(/咖啡店官网/)).toBeInTheDocument();
  });

  it("click passes full prefill text to onSelect", () => {
    const onSelect = vi.fn();
    render(<ExampleCards onSelect={onSelect} />);
    fireEvent.click(screen.getByTestId("example-card-coffee-shop"));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith(expect.stringContaining("咖啡店官网"));
  });

  it("renders gradient fallback when screenshot is absent", () => {
    render(<ExampleCards onSelect={() => {}} />);
    const card = screen.getByTestId("example-card-coffee-shop");
    const shot = card.querySelector("div");
    expect(shot?.getAttribute("style")).toContain("linear-gradient");
  });
});
