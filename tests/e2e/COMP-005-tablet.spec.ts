
import { test, expect } from '@playwright/test';

test('COMP-005 - Adaptation de l application sur tablette', async ({ page }, testInfo) => {
  await page.setViewportSize({
    width: 768,
    height: 1024,
  });

  await page.goto('/');

  await expect(page.locator('body')).toBeVisible();

  const dimensions = await page.evaluate(() => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
  }));

  expect(
    dimensions.documentWidth,
    'La page ne doit pas présenter de débordement horizontal sur tablette'
  ).toBeLessThanOrEqual(dimensions.viewportWidth);

  await page.screenshot({
    path: testInfo.outputPath('COMP-005-tablet.png'),
    fullPage: true,
  });
});
