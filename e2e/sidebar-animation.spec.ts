/**
 * 侧边栏展开/收起动画测试
 *
 * 目的：验证鼠标从第1项移动到第5项时，中间项（2/3/4）的动画是否被跳过。
 * 以不同速度移动鼠标，收集每一项的 transitionstart / transitionend 日志。
 */
import { test, expect } from "@playwright/test";
import { setPhoneVerificationCode } from "./helpers/redis-auth";

const TEST_PHONE = "13831012491";
const VERIFICATION_CODE = "666888";

/** 登录流程 */
async function login(page: import("@playwright/test").Page) {
  await page.goto("/");
  await page.waitForLoadState("networkidle", { timeout: 15_000 });

  // 如果已经登录就跳过
  const phoneInput = page.locator('input[placeholder*="手机号"]');
  if (!(await phoneInput.isVisible({ timeout: 3_000 }).catch(() => false))) {
    return;
  }

  await setPhoneVerificationCode(TEST_PHONE, VERIFICATION_CODE);
  await phoneInput.fill(TEST_PHONE);
  await page.locator('button:has-text("获取验证码")').click();
  await page.locator('input[placeholder*="验证码"]').fill(VERIFICATION_CODE);
  await page.locator('button:has-text("登录")').click();
  await page.waitForLoadState("networkidle", { timeout: 15_000 });
}

/** 收集到的动画日志条目 */
interface AnimationLog {
  type: "展开" | "收起";
  phase: "开始" | "结束";
  timestamp: number;
}

/**
 * 将鼠标从第 from 项移动到第 to 项，每项之间停留 pauseMs 毫秒。
 * 返回移动过程中收集到的所有动画日志。
 */
async function moveMouseAcrossItems(
  page: import("@playwright/test").Page,
  items: import("@playwright/test").Locator,
  from: number,
  to: number,
  pauseMs: number,
): Promise<AnimationLog[]> {
  const logs: AnimationLog[] = [];

  // 监听 console，解析 [DetailCard] 日志
  const handler = (msg: import("@playwright/test").ConsoleMessage) => {
    const text = msg.text();
    const match = text.match(
      /\[DetailCard\] (展开|收起)动画(开始|结束) @ ([\d.]+)ms/,
    );
    if (match) {
      logs.push({
        type: match[1] as "展开" | "收起",
        phase: match[2] as "开始" | "结束",
        timestamp: parseFloat(match[3]),
      });
    }
  };
  page.on("console", handler);

  // 先 hover 到起始项，等动画稳定
  const startItem = items.nth(from);
  await startItem.hover();
  await page.waitForTimeout(500);

  // 清空之前的日志
  logs.length = 0;

  // 逐项移动
  for (let i = from + 1; i <= to; i++) {
    const item = items.nth(i);
    await item.hover();
    await page.waitForTimeout(pauseMs);
  }

  // 等待最后一项的动画完成
  await page.waitForTimeout(500);

  page.off("console", handler);
  return logs;
}

/** 格式化日志输出 */
function printReport(speed: string, pauseMs: number, logs: AnimationLog[]) {
  console.log(`\n${"=".repeat(60)}`);
  console.log(`速度: ${speed} (每项停留 ${pauseMs}ms)`);
  console.log(`${"=".repeat(60)}`);
  console.log(`共捕获 ${logs.length} 条动画事件\n`);

  // 按时间排序
  logs.sort((a, b) => a.timestamp - b.timestamp);

  for (const log of logs) {
    console.log(
      `  [${log.timestamp.toFixed(2)}ms] ${log.type}动画${log.phase}`,
    );
  }

  // 统计展开/收起的开始和结束各多少次
  const expandStarts = logs.filter(
    (l) => l.type === "展开" && l.phase === "开始",
  ).length;
  const expandEnds = logs.filter(
    (l) => l.type === "展开" && l.phase === "结束",
  ).length;
  const collapseStarts = logs.filter(
    (l) => l.type === "收起" && l.phase === "开始",
  ).length;
  const collapseEnds = logs.filter(
    (l) => l.type === "收起" && l.phase === "结束",
  ).length;

  console.log(`\n  统计:`);
  console.log(`    展开开始: ${expandStarts}  展开结束: ${expandEnds}`);
  console.log(`    收起开始: ${collapseStarts}  收起结束: ${collapseEnds}`);

  // 从第1项到第5项，理想情况：
  // - 4次展开（第2/3/4/5项各1次）
  // - 4次收起（第1/2/3/4项各1次）
  const expectedTransitions = 4;
  const missingExpand = expectedTransitions - expandStarts;
  const missingCollapse = expectedTransitions - collapseStarts;

  if (missingExpand > 0 || missingCollapse > 0) {
    console.log(
      `\n  ⚠️  可能跳过了动画！缺少 ${missingExpand} 次展开、${missingCollapse} 次收起`,
    );
  } else {
    console.log(`\n  ✅ 所有项均触发了动画`);
  }
}

test.describe("侧边栏动画 — 不同速度悬浮测试", () => {
  test.beforeEach(async ({ page }) => {
    await login(page);
  });

  // 不同速度配置：[描述, 每项停留时间ms]
  const speeds: [string, number][] = [
    ["极慢 (1000ms)", 1000],
    ["慢速 (500ms)", 500],
    ["中速 (250ms)", 250],
    ["快速 (100ms)", 100],
    ["极快 (50ms)", 50],
    ["闪电 (0ms)", 0],
  ];

  for (const [speedName, pauseMs] of speeds) {
    test(`鼠标从第1项到第5项 — ${speedName}`, async ({ page }) => {
      // 打开侧边栏（如果默认没打开）
      // 侧边栏 Drawer 内的列表
      const sidebarItems = page.locator(".render-list");

      // 等待列表加载
      await expect(sidebarItems.first()).toBeVisible({ timeout: 10_000 });

      const count = await sidebarItems.count();
      if (count < 5) {
        console.log(`⚠️  侧边栏项数不足5个（当前 ${count} 个），跳过本轮`);
        test.skip();
        return;
      }

      const logs = await moveMouseAcrossItems(
        page,
        sidebarItems,
        0,
        4,
        pauseMs,
      );
      printReport(speedName, pauseMs, logs);

      // 不做硬断言，这是探索性测试，主要看 console 输出
    });
  }
});
