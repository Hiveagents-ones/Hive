import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { RequirementCard } from "./RequirementCard";
import type { Requirement } from "@/features/chat/chatStreamStore.types";

const doneReq: Requirement = {
  id: "1",
  content: "登录功能",
  type: "requirement",
  isImplicit: false,
  deliveryStandards: ["支持手机号登录"],
};
const pendingReq: Requirement = {
  id: "2",
  content: "支付功能",
  type: "requirement",
  isImplicit: false,
  deliveryStandards: [],
};

describe("RequirementCard", () => {
  it("shows remaining count and disables confirm when a requirement is unfinished", () => {
    render(<RequirementCard items={[doneReq, pendingReq]} onConfirm={vi.fn()} />);
    expect(screen.getByText("需求卡片")).toBeInTheDocument();
    expect(screen.getByText("登录功能")).toBeInTheDocument();
    expect(screen.getByText("支付功能")).toBeInTheDocument();
    expect(screen.getByText("还差 1 项即可开工")).toBeInTheDocument();
    expect(screen.getByText("确认并开工")).toBeDisabled();
  });

  it("enables confirm and calls onConfirm when all requirements are done", () => {
    const onConfirm = vi.fn();
    render(<RequirementCard items={[doneReq]} onConfirm={onConfirm} />);
    expect(screen.getByText("可以开工了")).toBeInTheDocument();
    const btn = screen.getByText("确认并开工");
    expect(btn).toBeEnabled();
    fireEvent.click(btn);
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("disables launch while AA is still updating the requirements", () => {
    const onConfirm = vi.fn();
    render(
      <RequirementCard
        items={[doneReq]}
        onConfirm={onConfirm}
        isSending
      />,
    );

    expect(
      screen.getByText("AA 正在更新需求，完成后即可开工"),
    ).toBeInTheDocument();
    const button = screen.getByRole("button", { name: "需求更新中…" });
    expect(button).toBeDisabled();
    fireEvent.click(button);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("shows AA 梳理中提示 (not 可以开工了) and disables confirm when list is empty", () => {
    render(<RequirementCard items={[]} onConfirm={vi.fn()} />);
    expect(screen.getByText("AA 正在帮你梳理需求…")).toBeInTheDocument();
    expect(screen.queryByText("可以开工了")).not.toBeInTheDocument();
    expect(screen.getByText("确认并开工")).toBeDisabled();
  });
});
