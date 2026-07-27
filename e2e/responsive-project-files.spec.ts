import { expect, test, type Page } from "@playwright/test";

const longFileName =
  "customer-success-quarterly-analysis-with-a-very-long-descriptive-name.tsx";
const longFilePath =
  `src/features/customer-success/quarterly-analysis/components/${longFileName}`;

async function openFilesPage(page: Page, width: number) {
  await page.setViewportSize({ width, height: 844 });
  await page.addInitScript(() => {
    localStorage.setItem("auth_token", "responsive-project-files-test-token");
  });

  await page.route("**/api/v1/projects/800/lifecycle/", async (route) => {
    await route.fulfill({
      json: {
        project_id: 800,
        stage: "deliver",
        status: "completed",
        phase: "completed",
        progress: 100,
        conversation_id: null,
        round: {
          id: "round-responsive-files",
          status: "completed",
          execution_phase: "completed",
          round_number: 14,
          started_at: "2026-07-28T01:00:00Z",
          completed_at: "2026-07-28T02:00:00Z",
          passed_requirements: 4,
          total_requirements: 4,
        },
        preview_url: null,
        eta_seconds: null,
        artifact_type: "code",
      },
    });
  });
  await page.route("**/api/v1/execution/artifacts/**", async (route) => {
    await route.fulfill({
      json: {
        count: 1,
        results: [
          {
            id: "artifact-responsive-files",
            artifact_type: "code",
            file_path: longFilePath,
            file_name: longFileName,
            language: "typescript",
            size_bytes: 8192,
            storage_type: "s3",
            download_url: "https://example.com/download/artifact-responsive-files",
            created_at: "2026-07-28T02:00:00Z",
            change_type: "added",
            additions: 100,
            deletions: 0,
            author_agent_name: "前端工程师",
          },
        ],
      },
    });
  });

  await page.goto("/project/800/files", { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("artifact-row")).toBeVisible();
}

for (const width of [390, 640]) {
  test(`project files fits a ${width}px viewport and keeps long files downloadable`, async ({
    page,
  }) => {
    await openFilesPage(page, width);

    const layout = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(layout.scrollWidth).toBe(layout.clientWidth);

    const download = page.getByRole("button", { name: "下载", exact: true });
    await expect(download).toBeVisible();
    const downloadBox = await download.boundingBox();
    expect(downloadBox).not.toBeNull();
    expect((downloadBox?.x ?? width) + (downloadBox?.width ?? 1)).toBeLessThanOrEqual(width);

    const fileNameLayout = await page.getByText(longFileName, { exact: true }).evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        textOverflow: style.textOverflow,
      };
    });
    expect(fileNameLayout.scrollWidth).toBeGreaterThan(fileNameLayout.clientWidth);
    expect(fileNameLayout.textOverflow).toBe("ellipsis");

    const filePathLayout = await page.getByText(longFilePath, { exact: true }).evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        clientWidth: element.clientWidth,
        scrollWidth: element.scrollWidth,
        textOverflow: style.textOverflow,
      };
    });
    expect(filePathLayout.scrollWidth).toBeGreaterThan(filePathLayout.clientWidth);
    expect(filePathLayout.textOverflow).toBe("ellipsis");
  });
}

test("project files keeps the desktop directory and file columns", async ({ page }) => {
  await openFilesPage(page, 1280);

  const allFilesBox = await page.getByText("全部文件", { exact: true }).boundingBox();
  const fileRowBox = await page.getByTestId("artifact-row").boundingBox();
  expect(allFilesBox).not.toBeNull();
  expect(fileRowBox).not.toBeNull();
  expect((allFilesBox?.x ?? 1280) + (allFilesBox?.width ?? 0)).toBeLessThan(
    fileRowBox?.x ?? 0,
  );

  const layout = await page.evaluate(() => ({
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
  }));
  expect(layout.scrollWidth).toBe(layout.clientWidth);
  await expect(page.getByRole("button", { name: "下载", exact: true })).toBeVisible();
});
