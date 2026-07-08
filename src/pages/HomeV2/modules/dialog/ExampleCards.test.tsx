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

  it("renders the real project screenshot when provided", () => {
    render(<ExampleCards onSelect={() => {}} />);
    const card = screen.getByTestId("example-card-coffee-shop");
    const img = card.querySelector("img");
    expect(img?.getAttribute("src")).toBe("/examples/coffee-shop.webp");
    // No gradient inline style when a screenshot exists.
    expect(card.querySelector("div")?.getAttribute("style")).toBeNull();
  });
});
