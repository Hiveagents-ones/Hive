import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

vi.mock("../../components", () => ({
  LoginComponent: () => <div>登录表单</div>,
}));

import { LoginPage } from "./LoginPage";

describe("LoginPage dismissal policy", () => {
  it("cannot be dismissed with Escape or the mask when dismissal is disabled", async () => {
    const onClose = vi.fn();

    render(
      <MemoryRouter>
        <LoginPage open dismissible={false} onClose={onClose} />
      </MemoryRouter>,
    );

    expect(await screen.findByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape", keyCode: 27 });
    const wrapper = document.querySelector(".ant-modal-wrap");
    expect(wrapper).not.toBeNull();
    fireEvent.click(wrapper as Element);

    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });
});
