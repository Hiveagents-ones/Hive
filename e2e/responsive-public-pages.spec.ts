import { expect, test } from "@playwright/test";

for (const route of ["/", "/explore"]) {
  test(`${route} fits a 390px viewport without horizontal clipping`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(route, { waitUntil: "domcontentloaded" });
    await expect(page.locator("body")).not.toHaveText("");

    const layout = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));

    expect(layout.scrollWidth).toBe(layout.clientWidth);
  });
}
