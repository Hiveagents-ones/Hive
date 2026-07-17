import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { WizardModal } from "./WizardModal";

describe("WizardModal", () => {
  it("skips the reference step for types without refs and shows '2 / 2'", () => {
    render(<WizardModal open onClose={vi.fn()} onFinish={vi.fn()} />);
    fireEvent.click(screen.getByText("供应链 / 采购"));
    const nextButton = screen.getByText("下一步:补细节");
    fireEvent.click(nextButton);
    expect(screen.getByText(/2 \/ 2/)).toBeInTheDocument();
    expect(screen.getByText("两个问题，补全关键信息")).toBeInTheDocument();
  });

  it("walks through all three steps and finishes with a draft containing ref and audience", () => {
    const onFinish = vi.fn();
    render(<WizardModal open onClose={vi.fn()} onFinish={onFinish} />);

    fireEvent.click(screen.getByText("官网 / 展示站"));
    fireEvent.click(screen.getByText("下一步:选参考"));

    fireEvent.click(screen.getByText("山屿咖啡·官网"));
    fireEvent.click(screen.getByText("下一步:补细节"));

    fireEvent.change(screen.getByLabelText("这是给谁用的?"), {
      target: { value: "本地咖啡爱好者" },
    });

    fireEvent.click(screen.getByText("填入输入框，开始对话"));

    expect(onFinish).toHaveBeenCalledTimes(1);
    const draft = onFinish.mock.calls[0][0] as string;
    expect(draft).toContain("参考");
    expect(draft).toContain("本地咖啡爱好者");
  });
});
