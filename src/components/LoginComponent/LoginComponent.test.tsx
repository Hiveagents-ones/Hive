import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

const authApi = vi.hoisted(() => ({
  phoneLogin: vi.fn(),
}));

const profileApi = vi.hoisted(() => ({
  updateProfile: vi.fn(),
}));

vi.mock("../../api/auth", () => ({
  phoneLogin: authApi.phoneLogin,
  emailLogin: vi.fn(),
  sendVerificationCode: vi.fn(),
  sendEmailVerificationCode: vi.fn(),
}));

vi.mock("@/api", () => ({
  userApi: profileApi,
}));

vi.mock("../../api/realtime", () => ({
  disconnectRealtime: vi.fn(),
}));

vi.mock("@/contexts/AppContext", () => ({
  useAppContext: () => ({
    handleApiError: vi.fn(),
  }),
}));

import { LoginComponent } from "./LoginComponent";

describe("LoginComponent authentication completion", () => {
  beforeEach(() => {
    authApi.phoneLogin.mockReset();
    profileApi.updateProfile.mockReset();
  });

  it("notifies the host without waiting for profile refresh", async () => {
    authApi.phoneLogin.mockResolvedValue({ is_new_user: false });
    profileApi.updateProfile.mockReturnValue(new Promise(() => {}));
    const onLoginSuccess = vi.fn();
    const user = userEvent.setup();

    render(
      <MemoryRouter>
        <LoginComponent onLoginSuccess={onLoginSuccess} />
      </MemoryRouter>,
    );

    await user.type(screen.getByPlaceholderText("请输入手机号"), "13800138000");
    await user.type(screen.getByPlaceholderText("请输入验证码"), "123456");
    await user.click(screen.getByRole("button", { name: /登\s*录/ }));

    await waitFor(() => {
      expect(authApi.phoneLogin).toHaveBeenCalledWith(
        "13800138000",
        "123456",
        "",
      );
    });
    await waitFor(() => {
      expect(onLoginSuccess).toHaveBeenCalledWith(false);
    });
  });
});
