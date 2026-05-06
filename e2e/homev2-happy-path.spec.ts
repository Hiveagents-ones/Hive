import { test, expect } from '@playwright/test';

test('HomeV2 dialog empty state visible', async ({ page }) => {
  await page.goto('/v2');

  // 拓扑 A: dialog 空状态
  await expect(page.locator('text=想做什么？')).toBeVisible({ timeout: 5000 });
  await expect(page.locator('textarea[placeholder="想做什么？"]')).toBeVisible();

  // Send 按钮存在但因输入为空被禁用
  const sendButton = page.locator('button:has-text("Send")');
  await expect(sendButton).toBeVisible();
});

test.skip('HomeV2 dialog send transitions to active state (requires backend)', async ({ page }) => {
  // 此测试依赖后端服务可达 — 默认 skip。
  // 如需启用，去掉 .skip 并确保 VITE_API_BASE_URL 指向可访问的后端。
  await page.goto('/v2');
  await page.locator('textarea[placeholder="想做什么？"]').fill('做一个 TODO 列表');
  await page.locator('button:has-text("Send")').click();
  await expect(page.locator('text=做一个 TODO 列表')).toBeVisible({ timeout: 10000 });
});
