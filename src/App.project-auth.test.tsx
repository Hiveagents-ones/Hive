import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

const lifecycleApi = vi.hoisted(() => ({
  getProjectLifecycle: vi.fn(),
}));

const subrouteMounts = vi.hoisted(() => ({
  worktree: vi.fn(),
  replay: vi.fn(),
  files: vi.fn(),
}));

vi.mock("@/api/lifecycle", () => ({
  getProjectLifecycle: lifecycleApi.getProjectLifecycle,
}));

vi.mock("./pages", () => ({
  StartUsingPage: () => null,
  PricingPage: () => null,
  LoginPage: ({
    open,
    onLoginSuccess,
    dismissible,
  }: {
    open?: boolean;
    onLoginSuccess?: (isNewUser: boolean) => void;
    dismissible?: boolean;
  }) =>
    open ? (
      <div role="dialog" data-dismissible={String(dismissible)}>
        登录后继续查看项目
        <button
          type="button"
          onClick={() => {
            localStorage.setItem("auth_token", "new-session-token");
            onLoginSuccess?.(true);
          }}
        >
          模拟登录成功
        </button>
      </div>
    ) : null,
}));

vi.mock(
  "./pages/ProjectShell/stages/execute/subpages/WorktreePage",
  () => ({
    default: () => {
      subrouteMounts.worktree();
      return <div>工作树</div>;
    },
  }),
);

vi.mock("./pages/ProjectShell/stages/execute/subpages/ReplayPage", () => ({
  default: () => {
    subrouteMounts.replay();
    return <div>完整日志</div>;
  },
}));

vi.mock("./pages/ProjectShell/stages/execute/subpages/FilesPage", () => ({
  default: () => {
    subrouteMounts.files();
    return <div>产出文件</div>;
  },
}));

import App from "./App";

describe("项目深链认证边界", () => {
  beforeEach(() => {
    localStorage.clear();
    lifecycleApi.getProjectLifecycle.mockReset();
    subrouteMounts.worktree.mockReset();
    subrouteMounts.replay.mockReset();
    subrouteMounts.files.mockReset();
    window.history.replaceState({}, "", "/");
  });

  it("无 token 时打开登录流程、保留目标地址且不读取项目生命周期", async () => {
    lifecycleApi.getProjectLifecycle.mockRejectedValue(
      new Error("资源不存在"),
    );
    window.history.replaceState(
      {},
      "",
      "/project/800?from=notification#delivery",
    );

    render(<App />);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveTextContent(
      "登录后继续查看项目",
    );
    expect(dialog).toHaveAttribute("data-dismissible", "false");
    expect(window.location.pathname).toBe("/project/800");
    expect(window.location.search).toBe("?from=notification");
    expect(window.location.hash).toBe("#delivery");
    expect(screen.queryByText("资源不存在")).not.toBeInTheDocument();
    expect(lifecycleApi.getProjectLifecycle).not.toHaveBeenCalled();
  });

  it.each([
    ["/project/800/worktree", subrouteMounts.worktree],
    ["/project/800/replay", subrouteMounts.replay],
    ["/project/800/files", subrouteMounts.files],
  ])("无 token 时不挂载受保护子路由 %s", async (path, mountSpy) => {
    window.history.replaceState({}, "", path);

    render(<App />);

    const dialog = await screen.findByRole("dialog");
    expect(dialog).toHaveAttribute("data-dismissible", "false");
    expect(mountSpy).not.toHaveBeenCalled();
    expect(lifecycleApi.getProjectLifecycle).not.toHaveBeenCalled();
  });

  it("有 token 时保留真实的项目 404，不误触发登录流程", async () => {
    localStorage.setItem("auth_token", "tenant-scoped-token");
    lifecycleApi.getProjectLifecycle.mockRejectedValue(
      new Error("资源不存在"),
    );
    window.history.replaceState({}, "", "/project/800");

    render(<App />);

    expect(await screen.findByText("资源不存在")).toBeInTheDocument();
    await waitFor(() => {
      expect(lifecycleApi.getProjectLifecycle).toHaveBeenCalledWith("800");
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("从项目深链登录成功后仍回到原目标地址", async () => {
    lifecycleApi.getProjectLifecycle.mockResolvedValue({
      projectId: 800,
      stage: "ideate",
      status: "draft",
      phase: "conversation",
      progress: 0,
      conversationId: null,
      round: null,
      previewUrl: null,
      etaSeconds: null,
      artifactType: "web",
    });
    window.history.replaceState(
      {},
      "",
      "/project/800?from=notification#delivery",
    );
    const user = userEvent.setup();

    render(<App />);
    await user.click(
      await screen.findByRole("button", { name: "模拟登录成功" }),
    );

    expect(window.location.pathname).toBe("/project/800");
    expect(window.location.search).toBe("?from=notification");
    expect(window.location.hash).toBe("#delivery");
    expect(
      await screen.findByRole("link", { name: /回到对话继续澄清/ }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
