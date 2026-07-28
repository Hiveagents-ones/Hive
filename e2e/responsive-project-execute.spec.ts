import { expect, test, type Locator, type Page } from "@playwright/test";

const roundId = "round-responsive-execute";

async function textLineCount(locator: Locator): Promise<number> {
  return locator.evaluate((element) => {
    const style = getComputedStyle(element);
    const fontSize = Number.parseFloat(style.fontSize);
    const lineHeight = Number.parseFloat(style.lineHeight) || fontSize * 1.2;
    return Math.max(1, Math.round(element.getBoundingClientRect().height / lineHeight));
  });
}

async function openExecutePage(page: Page, width: number, expanded = true) {
  await page.setViewportSize({ width, height: 844 });
  await page.addInitScript((shouldExpand) => {
    localStorage.setItem("auth_token", "responsive-project-execute-test-token");
    if (shouldExpand) {
      localStorage.setItem("project-shell:execute-expanded", "1");
    } else {
      localStorage.removeItem("project-shell:execute-expanded");
    }
  }, expanded);

  await page.route("**/api/v1/projects/800/lifecycle/", async (route) => {
    await route.fulfill({
      json: {
        project_id: 800,
        stage: "execute",
        status: "in_progress",
        phase: "working",
        progress: 5,
        conversation_id: 995,
        round: {
          id: roundId,
          status: "waiting_user",
          execution_phase: "ecs_started",
          round_number: 15,
          started_at: "2026-07-28T01:00:00Z",
          completed_at: null,
          passed_requirements: 0,
          total_requirements: 1,
        },
        preview_url: null,
        eta_seconds: null,
        artifact_type: "web",
      },
    });
  });
  await page.route(`**/api/v1/execution/rounds/${roundId}/status/`, async (route) => {
    await route.fulfill({
      json: {
        id: roundId,
        status: "waiting_user",
        round_number: 15,
        started_at: "2026-07-28T01:00:00Z",
        completed_at: null,
        duration_seconds: 60,
        summary: "",
        error_message: "",
        usage: { total_tokens: 0, total_cost_usd: 0, total_llm_calls: 0 },
        progress: {
          current_phase: "ecs_started",
          current_agent: "",
          current_task: "",
          progress_percent: 5,
          completed_tasks: 0,
          total_tasks: 0,
          completed_requirements: 0,
          total_requirements: 1,
          last_event: "",
          last_event_data: {},
          updated_at: "2026-07-28T01:01:00Z",
        },
      },
    });
  });
  await page.route(`**/api/v1/execution/rounds/${roundId}/`, async (route) => {
    await route.fulfill({
      json: {
        id: roundId,
        status: "waiting_user",
        user_gate: {
          question: "允许开始修改吗?",
          agent_id: "orchestrator",
          task_id: "task-1",
          request_id: "request-1",
          requested_at: "2026-07-28T01:01:00Z",
        },
      },
    });
  });
  await page.route(`**/api/v1/execution/rounds/${roundId}/agent-usage/`, async (route) => {
    await route.fulfill({ json: { agents: [], round_total_cost: 0 } });
  });
  await page.route("**/api/v1/execution/artifacts/**", async (route) => {
    await route.fulfill({ json: { count: 0, results: [] } });
  });
  await page.route("**/api/v1/agent-collaborations/**", async (route) => {
    await route.fulfill({
      json: {
        count: 5,
        next: null,
        results: [
          "consensus_r1",
          "consensus_r2",
          "consensus_r3",
          "consensus_r3_final",
          "consensus_r4",
        ].map((phase, index) => ({
          id: index + 1,
          content: `讨论移动端布局 ${index + 1}`,
          tag: "discussion",
          agent_no: "Agent-800-1-a1b2c3",
          inner_round_number: index + 1,
          phase,
          created_at: "2026-07-28T01:01:00Z",
        })),
      },
    });
  });
  await page.route("**/api/v1/projects/800/team/", async (route) => {
    await route.fulfill({
      json: [
        {
          id: 1,
          agent: {
            id: null,
            name: "前端工程师",
            agent_no: "Agent-800-1-a1b2c3",
            duty: "实现前端页面",
            avatar: "",
            cost_per_min: "0.00",
          },
          role: "前端工程师",
          status: "Working",
          time_spent: "",
          cost: "0.00",
          progress: 0,
          progress_total: 100,
          joined_at: "2026-07-28T01:00:00Z",
        },
      ],
    });
  });

  await page.goto("/project/800", { waitUntil: "domcontentloaded" });
  if (expanded) {
    await expect(page.getByText("团队动态", { exact: true })).toBeVisible();
  } else {
    await expect(page.getByRole("heading", { name: "AI 团队工作中" })).toBeVisible();
  }
  await expect(page.getByText("允许开始修改吗?", { exact: true })).toBeVisible();
  if (expanded) {
    await expect(page.getByText("圆桌会议进行中 · 第 5 / 6 轮", { exact: true })).toBeVisible();
  }
}

test("expanded project execution stays readable at 390px", async ({ page }) => {
  await openExecutePage(page, 390);

  const heading = page.getByRole("heading", { name: "AI 团队工作中" });
  const collapse = page.getByRole("button", { name: "收起 ↑" });
  const roundtableTitle = page.getByText("圆桌会议进行中 · 第 5 / 6 轮", { exact: true });
  const listen = page.getByRole("link", { name: "旁听全程 →" });

  expect(await textLineCount(heading)).toBe(1);
  expect(await textLineCount(collapse)).toBe(1);
  expect(await textLineCount(roundtableTitle)).toBe(1);

  const titleBox = await roundtableTitle.boundingBox();
  const listenBox = await listen.boundingBox();
  expect(titleBox).not.toBeNull();
  expect(listenBox).not.toBeNull();
  const overlap = !(
    (titleBox?.x ?? 0) + (titleBox?.width ?? 0) <= (listenBox?.x ?? 0) ||
    (listenBox?.x ?? 0) + (listenBox?.width ?? 0) <= (titleBox?.x ?? 0) ||
    (titleBox?.y ?? 0) + (titleBox?.height ?? 0) <= (listenBox?.y ?? 0) ||
    (listenBox?.y ?? 0) + (listenBox?.height ?? 0) <= (titleBox?.y ?? 0)
  );
  expect(overlap).toBe(false);

  const entryCards = [
    page.getByRole("link", { name: /工作树/ }),
    page.getByRole("link", { name: /完整日志/ }),
    page.getByRole("link", { name: /产出文件/ }),
  ];
  for (const card of entryCards) {
    const box = await card.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.width ?? 0).toBeGreaterThanOrEqual(300);
  }

  await expect(page.getByText("AA 主持人", { exact: true })).toBeVisible();
  await expect(page.getByText("orchestrator", { exact: true })).toHaveCount(0);

  const layout = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    mediaMatches: window.matchMedia("(max-width: 700px)").matches,
    progressRowStyle: (() => {
      const element = document.querySelector<HTMLElement>("[class*='progressRow']");
      if (!element) return null;
      const style = getComputedStyle(element);
      return { width: style.width, maxWidth: style.maxWidth, boxSizing: style.boxSizing };
    })(),
    overflowElements: Array.from(document.querySelectorAll<HTMLElement>("*"))
      .map((element) => ({
        tag: element.tagName,
        className: element.className,
        left: element.getBoundingClientRect().left,
        right: element.getBoundingClientRect().right,
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
      }))
      .filter(({ left, right }) => left < 0 || right > window.innerWidth + 0.5)
      .slice(0, 10),
  }));
  expect(
    layout.scrollWidth,
    JSON.stringify(layout, null, 2),
  ).toBe(layout.clientWidth);
});

test("collapsed project execution stays within a 390px viewport", async ({ page }) => {
  await openExecutePage(page, 390, false);

  await expect(page.getByRole("heading", { name: "AI 团队工作中" })).toBeVisible();
  await expect(page.getByText("5%", { exact: true })).toBeVisible();

  const layout = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    mediaMatches: window.matchMedia("(max-width: 700px)").matches,
    progressRowStyle: (() => {
      const element = document.querySelector<HTMLElement>("[class*='progressRow']");
      if (!element) return null;
      const style = getComputedStyle(element);
      return { width: style.width, maxWidth: style.maxWidth, boxSizing: style.boxSizing };
    })(),
    overflowElements: Array.from(document.querySelectorAll<HTMLElement>("*"))
      .map((element) => ({
        tag: element.tagName,
        className: element.className,
        left: element.getBoundingClientRect().left,
        right: element.getBoundingClientRect().right,
        scrollWidth: element.scrollWidth,
        clientWidth: element.clientWidth,
      }))
      .filter(({ left, right }) => left < 0 || right > window.innerWidth + 0.5)
      .slice(0, 10),
  }));
  expect(
    layout.scrollWidth,
    JSON.stringify(layout, null, 2),
  ).toBe(layout.clientWidth);
});

test("expanded project execution keeps its desktop layout", async ({ page }) => {
  await openExecutePage(page, 1280);

  const worktree = await page.getByRole("link", { name: /工作树/ }).boundingBox();
  const logs = await page.getByRole("link", { name: /完整日志/ }).boundingBox();
  const files = await page.getByRole("link", { name: /产出文件/ }).boundingBox();
  expect(worktree).not.toBeNull();
  expect(logs).not.toBeNull();
  expect(files).not.toBeNull();
  expect(worktree?.y).toBe(logs?.y);
  expect(logs?.y).toBe(files?.y);
  expect(worktree?.x ?? 0).toBeLessThan(logs?.x ?? 0);
  expect(logs?.x ?? 0).toBeLessThan(files?.x ?? 0);
});
