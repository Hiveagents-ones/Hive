import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import AppChrome from "./AppChrome";

describe("AppChrome", () => {
  it("renders ONES logo, nav links, and children", () => {
    render(
      <MemoryRouter initialEntries={["/home-next"]}>
        <AppChrome>
          <div>子内容</div>
        </AppChrome>
      </MemoryRouter>,
    );

    expect(screen.getByText("ONES")).toBeInTheDocument();
    expect(screen.getByText("子内容")).toBeInTheDocument();

    const projectsLink = screen.getByText("我的项目");
    expect(projectsLink.closest("a")).toHaveAttribute("href", "/projects");

    const exploreLink = screen.getByText("探索");
    expect(exploreLink.closest("a")).toHaveAttribute("href", "/explore");

    const creatorLink = screen.getByText("创作者平台");
    expect(creatorLink.closest("a")).toHaveAttribute("href", "/creatorPlatform");
  });

  it("marks the current route's nav link as active", () => {
    render(
      <MemoryRouter initialEntries={["/projects"]}>
        <AppChrome>
          <div>子内容</div>
        </AppChrome>
      </MemoryRouter>,
    );

    const projectsLink = screen.getByText("我的项目").closest("a");
    const exploreLink = screen.getByText("探索").closest("a");

    expect(projectsLink?.className).toContain("active");
    expect(exploreLink?.className).not.toContain("active");
  });
});
