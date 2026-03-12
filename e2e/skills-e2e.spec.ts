/**
 * Skills 端到端测试
 *
 * 测试流程：
 * 1. 通过 Redis 写入验证码 → 手机号登录
 * 2. 在首页发送对话消息
 * 3. 等待 SSE 流式响应完成 + 需求提取
 * 4. 点击"需求确认"跳转到 TeamFormTree
 * 5. 验证团队成员的 tags（即 Skills 标签）正确展示
 */
import { test, expect, type Page } from "@playwright/test";
import { setPhoneVerificationCode } from "./helpers/redis-auth";

// ---- 测试配置 ----
// 使用已注册的手机号（数据库中已存在的用户，不需要邀请码）
const TEST_PHONE = "13831012491";
const VERIFICATION_CODE = "666888";
// 使用足够详细的消息确保后端能直接提取需求（不会只回复追问）
const CHAT_MESSAGE =
  "你好，我需要开发一个基于 Next.js 的电商网站。具体需求如下：1. 使用 Next.js App Router 实现 SSR；2. 集成支付宝和微信支付；3. 商品管理后台（CRUD）；4. 用户注册登录（手机号+邮箱）；5. 购物车和订单系统；6. 使用 PostgreSQL 数据库；7. 部署到 Vercel。预算 5 万，工期 2 个月。";

// ---- 辅助函数 ----

/** 等待页面加载完成（SPA 路由切换后） */
async function waitForPageReady(page: Page) {
  await page.waitForLoadState("networkidle", { timeout: 15_000 });
}

// ---- 测试 ----

test.describe("Skills 端到端流程", () => {
  test("登录 → 对话 → 需求提取 → 团队组建（Tags 展示）", async ({ page }) => {
    // 监听控制台错误
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        console.log(`[BROWSER ERROR] ${msg.text()}`);
      }
    });

    // 监听 API 响应
    page.on("response", (response) => {
      const url = response.url();
      if (url.includes("/auth/") || url.includes("/conversations/")) {
        console.log(
          `[API] ${response.status()} ${response.request().method()} ${url}`
        );
      }
    });

    // ============================
    // Step 1: 写入验证码到 Redis
    // ============================
    await test.step("写入 Redis 验证码", async () => {
      setPhoneVerificationCode(TEST_PHONE, VERIFICATION_CODE);
    });

    // ============================
    // Step 2: 打开首页
    // ============================
    await test.step("打开首页", async () => {
      await page.goto("/", { waitUntil: "networkidle" });
    });

    // ============================
    // Step 3: 登录
    // ============================
    await test.step("手机号登录", async () => {
      // 点击右上角"登录"按钮打开弹窗
      const loginTrigger = page.locator('button:has-text("登录")').first();
      await expect(loginTrigger).toBeVisible({ timeout: 10_000 });
      await loginTrigger.click();

      // 等待登录弹窗出现
      const loginModal = page.locator(".ant-modal");
      await expect(loginModal).toBeVisible({ timeout: 10_000 });

      // 输入手机号
      const phoneInput = loginModal.locator('input[placeholder="请输入手机号"]');
      await expect(phoneInput).toBeVisible({ timeout: 5_000 });
      await phoneInput.click();
      await phoneInput.fill(TEST_PHONE);

      // 输入验证码
      const codeInput = loginModal.locator(
        'input[placeholder="请输入验证码"]'
      );
      await expect(codeInput).toBeVisible();
      await codeInput.click();
      await codeInput.fill(VERIFICATION_CODE);

      await page.waitForTimeout(500);

      // 等待登录 API 响应
      const loginResponsePromise = page.waitForResponse(
        (response) =>
          response.url().includes("/auth/oauth/phone/login") &&
          response.request().method() === "POST",
        { timeout: 15_000 }
      );

      // 点击登录按钮
      const loginButton = loginModal.getByRole("button", { name: /登.*录/ });
      await expect(loginButton).toBeVisible();
      await loginButton.click();

      const loginResponse = await loginResponsePromise;
      const status = loginResponse.status();
      console.log(`[E2E] 登录 API 状态码: ${status}`);

      if (status !== 200) {
        const body = await loginResponse.text();
        throw new Error(`登录失败: HTTP ${status} - ${body}`);
      }

      // 等待页面刷新后重新稳定
      await page.waitForTimeout(2000);
      await page.waitForLoadState("networkidle", { timeout: 15_000 });

      console.log("[E2E] 登录成功");
    });

    // ============================
    // Step 4: 发送对话消息
    // ============================
    await test.step("发送对话消息并等待需求生成", async () => {
      await waitForPageReady(page);

      // 最多重试 2 次（处理间歇性后端错误）
      for (let attempt = 0; attempt < 3; attempt++) {
        // 找到输入框 textarea
        const textarea = page.locator(
          'textarea[placeholder="请输入内容..."], textarea[placeholder="输入消息..."], textarea.input-card__input'
        );
        await expect(textarea).toBeVisible({ timeout: 10_000 });

        await textarea.click();
        await textarea.fill(
          attempt === 0 ? CHAT_MESSAGE : `${CHAT_MESSAGE}（再次发送）`
        );

        // 点击发送按钮
        const sendButton = page
          .locator('button:has-text("send"), button.input-card__submit-btn')
          .first();
        await expect(sendButton).toBeEnabled({ timeout: 10_000 });
        await sendButton.click();

        console.log(`[E2E] 消息已发送 (attempt ${attempt + 1})，等待响应...`);

        // 等待需求确认按钮出现
        const confirmButton = page
          .locator(".interactive-hover-button__text", { hasText: "需求确认" })
          .first();

        try {
          await expect(confirmButton).toBeVisible({ timeout: 90_000 });
          console.log("[E2E] 需求确认按钮已出现");
          break; // 成功，跳出重试循环
        } catch {
          // 检查是否有错误消息
          const errorMsg = page.getByText("出现错误");
          const hasError = await errorMsg.isVisible().catch(() => false);

          if (hasError && attempt < 2) {
            console.log(`[E2E] 检测到错误，重试 (${attempt + 1}/3)...`);
            await page.waitForTimeout(3000);
            continue;
          }

          if (attempt === 2) {
            throw new Error("发送消息 3 次均失败或需求未生成");
          }
        }
      }
    });

    // ============================
    // Step 6: 点击需求确认
    // ============================
    await test.step("点击需求确认", async () => {
      const confirmButton = page
        .locator(".interactive-hover-button__text", { hasText: "需求确认" })
        .first();

      // 滚动到按钮位置
      await confirmButton.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
      await confirmButton.click();

      console.log("[E2E] 已点击需求确认，跳转 TeamFormTree...");
    });

    // ============================
    // Step 7: 验证 TeamFormTree 页面
    // ============================
    await test.step("验证团队组建页面", async () => {
      await page.waitForURL("**/teamFormTree**", { timeout: 15_000 });
      await waitForPageReady(page);

      console.log("[E2E] 已进入 TeamFormTree 页面");
    });

    // ============================
    // Step 8: 验证 Agent Tags（Skills 标签）展示
    // ============================
    await test.step("验证 Tags/Skills 标签展示", async () => {
      // 等待 AI 分析完成（"AI 正在分析需求并规划团队结构..." 消息消失）
      console.log("[E2E] 等待 AI 分析需求完成...");
      const loadingText = page.getByText("AI 正在分析需求");
      try {
        // 先等待 loading 出现
        await expect(loadingText).toBeVisible({ timeout: 10_000 });
        // 然后等待 loading 消失（分析完成）
        await expect(loadingText).toBeHidden({ timeout: 120_000 });
        console.log("[E2E] AI 分析完成");
      } catch {
        console.log("[E2E] Loading 提示未检测到或已消失，继续...");
      }

      // Tags 按钮使用 .btn-str 或 .custom-btn 类
      const tagButtons = page.locator(".btn-str, .custom-btn");

      await expect(tagButtons.first()).toBeVisible({ timeout: 60_000 });

      const tagCount = await tagButtons.count();
      console.log(`[E2E] 找到 ${tagCount} 个 Tags/Skills 标签`);
      expect(tagCount).toBeGreaterThan(0);

      const tagTexts: string[] = [];
      for (let i = 0; i < Math.min(tagCount, 20); i++) {
        const text = await tagButtons.nth(i).textContent();
        if (text?.trim()) {
          tagTexts.push(text.trim());
        }
      }

      console.log(`[E2E] Tags 内容: ${tagTexts.join(", ")}`);
      expect(tagTexts.length).toBeGreaterThan(0);
    });

    // ============================
    // Step 9: 验证 Agent 节点展示
    // ============================
    await test.step("验证 Agent 节点", async () => {
      const containerStr = page.locator(".container-str");
      const containerCount = await containerStr.count();

      console.log(`[E2E] 找到 ${containerCount} 个角色 tags 容器`);

      if (containerCount > 0) {
        for (let i = 0; i < containerCount; i++) {
          const container = containerStr.nth(i);
          const buttons = container.locator(".btn-str");
          const btnCount = await buttons.count();
          if (btnCount > 0) {
            const firstTag = await buttons.first().textContent();
            console.log(
              `[E2E] 角色 ${i + 1}: ${btnCount} 个 tags, 首个: "${firstTag}"`
            );
          }
        }
      }
    });

    console.log("[E2E] 全部测试通过！");
  });
});
