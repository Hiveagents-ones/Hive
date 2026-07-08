import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { DialogEmptyState } from "./DialogEmptyState";

vi.mock("@/hooks/useUserProfile", () => ({
  useUserProfile: () => null,
}));
vi.mock("@/components", () => ({
  MagicCard: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  RainbowButton: ({
    children,
    ...rest
  }: React.ButtonHTMLAttributes<HTMLButtonElement>) => (
    <button {...rest}>{children}</button>
  ),
}));
vi.mock("@/components/FileUpload/FileUpload", () => ({
  default: () => null,
}));

function Harness() {
  const [value, setValue] = useState("");
  return <DialogEmptyState inputValue={value} onInputChange={setValue} />;
}

describe("DialogEmptyState", () => {
  it("renders value proposition, steps and example cards", () => {
    render(<Harness />);
    expect(
      screen.getByText("说出你的需求，AI 团队从需求到交付帮你做完"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("process-steps")).toBeInTheDocument();
    expect(screen.getByTestId("example-card-coffee-shop")).toBeInTheDocument();
    expect(
      screen.getByPlaceholderText("描述你想做的项目，越具体越好…"),
    ).toBeInTheDocument();
  });

  it("overrides input-container fixed positioning so it flows in document order", () => {
    const { container } = render(<Harness />);
    const inputContainer = container.querySelector(".input-container");
    expect(inputContainer).not.toBeNull();
    const el = inputContainer as HTMLElement;
    expect(el.style.position).toBe("static");
    expect(el.style.transform).toBe("none");
    expect(el.style.pointerEvents).toBe("auto");
  });

  it("clicking an example card prefills and focuses the textarea", async () => {
    render(<Harness />);
    fireEvent.click(screen.getByTestId("example-card-coffee-shop"));
    const textarea = screen.getByPlaceholderText(
      "描述你想做的项目，越具体越好…",
    ) as HTMLTextAreaElement;
    await waitFor(() => expect(textarea.value).toContain("咖啡店官网"));
    await waitFor(() => expect(document.activeElement).toBe(textarea));
  });
});
