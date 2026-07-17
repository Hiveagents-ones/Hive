import { describe, it, expect, beforeEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import LaunchGate from "./LaunchGate";
import { useChatStreamStore } from "@/features/chat/chatStreamStore";
import { INITIAL_STATE } from "@/features/chat/chatStreamStore.types";

vi.mock("@/assets/coupling_btn_icon.png", () => ({ default: "icon.png" }));

const aRequirement = {
  id: "1",
  content: "r",
  type: "requirement",
  isImplicit: false,
  deliveryStandards: [] as string[],
};

describe("LaunchGate", () => {
  beforeEach(() => {
    useChatStreamStore.setState({ ...INITIAL_STATE }, true);
  });

  const setReqAndCoupling = () =>
    useChatStreamStore.setState({
      requirements: { ...INITIAL_STATE.requirements, items: [aRequirement] },
      coupling: { ...INITIAL_STATE.coupling, ready: true },
    });

  it("disables confirm when team is still pending", () => {
    setReqAndCoupling(); // team roles empty, no error → pending
    render(<LaunchGate onConfirm={vi.fn()} />);
    expect(screen.getByTestId("launch-confirm")).toBeDisabled();
  });

  it("enables confirm when all three are ready", () => {
    setReqAndCoupling();
    useChatStreamStore.setState({
      teamEstimate: { isEstimating: false, roles: [{ name: "Eng", brief: "", assignedRequirementIds: [] }], error: "" },
    });
    render(<LaunchGate onConfirm={vi.fn()} />);
    expect(screen.getByTestId("launch-confirm")).toBeEnabled();
  });

  it("treats team estimate error as satisfied", () => {
    setReqAndCoupling();
    useChatStreamStore.setState({
      teamEstimate: { isEstimating: false, roles: [], error: "estimate failed" },
    });
    render(<LaunchGate onConfirm={vi.fn()} />);
    expect(screen.getByTestId("launch-confirm")).toBeEnabled();
  });

  it("calls onConfirm when the enabled button is clicked", () => {
    const onConfirm = vi.fn();
    setReqAndCoupling();
    useChatStreamStore.setState({
      teamEstimate: { isEstimating: false, roles: [{ name: "Eng", brief: "", assignedRequirementIds: [] }], error: "" },
    });
    render(<LaunchGate onConfirm={onConfirm} />);
    fireEvent.click(screen.getByTestId("launch-confirm"));
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("does not call onConfirm when the disabled button is clicked", () => {
    const onConfirm = vi.fn();
    setReqAndCoupling(); // team pending → disabled
    render(<LaunchGate onConfirm={onConfirm} />);
    fireEvent.click(screen.getByTestId("launch-confirm"));
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
