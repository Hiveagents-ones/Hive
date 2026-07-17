import { describe, expect, it } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ExplorePage from "./ExplorePage";

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/explore"]}>
      <ExplorePage />
    </MemoryRouter>,
  );
}

describe("ExplorePage", () => {
  it("defaults to the first tab's group (官网/site)", () => {
    renderPage();
    expect(screen.getByText("山屿咖啡·品牌官网")).toBeInTheDocument();
    expect(screen.queryByText("青禾便利·门店管理后台")).not.toBeInTheDocument();
    expect(screen.queryByText("行研视点·金融分析报告站")).not.toBeInTheDocument();
  });

  it("filters case cards to the clicked tab's group only", () => {
    renderPage();

    fireEvent.click(screen.getByText("管理后台"));

    expect(screen.getByText("青禾便利·门店管理后台")).toBeInTheDocument();
    expect(screen.queryByText("山屿咖啡·品牌官网")).not.toBeInTheDocument();
    expect(screen.queryByText("行研视点·金融分析报告站")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("报告站"));

    expect(screen.getByText("行研视点·金融分析报告站")).toBeInTheDocument();
    expect(screen.queryByText("青禾便利·门店管理后台")).not.toBeInTheDocument();
  });

  it("renders the community section from MockCommunity data", () => {
    renderPage();
    expect(screen.getByText("来自社区")).toBeInTheDocument();
    expect(screen.getByText("Project 1")).toBeInTheDocument();
  });
});
